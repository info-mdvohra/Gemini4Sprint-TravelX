import json
from datetime import date, datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.router import run_structured_ai
from app.db.database import get_db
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
    TravelRequest,
    TripDocument,
)
from app.events import broadcaster

router = APIRouter(prefix="/trips", tags=["trips"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _iso(dt: datetime | date | None) -> str | None:
    if dt is None:
        return None
    if isinstance(dt, datetime):
        return dt.isoformat() + "Z"
    return dt.isoformat()


async def build_trip_bundle(trip_id: int, db: AsyncSession) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail=f"Trip {trip_id} not found")

    emp = (await db.execute(select(Employee).where(Employee.id == trip.employee_id))).scalar_one_or_none()
    dept = (
        (await db.execute(select(Department).where(Department.id == emp.department_id))).scalar_one_or_none()
        if emp
        else None
    )
    passport = (
        await db.execute(
            select(EmployeeDocument).where(
                EmployeeDocument.employee_id == trip.employee_id,
                EmployeeDocument.doc_type == "PASSPORT",
            )
        )
    ).scalar_one_or_none()
    approval = (
        await db.execute(select(Approval).where(Approval.trip_id == trip.id).order_by(desc(Approval.id)))
    ).scalars().first()
    documents = (
        await db.execute(select(TripDocument).where(TripDocument.trip_id == trip.id).order_by(TripDocument.id))
    ).scalars().all()
    bookings = (
        await db.execute(select(Booking).where(Booking.trip_id == trip.id).order_by(Booking.id))
    ).scalars().all()
    forex = (
        await db.execute(select(ForexAllowance).where(ForexAllowance.trip_id == trip.id).order_by(desc(ForexAllowance.id)))
    ).scalars().first()
    receipts = (
        await db.execute(select(ExpenseReceipt).where(ExpenseReceipt.trip_id == trip.id).order_by(desc(ExpenseReceipt.id)))
    ).scalars().all()
    disruption = (
        await db.execute(
            select(DisruptionEvent).where(DisruptionEvent.trip_id == trip.id).order_by(desc(DisruptionEvent.id))
        )
    ).scalars().first()
    notifications = (
        await db.execute(
            select(NotificationLog)
            .where(NotificationLog.trip_id == trip.id)
            .order_by(desc(NotificationLog.id))
            .limit(20)
        )
    ).scalars().all()

    return {
        "trip": {
            "id": trip.id,
            "trip_code": trip.trip_code,
            "employee_id": trip.employee_id,
            "initiated_by_id": trip.initiated_by_id,
            "origin_iata": trip.origin_iata,
            "destination_iata": trip.destination_iata,
            "departure_date": _iso(trip.departure_date),
            "return_date": _iso(trip.return_date),
            "purpose": trip.purpose,
            "current_stage": trip.current_stage,
            "status": trip.status,
            "policy_fit_score": trip.policy_fit_score,
            "fare_hold_expires_at": _iso(trip.fare_hold_expires_at),
            "bleisure_days": trip.bleisure_days,
        },
        "employee": {
            "id": emp.id,
            "full_name": emp.full_name,
            "email": emp.email,
            "role": emp.role,
            "grade": emp.grade,
            "department_code": dept.code if dept else "ENG",
            "department_name": dept.name if dept else "Engineering",
            "flight_cap_inr": dept.flight_cap_inr if dept else 85000.0,
            "hotel_cap_per_night": dept.hotel_cap_per_night if dept else 18000.0,
            "avatar_initials": emp.avatar_initials,
        }
        if emp
        else None,
        "passport": {
            "id": passport.id,
            "doc_type": passport.doc_type,
            "passport_number_masked": passport.passport_number_masked,
            "nationality": passport.nationality,
            "expiry_date": _iso(passport.expiry_date),
            "blank_pages": passport.blank_pages,
            "is_verified": passport.is_verified,
        }
        if passport
        else None,
        "approval": {
            "id": approval.id,
            "approver_id": approval.approver_id,
            "backup_approver_id": approval.backup_approver_id,
            "stage": approval.stage,
            "decision": approval.decision,
            "nudge_count": approval.nudge_count,
            "last_nudged_at": _iso(approval.last_nudged_at),
            "escalate_at": _iso(approval.escalate_at),
            "decided_at": _iso(approval.decided_at),
        }
        if approval
        else None,
        "documents": [
            {
                "id": d.id,
                "doc_type": d.doc_type,
                "file_path": d.file_path,
                "ai_check_status": d.ai_check_status,
                "ai_clarity_score": d.ai_clarity_score,
                "ai_feedback": json.loads(d.ai_feedback_json or "{}"),
                "ai_disclaimer_shown": d.ai_disclaimer_shown,
                "hr_reviewed_by": d.hr_reviewed_by,
                "hr_approved_at": _iso(d.hr_approved_at),
            }
            for d in documents
        ],
        "bookings": [
            {
                "id": b.id,
                "booking_type": b.booking_type,
                "provider_ref": b.provider_ref,
                "title": b.title,
                "is_fare_hold": b.is_fare_hold,
                "fare_hold_expires_at": _iso(b.fare_hold_expires_at),
                "transit_visa_safe": b.transit_visa_safe,
                "transit_warning": b.transit_warning,
                "is_bleisure_personal": b.is_bleisure_personal,
                "corporate_amount_inr": b.corporate_amount_inr,
                "personal_amount_inr": b.personal_amount_inr,
                "status": b.status,
            }
            for b in bookings
        ],
        "forex": {
            "id": forex.id,
            "currency": forex.currency,
            "daily_per_diem": forex.daily_per_diem,
            "transit_buffer": forex.transit_buffer,
            "total_amount": forex.total_amount,
            "card_load_amount": forex.card_load_amount,
            "cash_pickup_amount": forex.cash_pickup_amount,
            "card_last4": forex.card_last4,
            "card_status": forex.card_status,
            "card_active_from": _iso(forex.card_active_from),
            "card_active_until": _iso(forex.card_active_until),
            "blocked_mccs": json.loads(forex.blocked_mccs_json or "[]"),
            "spent_amount": forex.spent_amount,
            "unused_swept_amount": forex.unused_swept_amount,
        }
        if forex
        else None,
        "receipts": [
            {
                "id": r.id,
                "amount": r.amount,
                "currency": r.currency,
                "merchant_name": r.merchant_name,
                "mcc_code": r.mcc_code,
                "ocr_matched": r.ocr_matched,
                "ocr_extracted": json.loads(r.ocr_extracted_json or "{}"),
                "created_at": _iso(r.created_at),
            }
            for r in receipts
        ],
        "disruption": {
            "id": disruption.id,
            "original_flight_ref": disruption.original_flight_ref,
            "rebooked_flight_ref": disruption.rebooked_flight_ref,
            "hotel_extended": disruption.hotel_extended,
            "forex_extended": disruption.forex_extended,
            "employee_confirm_status": disruption.employee_confirm_status,
            "triggered_at": _iso(disruption.triggered_at),
        }
        if disruption
        else None,
        "notifications": [
            {
                "id": n.id,
                "channel": n.channel,
                "event_key": n.event_key,
                "title": n.title,
                "message_text": n.message_text,
                "action_payload": json.loads(n.action_payload_json or "{}"),
                "is_read": n.is_read,
                "created_at": _iso(n.created_at),
            }
            for n in notifications
        ],
    }


class CreateTripRequest(BaseModel):
    nlp_prompt: str | None = None
    origin_iata: str = "BLR"
    destination_iata: str = "LHR"
    departure_date: str = "2027-01-11"
    return_date: str = "2027-01-15"
    purpose: str = "Client Strategy & Architecture Review"
    employee_email: str = "aarav.sharma@infoservices.com"


@router.get("")
async def list_trips(db: AsyncSession = Depends(get_db)) -> list[dict]:
    trips = (await db.execute(select(TravelRequest).order_by(desc(TravelRequest.id)))).scalars().all()
    return [
        {
            "id": t.id,
            "trip_code": t.trip_code,
            "origin_iata": t.origin_iata,
            "destination_iata": t.destination_iata,
            "departure_date": _iso(t.departure_date),
            "return_date": _iso(t.return_date),
            "purpose": t.purpose,
            "current_stage": t.current_stage,
            "status": t.status,
            "policy_fit_score": t.policy_fit_score,
            "bleisure_days": t.bleisure_days,
        }
        for t in trips
    ]


@router.get("/{trip_id}")
async def get_trip(trip_id: int, db: AsyncSession = Depends(get_db)) -> dict:
    return await build_trip_bundle(trip_id, db)


@router.post("")
async def create_trip(body: CreateTripRequest, db: AsyncSession = Depends(get_db)) -> dict:
    origin = body.origin_iata.upper()
    dest = body.destination_iata.upper()
    purpose = body.purpose
    dep_date = date.fromisoformat(body.departure_date)
    ret_date = date.fromisoformat(body.return_date)
    fit_score = 96

    if body.nlp_prompt:
        ai_res = await run_structured_ai(
            tool_name="parse_trip_initiation",
            prompt=(
                f"Parse this corporate travel request into JSON: '{body.nlp_prompt}'. "
                'Return keys: "origin_iata", "destination_iata", "departure_date" (YYYY-MM-DD), '
                '"return_date" (YYYY-MM-DD), "purpose", "policy_fit_score" (int 70-100).'
            ),
            fallback_payload={
                "origin_iata": origin,
                "destination_iata": dest,
                "departure_date": dep_date.isoformat(),
                "return_date": ret_date.isoformat(),
                "purpose": body.nlp_prompt[:140],
                "policy_fit_score": 94,
            },
            summary=f"Parsed NLP travel request: {body.nlp_prompt[:60]}",
        )
        d = ai_res["data"]
        origin = str(d.get("origin_iata", origin)).upper()[:8]
        dest = str(d.get("destination_iata", dest)).upper()[:8]
        purpose = str(d.get("purpose", purpose))
        fit_score = int(d.get("policy_fit_score", fit_score))
        try:
            dep_date = date.fromisoformat(str(d.get("departure_date", dep_date.isoformat())))
            ret_date = date.fromisoformat(str(d.get("return_date", ret_date.isoformat())))
        except ValueError:
            pass

    emp = (
        await db.execute(select(Employee).where(Employee.email == body.employee_email.strip().lower()))
    ).scalar_one_or_none()
    if not emp:
        emp = (await db.execute(select(Employee).where(Employee.role == "EMPLOYEE"))).scalar_one()

    initiator = (await db.execute(select(Employee).where(Employee.role == "PROJECT_HEAD"))).scalar_one_or_none()
    approver = (await db.execute(select(Employee).where(Employee.role == "MANAGEMENT"))).scalar_one_or_none()

    count = (await db.execute(select(func.count(TravelRequest.id)))).scalar() or 0
    trip_code = f"#IS-2027-{42 + count:03d}"
    now = _utcnow()

    trip = TravelRequest(
        trip_code=trip_code,
        employee_id=emp.id,
        initiated_by_id=initiator.id if initiator else emp.id,
        origin_iata=origin,
        destination_iata=dest,
        departure_date=dep_date,
        return_date=ret_date,
        purpose=purpose,
        current_stage=2,
        status="FARE_HELD",
        policy_fit_score=fit_score,
        fare_hold_expires_at=now + timedelta(hours=24),
        bleisure_days=0,
    )
    db.add(trip)
    await db.flush()

    db.add(
        Approval(
            trip_id=trip.id,
            approver_id=approver.id if approver else emp.id,
            backup_approver_id=initiator.id if initiator else emp.id,
            stage=3,
            decision="PENDING",
            nudge_count=0,
            escalate_at=now + timedelta(hours=24),
        )
    )
    db.add(
        Booking(
            trip_id=trip.id,
            booking_type="FLIGHT",
            provider_ref="BA118",
            title=f"British Airways Direct · {origin} → {dest} (24h GDS Fare-Hold)",
            is_fare_hold=True,
            fare_hold_expires_at=now + timedelta(hours=24),
            transit_visa_safe=True,
            corporate_amount_inr=68500.0,
            personal_amount_inr=0.0,
            status="HELD",
        )
    )
    await db.commit()

    bundle = await build_trip_bundle(trip.id, db)
    broadcaster.publish("trip_updated", {"trip_id": trip.id, "stage": trip.current_stage, "status": trip.status})
    return bundle


@router.post("/{trip_id}/stage/{stage_num}")
async def jump_stage(trip_id: int, stage_num: int, db: AsyncSession = Depends(get_db)) -> dict:
    trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == trip_id))).scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    trip.current_stage = max(1, min(8, stage_num))
    await db.commit()
    bundle = await build_trip_bundle(trip_id, db)
    broadcaster.publish("trip_updated", {"trip_id": trip_id, "stage": trip.current_stage, "status": trip.status})
    return bundle
