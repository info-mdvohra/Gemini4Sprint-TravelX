import json
from datetime import date, datetime, timedelta, timezone
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.agent import (
    get_agent_run_by_id,
    list_agent_runs_for_trip,
    resume_agent_run,
    run_autonomous_agent,
)
from app.ai.embeddings import ensure_policy_embeddings, vector_search_policies
from app.ai.router import answer_policy_question, run_structured_ai
from app.ai.vision import inspect_visa_document, ocr_expense_receipt
from app.api.trips import build_trip_bundle
from app.db.database import get_db
from app.db.models import (
    AgentRun,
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
)
from app.events import broadcaster

router = APIRouter(tags=["stages"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class DecideApprovalBody(BaseModel):
    decision: str


class SimulateSlaBody(BaseModel):
    mode: str = "T7H_NUDGE"


class CheckPassportBody(BaseModel):
    simulate_short_expiry: bool = False


class ConfirmBookingBody(BaseModel):
    bleisure_days: int = 0


class UploadReceiptBody(BaseModel):
    merchant_name: str = "Heathrow Express"
    amount: float = 42.0


class PolicyChatBody(BaseModel):
    question: str


class AgentRunBody(BaseModel):
    goal: str
    trip_id: int = 1
    mode: str = "COPILOT"
    max_steps: int = 7


class ResumeAgentBody(BaseModel):
    decision: str = "APPROVED"
    note: str = ""


class OooToggleBody(BaseModel):
    role: str = "MANAGEMENT"
    is_ooo: bool = True


class BoostRequestBody(BaseModel):
    amount_gbp: float = 150.0
    reason: str = "Client dinner / urgent pharmacy expense"


# Runtime OOO status registry for instant approval delegation
_APPROVER_OOO: dict[str, bool] = {
    "MANAGEMENT": False,
    "PROJECT_HEAD": False,
}


@router.post("/approvals/{trip_id}/decide")
async def decide_approval(trip_id: int, body: DecideApprovalBody, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    approval = (
        await db.execute(select(Approval).where(Approval.trip_id == trip_id).order_by(desc(Approval.id)))
    ).scalars().first()
    if not approval:
        raise HTTPException(status_code=404, detail="Approval record not found")

    decision = body.decision.upper()
    if decision not in {"APPROVED", "REJECTED"}:
        raise HTTPException(status_code=400, detail="decision must be APPROVED or REJECTED")

    now = _utcnow()
    approval.decision = decision
    approval.decided_at = now
    if decision == "APPROVED":
        trip.status = "APPROVED"
        trip.current_stage = max(trip.current_stage, 4)
    else:
        trip.status = "REJECTED"

    db.add(
        NotificationLog(
            trip_id=trip_id,
            channel="TELEGRAM_SIM",
            event_key=f"APPROVAL_{decision}",
            title=f"Approval {decision} · {trip.trip_code}",
            message_text=f"Management decision recorded: {decision}. Next stage unlocked: passport buffer verification.",
            action_payload_json="{}",
        )
    )
    await db.commit()

    broadcaster.emit_xray(
        tool_name="record_approval_decision",
        provider="workflow_engine",
        latency_ms=19,
        status="OK",
        summary=f"Recorded {decision} on {trip.trip_code} → stage {trip.current_stage}",
        output_json={"trip_id": trip_id, "decision": decision, "current_stage": trip.current_stage},
    )
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})

    # Event-driven auto-resume for any paused MANAGEMENT_APPROVAL agent run
    paused_run = (
        await db.execute(
            select(AgentRun)
            .where(
                AgentRun.trip_id == trip_id,
                AgentRun.status == "PAUSED_HITL",
                AgentRun.paused_gate_type == "MANAGEMENT_APPROVAL",
            )
            .order_by(desc(AgentRun.id))
        )
    ).scalars().first()
    if paused_run:
        await resume_agent_run(paused_run.id, decision, "Auto-resumed from approval decision", db)

    return await build_trip_bundle(trip_id, db)


@router.post("/approvals/{trip_id}/simulate-sla")
async def simulate_sla(trip_id: int, body: SimulateSlaBody, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    approval = (
        await db.execute(select(Approval).where(Approval.trip_id == trip_id).order_by(desc(Approval.id)))
    ).scalars().first()
    if not approval:
        raise HTTPException(status_code=404, detail="Approval record not found")

    mode = body.mode.upper()
    approval.nudge_count += 1
    approval.last_nudged_at = _utcnow()

    if mode == "T24H_ESCALATE":
        title = f"T+24h SLA Escalation · {trip.trip_code}"
        msg = "Primary approver timed out (24h). Escalated to backup approver Priya Nair (Project Head)."
    else:
        title = f"T+7h Friendly Nudge · {trip.trip_code}"
        msg = "24h GDS fare-hold is ticking down! Tap Approve below to lock ₹68,500 on BA118."

    db.add(
        NotificationLog(
            trip_id=trip_id,
            channel="TELEGRAM_SIM",
            event_key=mode,
            title=title,
            message_text=msg,
            action_payload_json=json.dumps({"trip_id": trip_id, "actions": ["APPROVE", "REJECT"]}),
        )
    )
    await db.commit()

    broadcaster.emit_xray(
        tool_name="sla_escalation_monitor",
        provider="workflow_engine",
        latency_ms=22,
        status="OK",
        summary=f"Triggered {mode} (nudge #{approval.nudge_count})",
        output_json={"mode": mode, "nudge_count": approval.nudge_count},
    )
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})
    return await build_trip_bundle(trip_id, db)


@router.post("/visa/{trip_id}/check-passport")
async def check_passport(trip_id: int, body: CheckPassportBody, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    passport = (
        await db.execute(
            select(EmployeeDocument).where(
                EmployeeDocument.employee_id == trip.employee_id,
                EmployeeDocument.doc_type == "PASSPORT",
            )
        )
    ).scalar_one_or_none()

    required_min = trip.return_date + timedelta(days=182)
    effective_expiry = date(2027, 5, 10) if body.simulate_short_expiry else (passport.expiry_date if passport else date(2029, 12, 12))
    blank_pages = passport.blank_pages if passport else 4
    passed = effective_expiry >= required_min and blank_pages >= 2

    if passed:
        trip.status = "PASSPORT_VERIFIED"
        trip.current_stage = max(trip.current_stage, 5)
        msg = f"PASS: Expiry {effective_expiry.isoformat()} meets Return+182d buffer ({required_min.isoformat()}) with {blank_pages} blank pages."
    else:
        trip.status = "PASSPORT_BLOCKED"
        trip.current_stage = 4
        msg = f"HARD-BLOCK: Expiry {effective_expiry.isoformat()} is before required Return+182d date ({required_min.isoformat()}). Renew passport first."

    await db.commit()
    broadcaster.emit_xray(
        tool_name="passport_6m_buffer_check",
        provider="compliance_engine",
        latency_ms=18,
        status="PASS" if passed else "BLOCKED",
        summary=msg,
        output_json={
            "passed": passed,
            "effective_expiry": effective_expiry.isoformat(),
            "required_min": required_min.isoformat(),
            "blank_pages": blank_pages,
        },
    )
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})
    bundle = await build_trip_bundle(trip_id, db)
    bundle["passport_check"] = {
        "passed": passed,
        "effective_expiry": effective_expiry.isoformat(),
        "required_min": required_min.isoformat(),
        "message": msg,
    }
    return bundle


@router.post("/visa/{trip_id}/upload-doc")
async def upload_doc(
    trip_id: int,
    doc_type: str = Form("BANK_STATEMENT"),
    simulate_blurry: bool = Form(False),
    file: UploadFile | None = File(None),
    db: AsyncSession = Depends(get_db),
) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    filename = file.filename if (file and file.filename) else f"{doc_type.lower()}_scan.pdf"
    raw_bytes: bytes | None = None
    mime_type: str | None = None
    if file is not None:
        raw_bytes = await file.read()
        mime_type = file.content_type

    inspection = await inspect_visa_document(
        doc_type=doc_type,
        filename=filename,
        simulate_blurry=simulate_blurry,
        image_bytes=raw_bytes,
        mime_type=mime_type,
    )

    clarity = int(inspection.get("clarity_score", 95))
    check_status = str(inspection.get("status", "PASSED"))

    doc = TripDocument(
        trip_id=trip_id,
        doc_type=doc_type,
        file_path=f"uploads/{filename}",
        ai_check_status=check_status,
        ai_clarity_score=clarity,
        ai_feedback_json=json.dumps(inspection),
        ai_disclaimer_shown=True,
    )
    db.add(doc)

    if check_status == "PASSED":
        trip.status = "DOCS_READY_FOR_HR"
        trip.current_stage = max(trip.current_stage, 5)
    else:
        trip.status = "DOC_FIX_REQUIRED"
        trip.current_stage = 5

    await db.commit()
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})
    return await build_trip_bundle(trip_id, db)


@router.post("/visa/{trip_id}/hr-signoff")
async def hr_signoff(trip_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    hr = (await db.execute(select(Employee).where(Employee.role == "HR"))).scalar_one_or_none()
    docs = (await db.execute(select(TripDocument).where(TripDocument.trip_id == trip_id))).scalars().all()
    now = _utcnow()

    if not docs:
        default_doc = TripDocument(
            trip_id=trip_id,
            doc_type="BANK_STATEMENT",
            file_path="uploads/bank_statement_verified.pdf",
            ai_check_status="PASSED",
            ai_clarity_score=95,
            ai_feedback_json=json.dumps({"status": "PASSED", "clarity_score": 95, "issues": []}),
            ai_disclaimer_shown=True,
            hr_reviewed_by=hr.id if hr else None,
            hr_approved_at=now,
        )
        db.add(default_doc)
    else:
        for d in docs:
            d.hr_reviewed_by = hr.id if hr else None
            d.hr_approved_at = now

    db.add(
        TripDocument(
            trip_id=trip_id,
            doc_type="NOC",
            file_path=f"generated/{trip.trip_code.strip('#')}_HR_NOC.pdf",
            ai_check_status="PASSED",
            ai_clarity_score=100,
            ai_feedback_json=json.dumps(
                {
                    "status": "PASSED",
                    "clarity_score": 100,
                    "note": "Official Info Services No Objection Certificate drafted & countersigned by HR Lead.",
                }
            ),
            ai_disclaimer_shown=True,
            hr_reviewed_by=hr.id if hr else None,
            hr_approved_at=now,
        )
    )

    trip.status = "HR_SIGNED_OFF"
    trip.current_stage = max(trip.current_stage, 6)

    db.add(
        NotificationLog(
            trip_id=trip_id,
            channel="TELEGRAM_SIM",
            event_key="HR_NOC_ISSUED",
            title=f"HR Signed Off & NOC Drafted · {trip.trip_code}",
            message_text="All visa compliance documents verified by HR Lead Ananya Iyer. Transit-safe booking unlocked.",
            action_payload_json="{}",
        )
    )
    await db.commit()
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})

    # Event-driven auto-resume for any paused HR_NOC_SIGNOFF agent run
    paused_hr_run = (
        await db.execute(
            select(AgentRun)
            .where(
                AgentRun.trip_id == trip_id,
                AgentRun.status == "PAUSED_HITL",
                AgentRun.paused_gate_type == "HR_NOC_SIGNOFF",
            )
            .order_by(desc(AgentRun.id))
        )
    ).scalars().first()
    if paused_hr_run:
        await resume_agent_run(paused_hr_run.id, "APPROVED", "Auto-resumed after HR Officer NOC sign-off", db)

    return await build_trip_bundle(trip_id, db)


@router.get("/bookings/{trip_id}/options")
async def get_booking_options(trip_id: int) -> dict:
    return {
        "trip_id": trip_id,
        "flights": [
            {
                "ref": "BA118",
                "airline": "British Airways",
                "route": "BLR → LHR (Direct)",
                "duration": "10h 15m",
                "price_inr": 68500,
                "transit_visa_safe": True,
                "warning": None,
            },
            {
                "ref": "LH755",
                "airline": "Lufthansa",
                "route": "BLR → FRA → LHR",
                "duration": "13h 40m",
                "price_inr": 62000,
                "transit_visa_safe": False,
                "warning": "BLOCKED: Requires Schengen Airport Transit Visa (ATV) for Indian passport holders.",
            },
        ],
        "hotel": {
            "name": "Hilton London Canary Wharf",
            "rate_per_night_inr": 16000,
            "corp_nights": 4,
            "corp_total_inr": 64000,
        },
    }


@router.post("/bookings/{trip_id}/confirm")
async def confirm_booking(trip_id: int, body: ConfirmBookingBody, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    n = max(0, min(5, int(body.bleisure_days)))
    trip.bleisure_days = n
    trip.status = "BOOKED"
    trip.current_stage = max(trip.current_stage, 7)

    existing = (await db.execute(select(Booking).where(Booking.trip_id == trip_id))).scalars().all()
    for b in existing:
        if b.booking_type == "FLIGHT":
            b.status = "CONFIRMED"
            b.is_fare_hold = False

    hotel = next((b for b in existing if b.booking_type == "HOTEL"), None)
    if hotel:
        hotel.corporate_amount_inr = 64000.0
        hotel.personal_amount_inr = float(n * 14000)
        hotel.is_bleisure_personal = n > 0
        hotel.status = "CONFIRMED"
    else:
        db.add(
            Booking(
                trip_id=trip_id,
                booking_type="HOTEL",
                provider_ref="HIL-CW-402",
                title=f"Hilton London Canary Wharf (4 corp + {n} bleisure nights)",
                transit_visa_safe=True,
                is_bleisure_personal=n > 0,
                corporate_amount_inr=64000.0,
                personal_amount_inr=float(n * 14000),
                status="CONFIRMED",
            )
        )

    ins = next((b for b in existing if b.booking_type == "INSURANCE"), None)
    if ins:
        ins.corporate_amount_inr = 9500.0
        ins.personal_amount_inr = float(n * 800)
        ins.is_bleisure_personal = n > 0
        ins.status = "CONFIRMED"
    else:
        db.add(
            Booking(
                trip_id=trip_id,
                booking_type="INSURANCE",
                provider_ref="CORP-INS-991",
                title="Global Travel & Medical Shield",
                transit_visa_safe=True,
                is_bleisure_personal=n > 0,
                corporate_amount_inr=9500.0,
                personal_amount_inr=float(n * 800),
                status="CONFIRMED",
            )
        )

    await db.commit()
    broadcaster.emit_xray(
        tool_name="confirm_transit_safe_booking",
        provider="gds_engine",
        latency_ms=34,
        status="OK",
        summary=f"Confirmed BA118 + Hilton Canary Wharf with {n} personal bleisure nights",
        output_json={
            "flight": "BA118",
            "transit_visa_safe": True,
            "bleisure_days": n,
            "personal_split_inr": n * 14800,
        },
    )
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})
    return await build_trip_bundle(trip_id, db)


@router.post("/forex/{trip_id}/issue")
async def issue_forex(trip_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    now = _utcnow()
    forex = (
        await db.execute(select(ForexAllowance).where(ForexAllowance.trip_id == trip_id).order_by(desc(ForexAllowance.id)))
    ).scalars().first()
    if not forex:
        forex = ForexAllowance(
            trip_id=trip_id,
            currency="GBP",
            daily_per_diem=90.0,
            transit_buffer=50.0,
            total_amount=500.0,
            card_load_amount=425.0,
            cash_pickup_amount=75.0,
            card_last4="4821",
            card_status="ACTIVE",
            card_active_from=now - timedelta(hours=12),
            card_active_until=now + timedelta(days=5),
            spent_amount=0.0,
            unused_swept_amount=0.0,
        )
        db.add(forex)
    else:
        forex.card_status = "ACTIVE"
        forex.card_active_from = now - timedelta(hours=12)

    trip.status = "FOREX_ACTIVE"
    trip.current_stage = max(trip.current_stage, 7)

    db.add(
        NotificationLog(
            trip_id=trip_id,
            channel="TELEGRAM_SIM",
            event_key="FOREX_ISSUED",
            title=f"Forex Card Active · £500 (85/15 Split)",
            message_text="£425.00 loaded on Corporate Forex Card •••• 4821 + £75.00 emergency cash pickup ready.",
            action_payload_json="{}",
        )
    )
    await db.commit()
    broadcaster.emit_xray(
        tool_name="issue_forex_85_15",
        provider="treasury_engine",
        latency_ms=26,
        status="OK",
        summary="Issued £500 GBP (85% card £425 / 15% cash £75)",
        output_json={"card_load": 425.0, "cash_pickup": 75.0, "last4": "4821", "status": "ACTIVE"},
    )
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})
    return await build_trip_bundle(trip_id, db)


@router.post("/forex/{trip_id}/simulate-swipe")
async def simulate_swipe(trip_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    forex = (
        await db.execute(select(ForexAllowance).where(ForexAllowance.trip_id == trip_id).order_by(desc(ForexAllowance.id)))
    ).scalars().first()
    if not forex:
        await issue_forex(trip_id, db)
        forex = (
            await db.execute(select(ForexAllowance).where(ForexAllowance.trip_id == trip_id).order_by(desc(ForexAllowance.id)))
        ).scalars().first()

    forex.spent_amount = round(float(forex.spent_amount) + 42.0, 2)
    db.add(
        ExpenseReceipt(
            trip_id=trip_id,
            forex_id=forex.id,
            amount=42.0,
            currency="GBP",
            merchant_name="Heathrow Express",
            mcc_code="4111",
            ocr_matched=False,
            ocr_extracted_json="{}",
        )
    )
    db.add(
        NotificationLog(
            trip_id=trip_id,
            channel="TELEGRAM_SIM",
            event_key="FOREX_SWIPE",
            title="Card Swipe Detected · £42.00",
            message_text="Heathrow Express (MCC 4111 · Rail Transit). Snap receipt photo to auto-reconcile OCR.",
            action_payload_json=json.dumps({"trip_id": trip_id, "actions": ["OCR_RECEIPT"]}),
        )
    )
    await db.commit()
    broadcaster.emit_xray(
        tool_name="forex_card_swipe_webhook",
        provider="treasury_engine",
        latency_ms=21,
        status="OK",
        summary=f"Card •••• 4821 swiped £42.00 at Heathrow Express (total spent £{forex.spent_amount:.2f})",
        output_json={"merchant": "Heathrow Express", "mcc": "4111", "amount": 42.0, "spent_total": forex.spent_amount},
    )
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})
    return await build_trip_bundle(trip_id, db)


@router.post("/forex/{trip_id}/upload-receipt")
async def upload_receipt(trip_id: int, body: UploadReceiptBody, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    ocr = await ocr_expense_receipt(merchant=body.merchant_name, amount=body.amount, currency="GBP")
    receipts = (await db.execute(select(ExpenseReceipt).where(ExpenseReceipt.trip_id == trip_id))).scalars().all()
    for r in receipts:
        r.ocr_matched = True
        r.ocr_extracted_json = json.dumps(ocr)

    await db.commit()
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})
    return await build_trip_bundle(trip_id, db)


@router.post("/forex/{trip_id}/sweep")
async def sweep_forex(trip_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    forex = (
        await db.execute(select(ForexAllowance).where(ForexAllowance.trip_id == trip_id).order_by(desc(ForexAllowance.id)))
    ).scalars().first()
    if not forex:
        raise HTTPException(status_code=400, detail="No forex allowance issued yet")

    unused = max(0.0, round(float(forex.card_load_amount) - float(forex.spent_amount), 2))
    forex.unused_swept_amount = unused
    forex.card_status = "SWEPT"
    trip.status = "COMPLETED_SWEPT"
    trip.current_stage = 8

    db.add(
        NotificationLog(
            trip_id=trip_id,
            channel="TELEGRAM_SIM",
            event_key="FOREX_SWEPT",
            title=f"T+24h Auto-Sweep Complete · £{unused:.2f}",
            message_text=f"Unused balance £{unused:.2f} swept back to Info Services ENG Treasury. Card •••• 4821 locked.",
            action_payload_json="{}",
        )
    )
    await db.commit()
    broadcaster.emit_xray(
        tool_name="forex_t24h_auto_sweep",
        provider="treasury_engine",
        latency_ms=24,
        status="OK",
        summary=f"Swept £{unused:.2f} unused balance back to corporate treasury",
        output_json={"unused_swept_amount": unused, "card_status": "SWEPT"},
    )
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})
    return await build_trip_bundle(trip_id, db)


@router.post("/disruptions/{trip_id}/trigger")
async def trigger_disruption(trip_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    event = (
        await db.execute(select(DisruptionEvent).where(DisruptionEvent.trip_id == trip_id).order_by(desc(DisruptionEvent.id)))
    ).scalars().first()
    if event:
        event.original_flight_ref = "BA-119 (11:30 PM)"
        event.rebooked_flight_ref = "BA-117 (07:15 AM)"
        event.hotel_extended = True
        event.forex_extended = True
        event.employee_confirm_status = "PENDING"
        event.triggered_at = _utcnow()
    else:
        db.add(
            DisruptionEvent(
                trip_id=trip_id,
                original_flight_ref="BA-119 (11:30 PM)",
                rebooked_flight_ref="BA-117 (07:15 AM)",
                hotel_extended=True,
                forex_extended=True,
                employee_confirm_status="PENDING",
            )
        )

    trip.current_stage = 8
    trip.status = "DISRUPTION_RESCUE"

    db.add(
        NotificationLog(
            trip_id=trip_id,
            channel="TELEGRAM_SIM",
            event_key="DISRUPTION_RESCUE",
            title="🚨 Midnight Rescue Ready · BA-119 Cancelled",
            message_text=(
                "BA-119 (11:30 PM) cancelled due to Heathrow fog. AgentX auto-held BA-117 (07:15 AM), "
                "extended Hilton Canary Wharf +1 night & Forex window +24h."
            ),
            action_payload_json=json.dumps({"trip_id": trip_id, "actions": ["CONFIRM_RESCUE"]}),
        )
    )
    await db.commit()
    broadcaster.emit_xray(
        tool_name="midnight_disruption_rescue",
        provider="autonomous_agent",
        latency_ms=38,
        status="RESCUE_READY",
        summary="BA-119 cancelled → auto-held BA-117 (07:15 AM) + hotel & forex extended",
        output_json={
            "cancelled": "BA-119 (11:30 PM)",
            "rebooked": "BA-117 (07:15 AM)",
            "hotel_extended": True,
            "forex_extended": True,
        },
    )
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})
    return await build_trip_bundle(trip_id, db)


@router.post("/disruptions/{trip_id}/confirm")
async def confirm_disruption(trip_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    event = (
        await db.execute(select(DisruptionEvent).where(DisruptionEvent.trip_id == trip_id).order_by(desc(DisruptionEvent.id)))
    ).scalars().first()
    if not event:
        raise HTTPException(status_code=404, detail="No disruption event active")

    event.employee_confirm_status = "CONFIRMED"
    trip.status = "RESCUE_CONFIRMED"

    db.add(
        NotificationLog(
            trip_id=trip_id,
            channel="TELEGRAM_SIM",
            event_key="RESCUE_CONFIRMED",
            title="Rescue Confirmed · BA-117 (07:15 AM)",
            message_text="Boarding pass updated to BA-117 (07:15 AM). Hotel & Forex card guardrails synced.",
            action_payload_json="{}",
        )
    )
    await db.commit()
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})
    return await build_trip_bundle(trip_id, db)


@router.post("/ai/policy-chat")
async def policy_chat(body: PolicyChatBody, db: AsyncSession = Depends(get_db)) -> dict:
    vec_res = await vector_search_policies(db, body.question, top_k=4)
    chunks = [f"{r['title']}: {r['chunk_text']}" for r in vec_res["results"]]
    ans = await answer_policy_question(body.question, chunks)
    ans["vector_matches"] = vec_res["results"]
    ans["embed_provider"] = vec_res["embed_provider"]
    return ans


@router.post("/ai/reindex-policies")
async def reindex_policies(db: AsyncSession = Depends(get_db)) -> dict:
    return await ensure_policy_embeddings(db, force=True)


@router.post("/agent/run")
async def run_agent_endpoint(body: AgentRunBody, db: AsyncSession = Depends(get_db)) -> dict:
    return await run_autonomous_agent(
        goal=body.goal,
        trip_id=body.trip_id,
        db=db,
        max_steps=max(1, min(8, body.max_steps)),
        mode=body.mode,
    )


@router.get("/agent/runs/{trip_id}")
async def list_agent_runs_endpoint(trip_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    return {"runs": await list_agent_runs_for_trip(trip_id, db)}


@router.get("/agent/run/{run_id}")
async def get_agent_run_endpoint(run_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    run = await get_agent_run_by_id(run_id, db, include_bundle=False)
    if not run:
        raise HTTPException(status_code=404, detail="Agent run not found")
    return run


@router.post("/agent/runs/{run_id}/resume")
async def resume_agent_run_endpoint(
    run_id: int,
    body: ResumeAgentBody,
    db: AsyncSession = Depends(get_db),
) -> dict:
    try:
        return await resume_agent_run(run_id, body.decision, body.note, db)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.get("/approvals/ooo")
async def get_ooo_status() -> dict:
    return {"ooo": _APPROVER_OOO}


@router.post("/approvals/ooo")
async def set_ooo_status(body: OooToggleBody) -> dict:
    role = body.role.upper()
    if role not in _APPROVER_OOO:
        raise HTTPException(status_code=400, detail="Unsupported approver role")
    _APPROVER_OOO[role] = bool(body.is_ooo)
    broadcaster.emit_xray(
        tool_name="approver_ooo_toggle",
        provider="workflow_engine",
        latency_ms=12,
        status="OK",
        summary=f"{role} Out-of-Office set to {_APPROVER_OOO[role]}",
        output_json={"role": role, "is_ooo": _APPROVER_OOO[role]},
    )
    return {"ooo": _APPROVER_OOO}


@router.post("/approvals/{trip_id}/evaluate-routing")
async def evaluate_approval_routing(trip_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    b = await build_trip_bundle(trip_id, db)
    trip = b["trip"]
    flight = next((bk for bk in b["bookings"] if bk["booking_type"] == "FLIGHT"), None)
    fare_inr = float(flight["corporate_amount_inr"]) if flight else 68500.0
    cap_inr = float(b["employee"]["flight_cap_inr"]) if b["employee"] else 85000.0
    fit = int(trip["policy_fit_score"])
    bleisure = int(trip["bleisure_days"])

    if fare_inr <= 50000 and fit >= 95 and bleisure == 0:
        tier = "AUTO_APPROVED"
        assigned_role = "ZERO_TOUCH_BOT"
        assigned_name = "Autonomous Policy Engine"
        reason = f"Fare ₹{int(fare_inr):,} ≤ ₹50,000, Policy Fit {fit}% ≥ 95%, no bleisure — auto-approved."
    elif fare_inr <= cap_inr and bleisure <= 2:
        tier = "PROJECT_HEAD_ONLY"
        if _APPROVER_OOO.get("PROJECT_HEAD"):
            assigned_role = "MANAGEMENT"
            assigned_name = "Vikram Mehta (VP · OOO Delegation)"
            reason = "In-policy mid-tier trip; Project Head is OOO, instantly delegated to VP Vikram Mehta."
        else:
            assigned_role = "PROJECT_HEAD"
            assigned_name = "Priya Nair (Project Head)"
            reason = f"Fare ₹{int(fare_inr):,} is within ₹{int(cap_inr):,} cap — skipped VP queue."
    else:
        tier = "MANAGEMENT_VP"
        if _APPROVER_OOO.get("MANAGEMENT"):
            assigned_role = "PROJECT_HEAD"
            assigned_name = "Priya Nair (Backup · OOO Delegation)"
            reason = "VP Vikram Mehta is Out-of-Office; instantly delegated to backup approver Priya Nair."
        else:
            assigned_role = "MANAGEMENT"
            assigned_name = "Vikram Mehta (VP)"
            reason = f"Requires Management VP sign-off (fare ₹{int(fare_inr):,}, bleisure {bleisure}d)."

    result = {
        "trip_id": trip_id,
        "tier": tier,
        "assigned_role": assigned_role,
        "assigned_name": assigned_name,
        "ooo_delegated": "OOO Delegation" in assigned_name,
        "fare_inr": int(fare_inr),
        "cap_inr": int(cap_inr),
        "reason": reason,
        "ooo_state": dict(_APPROVER_OOO),
    }
    broadcaster.emit_xray(
        tool_name="evaluate_approval_routing",
        provider="workflow_engine",
        latency_ms=16,
        status="OK",
        summary=f"Routed {trip['trip_code']} → {tier} ({assigned_name})",
        output_json=result,
    )
    return result


@router.get("/visa/{trip_id}/packet")
async def get_visa_packet(trip_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    b = await build_trip_bundle(trip_id, db)
    trip = b["trip"]
    emp = b["employee"] or {}
    passport = b["passport"] or {}
    docs = b["documents"]
    hr_signed = any(d.get("hr_approved_at") for d in docs) or trip["status"] in {
        "HR_SIGNED_OFF",
        "BOOKED",
        "FOREX_ACTIVE",
        "COMPLETED_SWEPT",
    }
    flight = next((bk for bk in b["bookings"] if bk["booking_type"] == "FLIGHT"), None)
    hotel = next((bk for bk in b["bookings"] if bk["booking_type"] == "HOTEL"), None)

    noc_body = (
        f"To The Visa Officer,\n\n"
        f"This certifies that {emp.get('full_name', 'Aarav Sharma')} ({emp.get('department_name', 'Engineering')}, "
        f"Grade {emp.get('grade', 'L3')}) is a full-time employee of Info Services LLC traveling from "
        f"{trip['origin_iata']} to {trip['destination_iata']} from {trip['departure_date']} to {trip['return_date']} "
        f"for: {trip['purpose']}.\n\n"
        f"All corporate flight, accommodation, travel insurance, and per-diem expenses are fully sponsored by Info Services LLC. "
        f"We have no objection to this visit and confirm the employee will resume regular duties immediately upon return."
    )

    return {
        "packet_ref": f"PKT-{str(trip['trip_code']).strip('#')}",
        "generated_at": _utcnow().isoformat() + "Z",
        "trip": trip,
        "employee": emp,
        "passport": passport,
        "hr_signed_off": hr_signed,
        "hr_officer": "Ananya Iyer · HR Compliance Lead",
        "noc_letter": {
            "subject": f"No Objection Certificate (NOC) — {emp.get('full_name', 'Traveler')} ({trip['trip_code']})",
            "body": noc_body,
        },
        "flight": flight or {
            "provider_ref": "BA118",
            "title": "British Airways Direct · BLR → LHR",
            "corporate_amount_inr": 68500,
            "status": "HELD",
        },
        "hotel": hotel or {
            "provider_ref": "HIL-CW-402",
            "title": "Hilton London Canary Wharf",
            "corporate_amount_inr": 64000,
            "status": "CONFIRMED" if hr_signed else "PENDING",
        },
        "insurance": {
            "provider": "Global Travel & Medical Shield",
            "policy_no": "CORP-INS-991",
            "coverage": "£500,000 Medical + Trip Cancellation",
        },
        "documents": docs,
    }


@router.post("/forex/{trip_id}/upload-receipt-file")
async def upload_receipt_file(
    trip_id: int,
    merchant_name: str = Form("Heathrow Express"),
    amount: float = Form(42.0),
    file: UploadFile | None = File(None),
    db: AsyncSession = Depends(get_db),
) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    raw_bytes: bytes | None = None
    mime_type: str | None = None
    filename = "receipt_upload.png"
    if file is not None:
        raw_bytes = await file.read()
        mime_type = file.content_type
        filename = file.filename or filename

    ocr = await ocr_expense_receipt(
        merchant=merchant_name,
        amount=amount,
        currency="GBP",
        image_bytes=raw_bytes,
        mime_type=mime_type,
    )

    forex = (
        await db.execute(select(ForexAllowance).where(ForexAllowance.trip_id == trip_id).order_by(desc(ForexAllowance.id)))
    ).scalars().first()
    if not forex:
        await issue_forex(trip_id, db)
        forex = (
            await db.execute(select(ForexAllowance).where(ForexAllowance.trip_id == trip_id).order_by(desc(ForexAllowance.id)))
        ).scalars().first()

    detected_amt = float(ocr.get("amount_detected") or amount)
    db.add(
        ExpenseReceipt(
            trip_id=trip_id,
            forex_id=forex.id,
            amount=round(detected_amt, 2),
            currency=str(ocr.get("currency") or "GBP"),
            merchant_name=str(ocr.get("merchant_detected") or merchant_name),
            mcc_code="4111",
            receipt_path=f"uploads/{filename}",
            ocr_matched=bool(ocr.get("ocr_matched", True)),
            ocr_extracted_json=json.dumps(ocr),
        )
    )
    forex.spent_amount = round(float(forex.spent_amount) + detected_amt, 2)
    await db.commit()
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})
    bundle = await build_trip_bundle(trip_id, db)
    bundle["ocr_result"] = ocr
    return bundle


@router.post("/forex/{trip_id}/request-boost")
async def request_forex_boost(trip_id: int, body: BoostRequestBody, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    db.add(
        NotificationLog(
            trip_id=trip_id,
            channel="TELEGRAM_SIM",
            event_key="FOREX_BOOST_REQUEST",
            title=f"1-Hour Limit Boost Requested · +£{body.amount_gbp:.0f}",
            message_text=f"Reason: {body.reason}. Finance can approve a temporary 60-minute limit boost in 1 tap.",
            action_payload_json=json.dumps({"trip_id": trip_id, "actions": ["APPROVE_BOOST"]}),
        )
    )
    await db.commit()
    broadcaster.emit_xray(
        tool_name="forex_boost_request",
        provider="treasury_engine",
        latency_ms=18,
        status="PENDING",
        summary=f"Requested 1h limit boost (+£{body.amount_gbp:.0f}) on {trip.trip_code}",
        output_json={"amount_gbp": body.amount_gbp, "reason": body.reason},
    )
    broadcaster.publish("trip_updated", {"trip_id": trip_id})
    return await build_trip_bundle(trip_id, db)


@router.post("/forex/{trip_id}/approve-boost")
async def approve_forex_boost(trip_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    forex = (
        await db.execute(select(ForexAllowance).where(ForexAllowance.trip_id == trip_id).order_by(desc(ForexAllowance.id)))
    ).scalars().first()
    if not forex:
        await issue_forex(trip_id, db)
        forex = (
            await db.execute(select(ForexAllowance).where(ForexAllowance.trip_id == trip_id).order_by(desc(ForexAllowance.id)))
        ).scalars().first()
    forex.card_load_amount = round(float(forex.card_load_amount) + 150.0, 2)
    forex.total_amount = round(float(forex.total_amount) + 150.0, 2)
    forex.card_status = "ACTIVE"
    db.add(
        NotificationLog(
            trip_id=trip_id,
            channel="TELEGRAM_SIM",
            event_key="FOREX_BOOST_APPROVED",
            title="1-Hour Limit Boost Approved · +£150.00",
            message_text=f"Card •••• {forex.card_last4} temporarily boosted to £{forex.card_load_amount:.2f} for 60 minutes.",
            action_payload_json="{}",
        )
    )
    await db.commit()
    broadcaster.emit_xray(
        tool_name="forex_boost_approved",
        provider="treasury_engine",
        latency_ms=19,
        status="OK",
        summary=f"Approved +£150 boost on card •••• {forex.card_last4} (new load £{forex.card_load_amount:.2f})",
        output_json={"card_load_amount": forex.card_load_amount, "duration_minutes": 60},
    )
    broadcaster.publish("trip_updated", {"trip_id": trip_id})
    return await build_trip_bundle(trip_id, db)


@router.get("/disruptions/{trip_id}/client-email")
async def draft_client_delay_email(trip_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    b = await build_trip_bundle(trip_id, db)
    trip = b["trip"]
    emp_name = b["employee"]["full_name"] if b["employee"] else "Aarav Sharma"
    orig = b["disruption"]["original_flight_ref"] if b["disruption"] else "BA-119 (11:30 PM)"
    rebook = b["disruption"]["rebooked_flight_ref"] if b["disruption"] else "BA-117 (07:15 AM)"

    fallback = {
        "to": "workshop-leads@client-canarywharf.co.uk",
        "subject": f"Quick Schedule Update: Arrival Shift for {trip['purpose'][:48]}",
        "body": (
            f"Hi Team,\n\n"
            f"Due to an overnight cancellation on {orig}, I've been automatically rebooked onto {rebook} "
            f"arriving into {trip['destination_iata']} the next morning. Could we shift our kickoff session "
            f"from 9:00 AM to 11:00 AM? My hotel and travel arrangements are already updated.\n\n"
            f"Best regards,\n{emp_name}\nInfo Services"
        ),
    }
    prompt = (
        f"Draft a concise, courteous corporate email from {emp_name} at Info Services to the client host "
        f"in {trip['destination_iata']} about flight {orig} cancelling and rebooking on {rebook} for '{trip['purpose']}'. "
        'Return JSON: {"to": "email", "subject": "string", "body": "string"}.'
    )
    res = await run_structured_ai(
        tool_name="draft_delay_client_email",
        prompt=prompt,
        fallback_payload=fallback,
        summary=f"Auto-drafted client delay email for {trip['trip_code']}",
    )
    data = res["data"]
    return {
        "to": data.get("to", fallback["to"]),
        "subject": data.get("subject", fallback["subject"]),
        "body": data.get("body", fallback["body"]),
        "provider": res["provider"],
        "latency_ms": res["latency_ms"],
    }


@router.get("/trips/{trip_id}/pocket-itinerary")
async def get_pocket_itinerary(trip_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    b = await build_trip_bundle(trip_id, db)
    trip = b["trip"]
    flight = next((bk for bk in b["bookings"] if bk["booking_type"] == "FLIGHT"), None)
    forex = b["forex"]
    disruption = b["disruption"]
    active_flight = (
        disruption["rebooked_flight_ref"]
        if (disruption and disruption.get("employee_confirm_status") == "CONFIRMED")
        else (flight["provider_ref"] if flight else "BA118 Direct")
    )
    return {
        "trip_code": trip["trip_code"],
        "traveler": b["employee"]["full_name"] if b["employee"] else "Aarav Sharma",
        "route": f"{trip['origin_iata']} → {trip['destination_iata']}",
        "dates": f"{trip['departure_date']} to {trip['return_date']}",
        "active_flight": active_flight,
        "pnr": f"ISX{str(trip['id']).zfill(3)}LHR",
        "terminal_gate": "BLR T2 → LHR T5 (Gate A14)",
        "hotel": "Hilton London Canary Wharf · South Quay",
        "hotel_checkin": "14:00 GMT (Corporate + Bleisure synced)",
        "embassy_sos": "High Commission of India, London: +44 20 7836 8484",
        "forex_card_last4": forex["card_last4"] if forex else "4821",
        "forex_balance_gbp": round(float(forex["card_load_amount"]) - float(forex["spent_amount"]), 2) if forex else 425.0,
        "forex_status": forex["card_status"] if forex else "READY",
        "offline_qr_payload": f"TRAVEL-AGENTX|{trip['trip_code']}|{active_flight}|ISX{str(trip['id']).zfill(3)}LHR",
    }


@router.get("/admin/overview")
async def admin_overview(db: AsyncSession = Depends(get_db)) -> dict:
    depts = (await db.execute(select(Department).order_by(Department.id))).scalars().all()
    policies = (await db.execute(select(PolicyDocument).order_by(PolicyDocument.id))).scalars().all()
    return {
        "departments": [
            {
                "id": d.id,
                "code": d.code,
                "name": d.name,
                "annual_budget_inr": d.annual_budget_inr,
                "spent_inr": d.spent_inr,
                "flight_cap_inr": d.flight_cap_inr,
                "hotel_cap_per_night": d.hotel_cap_per_night,
                "default_per_diem_gbp": d.default_per_diem_gbp,
            }
            for d in depts
        ],
        "policies": [
            {
                "id": p.id,
                "department_id": p.department_id,
                "title": p.title,
                "chunk_text": p.chunk_text,
            }
            for p in policies
        ],
    }
