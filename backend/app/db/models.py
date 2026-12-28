from datetime import date, datetime, timezone
from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.db.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Department(Base):
    __tablename__ = "departments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(16), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    annual_budget_inr: Mapped[float] = mapped_column(Float, default=5000000.0)
    spent_inr: Mapped[float] = mapped_column(Float, default=0.0)
    flight_cap_inr: Mapped[float] = mapped_column(Float, default=85000.0)
    hotel_cap_per_night: Mapped[float] = mapped_column(Float, default=18000.0)
    default_per_diem_gbp: Mapped[float] = mapped_column(Float, default=90.0)


class Employee(Base):
    __tablename__ = "employees"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"), nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(160), unique=True, nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False)
    grade: Mapped[str] = mapped_column(String(16), default="L3")
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    avatar_initials: Mapped[str] = mapped_column(String(4), default="IS")


class UserInvite(Base):
    __tablename__ = "user_invites"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(160), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False)
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"), nullable=False)
    token_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class TravelRequest(Base):
    __tablename__ = "travel_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    employee_id: Mapped[int] = mapped_column(ForeignKey("employees.id"), nullable=False)
    initiated_by_id: Mapped[int] = mapped_column(ForeignKey("employees.id"), nullable=False)
    origin_iata: Mapped[str] = mapped_column(String(8), nullable=False)
    destination_iata: Mapped[str] = mapped_column(String(8), nullable=False)
    departure_date: Mapped[date] = mapped_column(Date, nullable=False)
    return_date: Mapped[date] = mapped_column(Date, nullable=False)
    purpose: Mapped[str] = mapped_column(Text, nullable=False)
    current_stage: Mapped[int] = mapped_column(Integer, default=1)
    status: Mapped[str] = mapped_column(String(32), default="INITIATED")
    policy_fit_score: Mapped[int] = mapped_column(Integer, default=96)
    fare_hold_expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    bleisure_days: Mapped[int] = mapped_column(Integer, default=0)


class Approval(Base):
    __tablename__ = "approvals"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("travel_requests.id"), nullable=False)
    approver_id: Mapped[int] = mapped_column(ForeignKey("employees.id"), nullable=False)
    backup_approver_id: Mapped[int | None] = mapped_column(ForeignKey("employees.id"), nullable=True)
    stage: Mapped[int] = mapped_column(Integer, default=3)
    decision: Mapped[str] = mapped_column(String(24), default="PENDING")
    nudge_count: Mapped[int] = mapped_column(Integer, default=0)
    last_nudged_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    escalate_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class EmployeeDocument(Base):
    __tablename__ = "employee_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    employee_id: Mapped[int] = mapped_column(ForeignKey("employees.id"), nullable=False)
    doc_type: Mapped[str] = mapped_column(String(32), nullable=False)
    file_path: Mapped[str] = mapped_column(String(255), default="")
    passport_number_masked: Mapped[str] = mapped_column(String(32), default="Z••••8421")
    nationality: Mapped[str] = mapped_column(String(64), default="Indian")
    expiry_date: Mapped[date] = mapped_column(Date, nullable=False)
    blank_pages: Mapped[int] = mapped_column(Integer, default=4)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True)


class TripDocument(Base):
    __tablename__ = "trip_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("travel_requests.id"), nullable=False)
    doc_type: Mapped[str] = mapped_column(String(40), nullable=False)
    file_path: Mapped[str] = mapped_column(String(255), default="")
    ai_check_status: Mapped[str] = mapped_column(String(24), default="PENDING")
    ai_clarity_score: Mapped[int] = mapped_column(Integer, default=0)
    ai_feedback_json: Mapped[str] = mapped_column(Text, default="{}")
    ai_disclaimer_shown: Mapped[bool] = mapped_column(Boolean, default=False)
    hr_reviewed_by: Mapped[int | None] = mapped_column(ForeignKey("employees.id"), nullable=True)
    hr_approved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("travel_requests.id"), nullable=False)
    booking_type: Mapped[str] = mapped_column(String(24), nullable=False)
    provider_ref: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    is_fare_hold: Mapped[bool] = mapped_column(Boolean, default=False)
    fare_hold_expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    transit_visa_safe: Mapped[bool] = mapped_column(Boolean, default=True)
    transit_warning: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_bleisure_personal: Mapped[bool] = mapped_column(Boolean, default=False)
    corporate_amount_inr: Mapped[float] = mapped_column(Float, default=0.0)
    personal_amount_inr: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(24), default="HELD")


class ForexAllowance(Base):
    __tablename__ = "forex_allowances"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("travel_requests.id"), nullable=False)
    currency: Mapped[str] = mapped_column(String(8), default="GBP")
    daily_per_diem: Mapped[float] = mapped_column(Float, default=90.0)
    transit_buffer: Mapped[float] = mapped_column(Float, default=50.0)
    total_amount: Mapped[float] = mapped_column(Float, default=500.0)
    card_load_amount: Mapped[float] = mapped_column(Float, default=425.0)
    cash_pickup_amount: Mapped[float] = mapped_column(Float, default=75.0)
    card_last4: Mapped[str] = mapped_column(String(4), default="4821")
    card_status: Mapped[str] = mapped_column(String(24), default="LOCKED")
    card_active_from: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    card_active_until: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    blocked_mccs_json: Mapped[str] = mapped_column(
        Text, default='["7995 Gambling", "5944 Luxury Jewelry", "6051 Crypto"]'
    )
    spent_amount: Mapped[float] = mapped_column(Float, default=0.0)
    unused_swept_amount: Mapped[float] = mapped_column(Float, default=0.0)


class ExpenseReceipt(Base):
    __tablename__ = "expense_receipts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("travel_requests.id"), nullable=False)
    forex_id: Mapped[int] = mapped_column(ForeignKey("forex_allowances.id"), nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[str] = mapped_column(String(8), default="GBP")
    merchant_name: Mapped[str] = mapped_column(String(120), nullable=False)
    mcc_code: Mapped[str] = mapped_column(String(16), default="4111")
    receipt_path: Mapped[str] = mapped_column(String(255), default="")
    ocr_matched: Mapped[bool] = mapped_column(Boolean, default=False)
    ocr_extracted_json: Mapped[str] = mapped_column(Text, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)


class DisruptionEvent(Base):
    __tablename__ = "disruption_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("travel_requests.id"), nullable=False)
    original_flight_ref: Mapped[str] = mapped_column(String(32), default="BA-119")
    rebooked_flight_ref: Mapped[str] = mapped_column(String(32), default="BA-117 (07:15 AM)")
    hotel_extended: Mapped[bool] = mapped_column(Boolean, default=True)
    forex_extended: Mapped[bool] = mapped_column(Boolean, default=True)
    employee_confirm_status: Mapped[str] = mapped_column(String(24), default="PENDING")
    triggered_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)


class NotificationLog(Base):
    __tablename__ = "notification_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int | None] = mapped_column(ForeignKey("travel_requests.id"), nullable=True)
    recipient_id: Mapped[int | None] = mapped_column(ForeignKey("employees.id"), nullable=True)
    channel: Mapped[str] = mapped_column(String(24), default="TELEGRAM_SIM")
    event_key: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    message_text: Mapped[str] = mapped_column(Text, nullable=False)
    action_payload_json: Mapped[str] = mapped_column(Text, default="{}")
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)


class PolicyDocument(Base):
    __tablename__ = "policy_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    chunk_text: Mapped[str] = mapped_column(Text, nullable=False)
    embedding_json: Mapped[str] = mapped_column(Text, default="[]")


class AgentRun(Base):
    __tablename__ = "agent_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("travel_requests.id"), nullable=False)
    goal: Mapped[str] = mapped_column(Text, nullable=False)
    mode: Mapped[str] = mapped_column(String(24), default="COPILOT")
    status: Mapped[str] = mapped_column(String(24), default="RUNNING")
    paused_gate_type: Mapped[str | None] = mapped_column(String(48), nullable=True)
    paused_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    provider: Mapped[str] = mapped_column(String(64), default="local_fallback")
    final_summary: Mapped[str] = mapped_column(Text, default="")
    total_latency_ms: Mapped[int] = mapped_column(Integer, default=0)
    conversation_json: Mapped[str] = mapped_column(Text, default="[]")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)


class AgentRunStep(Base):
    __tablename__ = "agent_run_steps"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("agent_runs.id"), nullable=False)
    step_index: Mapped[int] = mapped_column(Integer, nullable=False)
    tool_name: Mapped[str] = mapped_column(String(64), nullable=False)
    args_json: Mapped[str] = mapped_column(Text, default="{}")
    result_json: Mapped[str] = mapped_column(Text, default="{}")
    status: Mapped[str] = mapped_column(String(24), default="OK")
    latency_ms: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)
