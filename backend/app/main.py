import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api import auth, stages, trips
from app.config import get_settings
from app.db.database import AsyncSessionLocal, Base, engine, get_db
from app.db.models import (
    Approval,
    Booking,
    Department,
    DisruptionEvent,
    Employee,
    EmployeeDocument,
    ExpenseReceipt,
    ForexAllowance,
    NotificationLog,
    PolicyDocument,
    TravelRequest,
    TripDocument,
    UserInvite,
)
from app.db.seed import seed_database
from app.events import broadcaster, format_sse

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        await seed_database(db)
    yield


app = FastAPI(title=settings.APP_NAME, version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix=settings.API_PREFIX)
app.include_router(trips.router, prefix=settings.API_PREFIX)
app.include_router(stages.router, prefix=settings.API_PREFIX)


@app.get("/healthz")
async def healthz(db: AsyncSession = Depends(get_db)) -> dict:
    count = (await db.execute(select(func.count(Department.id)))).scalar() or 0
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "departments_seeded": count,
        "gemini_configured": bool(settings.GEMINI_API_KEY),
        "gemini_model": settings.GEMINI_MODEL,
        "gemini_vision_model": settings.GEMINI_VISION_MODEL,
    }


@app.post(f"{settings.API_PREFIX}/demo/reset")
async def demo_reset(db: AsyncSession = Depends(get_db)) -> dict:
    # Delete strictly child-before-parent to respect FK constraints
    for model in [
        NotificationLog,
        DisruptionEvent,
        ExpenseReceipt,
        ForexAllowance,
        Booking,
        TripDocument,
        EmployeeDocument,
        Approval,
        TravelRequest,
        PolicyDocument,
        UserInvite,
        Employee,
        Department,
    ]:
        await db.execute(delete(model))
    await db.commit()

    await seed_database(db, force=True)
    broadcaster.xray_logs.clear()
    broadcaster.publish("trip_updated", {"trip_id": 1, "stage": 2, "status": "FARE_HELD", "reset": True})
    return {"status": "reset_complete"}


@app.get(f"{settings.API_PREFIX}/xray/logs")
async def get_xray_logs() -> dict:
    return {"logs": list(broadcaster.xray_logs)}


@app.get(f"{settings.API_PREFIX}/events/stream")
async def events_stream() -> StreamingResponse:
    async def event_generator():
        queue = broadcaster.subscribe()
        try:
            yield format_sse({"type": "connected", "payload": {"app": settings.APP_NAME}})
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=20.0)
                    yield format_sse(event)
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            broadcaster.unsubscribe(queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# Mount compiled Next.js static export LAST after all API routes
static_dir = Path(settings.STATIC_DIR)
if static_dir.exists() and (static_dir / "index.html").exists():
    next_assets = static_dir / "_next"
    if next_assets.exists():
        app.mount("/_next", StaticFiles(directory=str(next_assets)), name="next_assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            return {"detail": "Not found"}
        candidate = (static_dir / full_path).resolve()
        if candidate.is_file() and str(candidate).startswith(str(static_dir.resolve())):
            return FileResponse(str(candidate))
        html_candidate = (static_dir / f"{full_path}.html").resolve()
        if html_candidate.is_file() and str(html_candidate).startswith(str(static_dir.resolve())):
            return FileResponse(str(html_candidate))
        nested_index = (static_dir / full_path / "index.html").resolve()
        if nested_index.is_file() and str(nested_index).startswith(str(static_dir.resolve())):
            return FileResponse(str(nested_index))
        return FileResponse(str(static_dir / "index.html"))
