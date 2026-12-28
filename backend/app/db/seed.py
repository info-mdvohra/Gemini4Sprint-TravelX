from datetime import date, datetime, timedelta, timezone
from passlib.context import CryptContext
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db.models import (
    Approval,
    Booking,
    Department,
    Employee,
    EmployeeDocument,
    NotificationLog,
    PolicyDocument,
    TravelRequest,
)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


async def seed_database(db: AsyncSession, force: bool = False) -> None:
    if not force:
        count = (await db.execute(select(func.count(Department.id)))).scalar() or 0
        if count > 0:
            return

    settings = get_settings()
    pw_hash = pwd_context.hash(settings.DEMO_PASSWORD)

    depts = [
        Department(
            code="ENG",
            name="Engineering",
            annual_budget_inr=6500000.0,
            spent_inr=1420000.0,
            flight_cap_inr=85000.0,
            hotel_cap_per_night=18000.0,
            default_per_diem_gbp=90.0,
        ),
        Department(
            code="SALES",
            name="Enterprise Sales",
            annual_budget_inr=8200000.0,
            spent_inr=2890000.0,
            flight_cap_inr=95000.0,
            hotel_cap_per_night=22000.0,
            default_per_diem_gbp=110.0,
        ),
        Department(
            code="HR",
            name="Human Resources",
            annual_budget_inr=2400000.0,
            spent_inr=410000.0,
            flight_cap_inr=70000.0,
            hotel_cap_per_night=15000.0,
            default_per_diem_gbp=80.0,
        ),
        Department(
            code="FIN",
            name="Finance & Treasury",
            annual_budget_inr=3000000.0,
            spent_inr=520000.0,
            flight_cap_inr=75000.0,
            hotel_cap_per_night=16000.0,
            default_per_diem_gbp=85.0,
        ),
        Department(
            code="MGMT",
            name="Executive Management",
            annual_budget_inr=5000000.0,
            spent_inr=950000.0,
            flight_cap_inr=140000.0,
            hotel_cap_per_night=28000.0,
            default_per_diem_gbp=130.0,
        ),
    ]
    db.add_all(depts)
    await db.flush()

    dept_map = {d.code: d for d in depts}

    employees = [
        Employee(
            department_id=dept_map["ENG"].id,
            full_name="Aarav Sharma",
            email="aarav.sharma@infoservices.com",
            role="EMPLOYEE",
            grade="L3",
            password_hash=pw_hash,
            avatar_initials="AS",
        ),
        Employee(
            department_id=dept_map["ENG"].id,
            full_name="Priya Nair",
            email="priya.nair@infoservices.com",
            role="PROJECT_HEAD",
            grade="L5",
            password_hash=pw_hash,
            avatar_initials="PN",
        ),
        Employee(
            department_id=dept_map["MGMT"].id,
            full_name="Vikram Mehta",
            email="vikram.mehta@infoservices.com",
            role="MANAGEMENT",
            grade="VP",
            password_hash=pw_hash,
            avatar_initials="VM",
        ),
        Employee(
            department_id=dept_map["HR"].id,
            full_name="Ananya Iyer",
            email="ananya.iyer@infoservices.com",
            role="HR",
            grade="L5",
            password_hash=pw_hash,
            avatar_initials="AI",
        ),
        Employee(
            department_id=dept_map["FIN"].id,
            full_name="Rohan Kapoor",
            email="rohan.kapoor@infoservices.com",
            role="FINANCE",
            grade="L6",
            password_hash=pw_hash,
            avatar_initials="RK",
        ),
        Employee(
            department_id=dept_map["MGMT"].id,
            full_name="SysAdmin Ops",
            email="admin@infoservices.com",
            role="ADMIN",
            grade="ADM",
            password_hash=pw_hash,
            avatar_initials="AD",
        ),
    ]
    db.add_all(employees)
    await db.flush()

    emp_map = {e.role: e for e in employees}

    db.add(
        EmployeeDocument(
            employee_id=emp_map["EMPLOYEE"].id,
            doc_type="PASSPORT",
            file_path="vault/aarav_passport.pdf",
            passport_number_masked="Z••••8421",
            nationality="Indian",
            expiry_date=date(2029, 12, 12),
            blank_pages=4,
            is_verified=True,
        )
    )

    now = _utcnow()
    trip = TravelRequest(
        trip_code="#IS-2027-041",
        employee_id=emp_map["EMPLOYEE"].id,
        initiated_by_id=emp_map["PROJECT_HEAD"].id,
        origin_iata="BLR",
        destination_iata="LHR",
        departure_date=date(2027, 1, 11),
        return_date=date(2027, 1, 15),
        purpose="Client AI Architecture Workshop (Canary Wharf, London)",
        current_stage=2,
        status="FARE_HELD",
        policy_fit_score=96,
        fare_hold_expires_at=now + timedelta(hours=24),
        bleisure_days=0,
    )
    db.add(trip)
    await db.flush()

    db.add(
        Approval(
            trip_id=trip.id,
            approver_id=emp_map["MANAGEMENT"].id,
            backup_approver_id=emp_map["PROJECT_HEAD"].id,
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
            title="British Airways Direct · BLR → LHR (24h GDS Fare-Hold)",
            is_fare_hold=True,
            fare_hold_expires_at=now + timedelta(hours=24),
            transit_visa_safe=True,
            transit_warning=None,
            is_bleisure_personal=False,
            corporate_amount_inr=68500.0,
            personal_amount_inr=0.0,
            status="HELD",
        )
    )

    db.add(
        NotificationLog(
            trip_id=trip.id,
            recipient_id=emp_map["MANAGEMENT"].id,
            channel="TELEGRAM_SIM",
            event_key="APPROVAL_REQUEST",
            title="1-Tap Approval · #IS-2027-041",
            message_text=(
                "Aarav Sharma (ENG L3) · BLR → LHR (Jan 11–15, 2027). "
                "Policy Fit: 96%. BA118 Direct held for 24h at ₹68,500 (under ₹85,000 cap)."
            ),
            action_payload_json=f'{{"trip_id": {trip.id}, "actions": ["APPROVE", "REJECT"]}}',
            is_read=False,
        )
    )

    policy_chunks = [
        ("ENG Flight Cap", "Engineering international economy flight cap is ₹85,000 per round-trip."),
        ("ENG Hotel Cap", "Engineering hotel cap in Tier-1 cities (London/NYC) is ₹18,000 per night."),
        ("24h GDS Fare-Hold", "All in-policy trips automatically lock a 24-hour GDS fare-hold before approval."),
        ("SLA Escalation", "Pending approvals trigger a T+7h reminder nudge and T+24h backup escalation."),
        ("6-Month Passport Rule", "Passport expiry must be >= Return Date + 6 Months with at least 2 blank pages."),
        ("HR AI Disclaimer", "All AI vision document checks must display a human-review disclaimer before HR sign-off."),
        ("Transit-Visa Filter", "Routes through Schengen/EU hubs without an Airport Transit Visa are hard-filtered."),
        ("Bleisure Split", "Personal weekend extensions are billed 100% to the employee's personal card."),
        ("Forex 85/15 Split", "Forex allowance is issued 85% on Corporate Forex Card and 15% emergency cash."),
        ("Card Guardrails", "Forex cards activate T-12h, block Gambling/Luxury MCCs, and auto-sweep at T+24h."),
    ]
    for title, text in policy_chunks:
        db.add(
            PolicyDocument(
                department_id=dept_map["ENG"].id,
                title=title,
                chunk_text=text,
                embedding_json="[]",
            )
        )

    await db.commit()
