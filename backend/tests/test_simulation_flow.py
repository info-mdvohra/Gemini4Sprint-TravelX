import pytest
from httpx import ASGITransport, AsyncClient

from app.db.database import AsyncSessionLocal, Base, engine
from app.db.seed import seed_database
from app.main import app


@pytest.mark.asyncio
async def test_full_8_stage_simulation_flow():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        await seed_database(db)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Health check
        r = await client.get("/healthz")
        assert r.status_code == 200
        assert r.json()["departments_seeded"] == 5

        # 2. Switch persona to MANAGEMENT
        r = await client.post("/api/v1/auth/persona/MANAGEMENT")
        assert r.status_code == 200
        assert r.json()["user"]["role"] == "MANAGEMENT"

        # 3. SLA nudge + Approve
        r = await client.post("/api/v1/approvals/1/simulate-sla", json={"mode": "T7H_NUDGE"})
        assert r.status_code == 200
        assert r.json()["approval"]["nudge_count"] >= 1

        r = await client.post("/api/v1/approvals/1/decide", json={"decision": "APPROVED"})
        assert r.status_code == 200
        assert r.json()["trip"]["current_stage"] >= 4

        # 4. Passport short expiry block then valid pass
        r = await client.post("/api/v1/visa/1/check-passport", json={"simulate_short_expiry": True})
        assert r.status_code == 200
        assert r.json()["passport_check"]["passed"] is False

        r = await client.post("/api/v1/visa/1/check-passport", json={"simulate_short_expiry": False})
        assert r.status_code == 200
        assert r.json()["passport_check"]["passed"] is True

        # 5. Blurry doc upload then HR sign-off
        r = await client.post(
            "/api/v1/visa/1/upload-doc",
            data={"doc_type": "BANK_STATEMENT", "simulate_blurry": "true"},
        )
        assert r.status_code == 200
        assert r.json()["trip"]["status"] == "DOC_FIX_REQUIRED"

        r = await client.post("/api/v1/visa/1/hr-signoff")
        assert r.status_code == 200
        assert r.json()["trip"]["current_stage"] >= 6

        # 6. Confirm booking with 2 bleisure days
        r = await client.post("/api/v1/bookings/1/confirm", json={"bleisure_days": 2})
        assert r.status_code == 200
        assert r.json()["trip"]["bleisure_days"] == 2

        # 7. Forex issue -> £42 swipe -> OCR receipt -> sweep (£383.00)
        r = await client.post("/api/v1/forex/1/issue")
        assert r.status_code == 200
        assert r.json()["forex"]["card_status"] == "ACTIVE"

        r = await client.post("/api/v1/forex/1/simulate-swipe")
        assert r.status_code == 200
        assert r.json()["forex"]["spent_amount"] == 42.0

        r = await client.post(
            "/api/v1/forex/1/upload-receipt",
            json={"merchant_name": "Heathrow Express", "amount": 42.0},
        )
        assert r.status_code == 200
        assert r.json()["receipts"][0]["ocr_matched"] is True

        r = await client.post("/api/v1/forex/1/sweep")
        assert r.status_code == 200
        assert r.json()["forex"]["card_status"] == "SWEPT"
        assert r.json()["forex"]["unused_swept_amount"] == 383.0

        # 8. Disruption trigger -> confirm
        r = await client.post("/api/v1/disruptions/1/trigger")
        assert r.status_code == 200
        assert r.json()["disruption"]["employee_confirm_status"] == "PENDING"

        r = await client.post("/api/v1/disruptions/1/confirm")
        assert r.status_code == 200
        assert r.json()["disruption"]["employee_confirm_status"] == "CONFIRMED"

        # 9. Policy RAG query
        r = await client.post("/api/v1/ai/policy-chat", json={"question": "What is ENG flight cap?"})
        assert r.status_code == 200
        assert "85,000" in r.json()["answer"] or "85000" in r.json()["answer"]

        # 10. Reset cleanly
        r = await client.post("/api/v1/demo/reset")
        assert r.status_code == 200


@pytest.mark.asyncio
async def test_stateful_agent_pause_and_resume():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        await seed_database(db)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Reset to clean state
        r = await client.post("/api/v1/demo/reset")
        assert r.status_code == 200

        # Run Co-Pilot agent (should pause at MANAGEMENT_APPROVAL and persist)
        r = await client.post(
            "/api/v1/agent/run",
            json={
                "trip_id": 1,
                "mode": "COPILOT",
                "goal": "Check trip status, verify ENG flight cap policy, validate passport, inspect transit-safe flights, and pause for human approval.",
            },
        )
        assert r.status_code == 200
        run = r.json()
        assert run["id"] >= 1
        assert run["mode"] == "COPILOT"
        assert run["status"] == "PAUSED_HITL"
        assert len(run["steps"]) >= 3

        # Verify persistence in GET /agent/runs/1
        r = await client.get("/api/v1/agent/runs/1")
        assert r.status_code == 200
        assert any(item["id"] == run["id"] for item in r.json()["runs"])

        # Resume after approval
        r = await client.post(
            f"/api/v1/agent/runs/{run['id']}/resume",
            json={"decision": "APPROVED", "note": "Looks good"},
        )
        assert r.status_code == 200
        resumed = r.json()
        assert resumed["status"] == "COMPLETED"
        assert resumed["bundle"]["forex"]["card_status"] == "ACTIVE"

        # Reset cleanly
        await client.post("/api/v1/demo/reset")


@pytest.mark.asyncio
async def test_top_5_smart_features():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        await seed_database(db)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post("/api/v1/demo/reset")

        # 1. Tiered auto-approval routing + OOO delegation
        r = await client.post("/api/v1/approvals/1/evaluate-routing")
        assert r.status_code == 200
        assert r.json()["tier"] in {"AUTO_APPROVED", "PROJECT_HEAD_ONLY", "MANAGEMENT_VP"}

        r = await client.post("/api/v1/approvals/ooo", json={"role": "PROJECT_HEAD", "is_ooo": True})
        assert r.status_code == 200
        assert r.json()["ooo"]["PROJECT_HEAD"] is True

        r = await client.post("/api/v1/approvals/1/evaluate-routing")
        assert r.status_code == 200
        assert r.json()["ooo_delegated"] is True
        await client.post("/api/v1/approvals/ooo", json={"role": "PROJECT_HEAD", "is_ooo": False})

        # 2. Visa Embassy Packet generator
        r = await client.get("/api/v1/visa/1/packet")
        assert r.status_code == 200
        assert "NOC" in r.json()["noc_letter"]["subject"]

        # 3. Receipt OCR file upload + 1h Forex boost
        r = await client.post(
            "/api/v1/forex/1/upload-receipt-file",
            data={"merchant_name": "Heathrow Express", "amount": "42"},
        )
        assert r.status_code == 200
        assert r.json()["forex"]["spent_amount"] >= 42.0

        r = await client.post("/api/v1/forex/1/request-boost", json={"amount_gbp": 150, "reason": "Dinner"})
        assert r.status_code == 200

        r = await client.post("/api/v1/forex/1/approve-boost")
        assert r.status_code == 200
        assert r.json()["forex"]["card_load_amount"] >= 575.0

        # 4. Client delay email draft + Pocket itinerary
        r = await client.get("/api/v1/disruptions/1/client-email")
        assert r.status_code == 200
        assert r.json()["subject"]

        r = await client.get("/api/v1/trips/1/pocket-itinerary")
        assert r.status_code == 200
        assert r.json()["pnr"].startswith("ISX")

        await client.post("/api/v1/demo/reset")
