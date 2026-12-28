from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from jose import jwt
from passlib.context import CryptContext
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db.database import get_db
from app.db.models import Department, Employee

router = APIRouter(prefix="/auth", tags=["auth"])
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class LoginRequest(BaseModel):
    email: str
    password: str


def _create_token(emp: Employee) -> str:
    settings = get_settings()
    exp = datetime.now(timezone.utc) + timedelta(minutes=settings.JWT_EXPIRE_MINUTES)
    payload = {
        "sub": str(emp.id),
        "email": emp.email,
        "role": emp.role,
        "exp": exp,
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def _serialize_user(emp: Employee, dept_code: str = "ENG") -> dict:
    return {
        "id": emp.id,
        "full_name": emp.full_name,
        "email": emp.email,
        "role": emp.role,
        "grade": emp.grade,
        "department_id": emp.department_id,
        "department_code": dept_code,
        "avatar_initials": emp.avatar_initials,
    }


@router.get("/personas")
async def list_personas(db: AsyncSession = Depends(get_db)) -> dict:
    settings = get_settings()
    emps = (await db.execute(select(Employee).order_by(Employee.id))).scalars().all()
    depts = (await db.execute(select(Department))).scalars().all()
    dept_map = {d.id: d.code for d in depts}
    return {
        "demo_mode": settings.DEMO_MODE,
        "demo_password": settings.DEMO_PASSWORD if settings.DEMO_MODE else None,
        "personas": [_serialize_user(e, dept_map.get(e.department_id, "ENG")) for e in emps],
    }


@router.post("/login")
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)) -> dict:
    emp = (
        await db.execute(select(Employee).where(Employee.email == body.email.strip().lower()))
    ).scalar_one_or_none()
    if not emp or not pwd_context.verify(body.password, emp.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    dept = (await db.execute(select(Department).where(Department.id == emp.department_id))).scalar_one_or_none()
    return {
        "access_token": _create_token(emp),
        "token_type": "bearer",
        "user": _serialize_user(emp, dept.code if dept else "ENG"),
    }


@router.post("/persona/{role}")
async def switch_persona(role: str, db: AsyncSession = Depends(get_db)) -> dict:
    settings = get_settings()
    if not settings.DEMO_MODE:
        raise HTTPException(status_code=403, detail="Persona switcher disabled outside DEMO_MODE")

    emp = (
        await db.execute(select(Employee).where(Employee.role == role.upper()))
    ).scalar_one_or_none()
    if not emp:
        raise HTTPException(status_code=404, detail=f"Unknown persona role: {role}")

    dept = (await db.execute(select(Department).where(Department.id == emp.department_id))).scalar_one_or_none()
    return {
        "access_token": _create_token(emp),
        "token_type": "bearer",
        "user": _serialize_user(emp, dept.code if dept else "ENG"),
    }
