import asyncio
import json
import time
from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.embeddings import vector_search_policies
from app.ai.vision import inspect_visa_document, ocr_expense_receipt
from app.api.trips import build_trip_bundle
from app.config import get_settings
from app.db.models import (
    AgentRun,
    AgentRunStep,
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

READ_ONLY_TOOLS = {
    "get_trip_status",
    "search_policy_rag",
    "get_transit_safe_flights",
    "draft_exception_memo",
}

BLOCKED_MCCS = {"7995", "5944", "6051"}
VALID_MODES = {"ASSIST", "COPILOT", "AUTOPILOT"}


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _normalize_mode(mode: str | None) -> str:
    m = (mode or "COPILOT").upper().strip()
    return m if m in VALID_MODES else "COPILOT"


def serialize_agent_step(s: AgentRunStep) -> dict[str, Any]:
    try:
        args = json.loads(s.args_json or "{}")
    except Exception:
        args = {}
    try:
        result = json.loads(s.result_json or "{}")
    except Exception:
        result = {}
    return {
        "id": s.id,
        "run_id": s.run_id,
        "step_index": s.step_index,
        "tool": s.tool_name,
        "args": args,
        "result": result,
        "status": s.status,
        "latency_ms": s.latency_ms,
        "created_at": s.created_at.isoformat() + "Z" if s.created_at else None,
    }


async def serialize_agent_run(run: AgentRun, db: AsyncSession, include_bundle: bool = False) -> dict[str, Any]:
    steps_rows = (
        await db.execute(
            select(AgentRunStep)
            .where(AgentRunStep.run_id == run.id)
            .order_by(AgentRunStep.step_index, AgentRunStep.id)
        )
    ).scalars().all()
    payload: dict[str, Any] = {
        "id": run.id,
        "trip_id": run.trip_id,
        "goal": run.goal,
        "mode": run.mode,
        "status": run.status,
        "provider": run.provider,
        "total_latency_ms": run.total_latency_ms,
        "steps": [serialize_agent_step(s) for s in steps_rows],
        "paused_at_gate": (
            {
                "paused": True,
                "gate_type": run.paused_gate_type,
                "reason": run.paused_reason,
            }
            if run.status == "PAUSED_HITL" and run.paused_gate_type
            else None
        ),
        "summary": run.final_summary,
        "created_at": run.created_at.isoformat() + "Z" if run.created_at else None,
        "updated_at": run.updated_at.isoformat() + "Z" if run.updated_at else None,
    }
    if include_bundle:
        payload["bundle"] = await build_trip_bundle(run.trip_id, db)
    return payload


async def list_agent_runs_for_trip(trip_id: int, db: AsyncSession, limit: int = 10) -> list[dict[str, Any]]:
    runs = (
        await db.execute(
            select(AgentRun)
            .where(AgentRun.trip_id == trip_id)
            .order_by(desc(AgentRun.id))
            .limit(limit)
        )
    ).scalars().all()
    return [await serialize_agent_run(r, db, include_bundle=False) for r in runs]


async def get_agent_run_by_id(run_id: int, db: AsyncSession, include_bundle: bool = False) -> dict[str, Any] | None:
    run = (await db.execute(select(AgentRun).where(AgentRun.id == run_id))).scalar_one_or_none()
    if not run:
        return None
    return await serialize_agent_run(run, db, include_bundle=include_bundle)


async def _exec_tool(
    name: str,
    args: dict[str, Any],
    trip_id: int,
    db: AsyncSession,
    mode: str = "COPILOT",
) -> dict[str, Any]:
    """Execute one real backend tool against SQLite and return structured JSON."""
    if mode == "ASSIST" and name not in READ_ONLY_TOOLS:
        return {
            "blocked_by_mode": True,
            "mode": "ASSIST",
            "tool": name,
            "message": f"Tool '{name}' skipped: Assist mode is read-only.",
        }

    if name == "get_trip_status":
        tid = int(args.get("trip_id", trip_id))
        b = await build_trip_bundle(tid, db)
        return {
            "trip_code": b["trip"]["trip_code"],
            "route": f"{b['trip']['origin_iata']} -> {b['trip']['destination_iata']}",
            "dates": f"{b['trip']['departure_date']} to {b['trip']['return_date']}",
            "current_stage": b["trip"]["current_stage"],
            "status": b["trip"]["status"],
            "policy_fit_score": b["trip"]["policy_fit_score"],
            "approval_decision": b["approval"]["decision"] if b["approval"] else "NONE",
            "passport_expiry": b["passport"]["expiry_date"] if b["passport"] else None,
            "bleisure_days": b["trip"]["bleisure_days"],
            "forex_status": b["forex"]["card_status"] if b["forex"] else "NOT_ISSUED",
            "documents_count": len(b["documents"]),
            "disruption_status": b["disruption"]["employee_confirm_status"] if b["disruption"] else "NONE",
        }

    if name == "search_policy_rag":
        question = str(args.get("question", "corporate travel policy"))
        res = await vector_search_policies(db, question, top_k=3)
        return {
            "embed_provider": res["embed_provider"],
            "matches": res["results"],
        }

    if name == "check_passport_buffer":
        tid = int(args.get("trip_id", trip_id))
        sim_short = bool(args.get("simulate_short_expiry", False))
        trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == tid))).scalar_one_or_none()
        if not trip:
            return {"error": f"Trip {tid} not found"}
        passport = (
            await db.execute(
                select(EmployeeDocument).where(
                    EmployeeDocument.employee_id == trip.employee_id,
                    EmployeeDocument.doc_type == "PASSPORT",
                )
            )
        ).scalar_one_or_none()
        required_min = trip.return_date + timedelta(days=182)
        effective_expiry = (
            date(2027, 5, 10)
            if sim_short
            else (passport.expiry_date if passport else date(2029, 12, 12))
        )
        blank_pages = passport.blank_pages if passport else 4
        passed = effective_expiry >= required_min and blank_pages >= 2
        if passed:
            trip.status = "PASSPORT_VERIFIED"
            trip.current_stage = max(trip.current_stage, 5)
        else:
            trip.status = "PASSPORT_BLOCKED"
            trip.current_stage = 4
        await db.commit()
        broadcaster.publish("trip_updated", {"trip_id": tid, "stage": trip.current_stage, "status": trip.status})
        return {
            "passed": passed,
            "effective_expiry": effective_expiry.isoformat(),
            "required_min": required_min.isoformat(),
            "blank_pages": blank_pages,
            "new_status": trip.status,
        }

    if name == "get_transit_safe_flights":
        tid = int(args.get("trip_id", trip_id))
        trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == tid))).scalar_one_or_none()
        origin = trip.origin_iata if trip else "BLR"
        dest = trip.destination_iata if trip else "LHR"
        flight_cap = 85000.0
        hotel_cap = 18000.0
        dept_code = "ENG"
        if trip:
            emp = (await db.execute(select(Employee).where(Employee.id == trip.employee_id))).scalar_one_or_none()
            if emp:
                dept = (await db.execute(select(Department).where(Department.id == emp.department_id))).scalar_one_or_none()
                if dept:
                    flight_cap = float(dept.flight_cap_inr)
                    hotel_cap = float(dept.hotel_cap_per_night)
                    dept_code = dept.code
        direct_price = 68500 if dest == "LHR" else 74200
        transit_price = 62000 if dest == "LHR" else 66500
        hotel_rate = min(16000, int(hotel_cap - 2000))
        return {
            "route": f"{origin} -> {dest}",
            "department": dept_code,
            "flight_cap_inr": int(flight_cap),
            "hotel_cap_per_night_inr": int(hotel_cap),
            "flights": [
                {
                    "ref": "BA118" if dest == "LHR" else "AI101",
                    "route": f"{origin} -> {dest} (Direct)",
                    "price_inr": direct_price,
                    "under_cap": direct_price <= flight_cap,
                    "transit_visa_safe": True,
                },
                {
                    "ref": "LH755",
                    "route": f"{origin} -> FRA -> {dest}",
                    "price_inr": transit_price,
                    "under_cap": transit_price <= flight_cap,
                    "transit_visa_safe": False,
                    "warning": "BLOCKED: Schengen Airport Transit Visa (ATV) required.",
                },
            ],
            "hotel": f"Hilton {dest} Business District (₹{hotel_rate:,}/night, within ₹{int(hotel_cap):,} {dept_code} cap)",
        }

    if name == "inspect_visa_docs":
        tid = int(args.get("trip_id", trip_id))
        sim_blurry = bool(args.get("simulate_blurry", False))
        docs = (await db.execute(select(TripDocument).where(TripDocument.trip_id == tid))).scalars().all()
        if not docs:
            scan = await inspect_visa_document(
                doc_type="BANK_STATEMENT",
                filename="bank_statement_auto_precheck.pdf",
                simulate_blurry=sim_blurry,
            )
            doc = TripDocument(
                trip_id=tid,
                doc_type="BANK_STATEMENT",
                file_path="uploads/bank_statement_auto_precheck.pdf",
                ai_check_status=str(scan.get("status", "PASSED")),
                ai_clarity_score=int(scan.get("clarity_score", 95)),
                ai_feedback_json=json.dumps(scan),
                ai_disclaimer_shown=True,
            )
            db.add(doc)
            await db.commit()
            return {
                "scanned_count": 1,
                "status": doc.ai_check_status,
                "clarity_score": doc.ai_clarity_score,
                "hr_signoff_required": True,
                "ai_disclaimer": scan.get("ai_disclaimer"),
            }
        latest = docs[-1]
        return {
            "scanned_count": len(docs),
            "latest_doc_type": latest.doc_type,
            "status": latest.ai_check_status,
            "clarity_score": latest.ai_clarity_score,
            "hr_reviewed": latest.hr_approved_at is not None,
            "hr_signoff_required": latest.hr_approved_at is None,
        }

    if name == "send_sla_escalation":
        tid = int(args.get("trip_id", trip_id))
        sla_mode = str(args.get("mode", "T7H_NUDGE")).upper()
        trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == tid))).scalar_one_or_none()
        approval = (
            await db.execute(select(Approval).where(Approval.trip_id == tid).order_by(desc(Approval.id)))
        ).scalars().first()
        if not trip or not approval:
            return {"error": "Trip or approval not found"}
        approval.nudge_count += 1
        approval.last_nudged_at = _utcnow()
        title = (
            f"T+24h SLA Escalation · {trip.trip_code}"
            if sla_mode == "T24H_ESCALATE"
            else f"T+7h Friendly Nudge · {trip.trip_code}"
        )
        msg = (
            "Primary approver timed out (24h). Escalated to backup approver Priya Nair (Project Head)."
            if sla_mode == "T24H_ESCALATE"
            else "24h GDS fare-hold is ticking down! Tap Approve to lock BA118 at ₹68,500."
        )
        db.add(
            NotificationLog(
                trip_id=tid,
                channel="TELEGRAM_SIM",
                event_key=sla_mode,
                title=title,
                message_text=msg,
                action_payload_json=json.dumps({"trip_id": tid, "actions": ["APPROVE", "REJECT"]}),
            )
        )
        await db.commit()
        broadcaster.publish("trip_updated", {"trip_id": tid})
        return {"mode": sla_mode, "nudge_count": approval.nudge_count, "title": title}

    if name == "draft_exception_memo":
        tid = int(args.get("trip_id", trip_id))
        reason = str(args.get("reason", "Policy exception or compliance variance review."))
        b = await build_trip_bundle(tid, db)
        memo = (
            f"Exception Memo · {b['trip']['trip_code']} ({b['trip']['origin_iata']} → {b['trip']['destination_iata']}): "
            f"{reason} Recommended action: escalate to Department VP with direct fare comparison and validity timeline."
        )
        return {"trip_code": b["trip"]["trip_code"], "memo": memo, "requires_vp_approval": True}

    if name == "confirm_booking_and_bleisure":
        tid = int(args.get("trip_id", trip_id))
        n = max(0, min(5, int(args.get("bleisure_days", 0))))
        trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == tid))).scalar_one_or_none()
        if not trip:
            return {"error": f"Trip {tid} not found"}
        trip.bleisure_days = n
        trip.status = "BOOKED"
        trip.current_stage = max(trip.current_stage, 7)
        existing = (await db.execute(select(Booking).where(Booking.trip_id == tid))).scalars().all()
        for b in existing:
            if b.booking_type == "FLIGHT":
                b.status = "CONFIRMED"
                b.is_fare_hold = False
        hotel = next((b for b in existing if b.booking_type == "HOTEL"), None)
        if not hotel:
            db.add(
                Booking(
                    trip_id=tid,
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
        await db.commit()
        broadcaster.publish("trip_updated", {"trip_id": tid, "stage": trip.current_stage, "status": trip.status})
        return {"flight": "BA118", "bleisure_days": n, "personal_split_inr": n * 14800, "status": "BOOKED"}

    if name == "issue_forex_85_15":
        tid = int(args.get("trip_id", trip_id))
        trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == tid))).scalar_one_or_none()
        if not trip:
            return {"error": f"Trip {tid} not found"}
        forex = (
            await db.execute(select(ForexAllowance).where(ForexAllowance.trip_id == tid).order_by(desc(ForexAllowance.id)))
        ).scalars().first()
        now = _utcnow()
        if not forex:
            forex = ForexAllowance(
                trip_id=tid,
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
        trip.status = "FOREX_ACTIVE"
        trip.current_stage = max(trip.current_stage, 7)
        await db.commit()
        broadcaster.publish("trip_updated", {"trip_id": tid, "stage": trip.current_stage, "status": trip.status})
        return {"currency": "GBP", "card_load": 425.0, "cash_pickup": 75.0, "card_status": "ACTIVE"}

    if name == "reconcile_expense_receipts":
        tid = int(args.get("trip_id", trip_id))
        receipts = (await db.execute(select(ExpenseReceipt).where(ExpenseReceipt.trip_id == tid))).scalars().all()
        if not receipts:
            return {"receipts_checked": 0, "matched": 0, "flagged_mccs": [], "note": "No swipes recorded yet."}
        matched = 0
        flagged: list[str] = []
        for r in receipts:
            if r.mcc_code in BLOCKED_MCCS:
                flagged.append(f"{r.merchant_name} (MCC {r.mcc_code})")
            else:
                ocr = await ocr_expense_receipt(merchant=r.merchant_name, amount=r.amount, currency=r.currency)
                r.ocr_matched = True
                r.ocr_extracted_json = json.dumps(ocr)
                matched += 1
        await db.commit()
        broadcaster.publish("trip_updated", {"trip_id": tid})
        return {"receipts_checked": len(receipts), "matched": matched, "flagged_mccs": flagged}

    if name == "sweep_unused_forex":
        tid = int(args.get("trip_id", trip_id))
        trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == tid))).scalar_one_or_none()
        forex = (
            await db.execute(select(ForexAllowance).where(ForexAllowance.trip_id == tid).order_by(desc(ForexAllowance.id)))
        ).scalars().first()
        if not trip or not forex:
            return {"swept": False, "reason": "No active Forex allowance found to sweep."}
        unused = max(0.0, round(float(forex.card_load_amount) - float(forex.spent_amount), 2))
        forex.unused_swept_amount = unused
        forex.card_status = "SWEPT"
        trip.status = "COMPLETED_SWEPT"
        trip.current_stage = 8
        db.add(
            NotificationLog(
                trip_id=tid,
                channel="TELEGRAM_SIM",
                event_key="FOREX_SWEPT",
                title=f"T+24h Auto-Sweep Complete · £{unused:.2f}",
                message_text=f"Unused balance £{unused:.2f} swept back to corporate treasury. Card •••• {forex.card_last4} locked.",
                action_payload_json="{}",
            )
        )
        await db.commit()
        broadcaster.publish("trip_updated", {"trip_id": tid, "stage": trip.current_stage, "status": trip.status})
        return {"swept": True, "unused_swept_amount": unused, "card_status": "SWEPT"}

    if name == "execute_disruption_rescue":
        tid = int(args.get("trip_id", trip_id))
        trip = (await db.execute(select(TravelRequest).where(TravelRequest.id == tid))).scalar_one_or_none()
        if not trip:
            return {"error": f"Trip {tid} not found"}
        event = (
            await db.execute(select(DisruptionEvent).where(DisruptionEvent.trip_id == tid).order_by(desc(DisruptionEvent.id)))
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
                    trip_id=tid,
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
                trip_id=tid,
                channel="TELEGRAM_SIM",
                event_key="DISRUPTION_RESCUE",
                title="Midnight Rescue Ready · BA-119 Cancelled",
                message_text="BA-119 (11:30 PM) cancelled. Auto-held BA-117 (07:15 AM), extended hotel +1 night & Forex window +24h.",
                action_payload_json=json.dumps({"trip_id": tid, "actions": ["CONFIRM_RESCUE"]}),
            )
        )
        await db.commit()
        broadcaster.publish("trip_updated", {"trip_id": tid, "stage": trip.current_stage, "status": trip.status})
        return {
            "cancelled": "BA-119 (11:30 PM)",
            "rebooked_hold": "BA-117 (07:15 AM)",
            "hotel_extended": True,
            "forex_extended": True,
            "employee_confirm_status": "PENDING",
        }

    if name == "request_human_approval_gate":
        tid = int(args.get("trip_id", trip_id))
        gate_type = str(args.get("gate_type", "MANAGEMENT_APPROVAL"))
        reason = str(args.get("reason", "Human review required before continuing."))
        db.add(
            NotificationLog(
                trip_id=tid,
                channel="TELEGRAM_SIM",
                event_key=f"HITL_{gate_type}",
                title=f"Agent Paused · {gate_type.replace('_', ' ')}",
                message_text=reason,
                action_payload_json=json.dumps({"trip_id": tid, "actions": ["APPROVE", "REJECT"]}),
            )
        )
        await db.commit()
        broadcaster.publish("trip_updated", {"trip_id": tid})
        return {"paused": True, "gate_type": gate_type, "reason": reason}

    return {"error": f"Unknown tool: {name}"}


def _build_gemini_tools():
    from google.genai import types

    decls = [
        types.FunctionDeclaration(
            name="get_trip_status",
            description="Fetch current status, route, dates, approval decision, passport expiry, disruption and forex status for a trip.",
            parameters={"type": "OBJECT", "properties": {"trip_id": {"type": "INTEGER"}}},
        ),
        types.FunctionDeclaration(
            name="search_policy_rag",
            description="Run vector similarity search over Info Services corporate travel policy documents.",
            parameters={
                "type": "OBJECT",
                "properties": {"question": {"type": "STRING"}},
                "required": ["question"],
            },
        ),
        types.FunctionDeclaration(
            name="check_passport_buffer",
            description="Verify the 6-month passport validity buffer (Return Date + 182 days) and blank pages.",
            parameters={
                "type": "OBJECT",
                "properties": {
                    "trip_id": {"type": "INTEGER"},
                    "simulate_short_expiry": {"type": "BOOLEAN"},
                },
            },
        ),
        types.FunctionDeclaration(
            name="get_transit_safe_flights",
            description="List route-aware flights and hotels against the traveler's department cap, blocking Schengen ATV hubs.",
            parameters={"type": "OBJECT", "properties": {"trip_id": {"type": "INTEGER"}}},
        ),
        types.FunctionDeclaration(
            name="inspect_visa_docs",
            description="Run Vision AI document clarity check and report whether human HR Officer NOC sign-off is required.",
            parameters={
                "type": "OBJECT",
                "properties": {
                    "trip_id": {"type": "INTEGER"},
                    "simulate_blurry": {"type": "BOOLEAN"},
                },
            },
        ),
        types.FunctionDeclaration(
            name="send_sla_escalation",
            description="Send a T+7h reminder nudge or T+24h backup approver escalation to Telegram.",
            parameters={
                "type": "OBJECT",
                "properties": {
                    "trip_id": {"type": "INTEGER"},
                    "mode": {"type": "STRING", "description": "T7H_NUDGE or T24H_ESCALATE"},
                },
            },
        ),
        types.FunctionDeclaration(
            name="draft_exception_memo",
            description="Draft a policy exception justification memo when a trip exceeds caps or fails a rule.",
            parameters={
                "type": "OBJECT",
                "properties": {
                    "trip_id": {"type": "INTEGER"},
                    "reason": {"type": "STRING"},
                },
                "required": ["reason"],
            },
        ),
        types.FunctionDeclaration(
            name="confirm_booking_and_bleisure",
            description="Confirm direct transit-safe flight and hotel booking, splitting optional personal weekend bleisure nights.",
            parameters={
                "type": "OBJECT",
                "properties": {
                    "trip_id": {"type": "INTEGER"},
                    "bleisure_days": {"type": "INTEGER"},
                },
            },
        ),
        types.FunctionDeclaration(
            name="issue_forex_85_15",
            description="Issue the £500 GBP Forex allowance (85% card / 15% emergency cash).",
            parameters={"type": "OBJECT", "properties": {"trip_id": {"type": "INTEGER"}}},
        ),
        types.FunctionDeclaration(
            name="reconcile_expense_receipts",
            description="Reconcile Forex card swipes via OCR and flag any blocked MCC codes.",
            parameters={"type": "OBJECT", "properties": {"trip_id": {"type": "INTEGER"}}},
        ),
        types.FunctionDeclaration(
            name="sweep_unused_forex",
            description="Execute T+24h auto-sweep of unused Forex card balance back to corporate treasury.",
            parameters={"type": "OBJECT", "properties": {"trip_id": {"type": "INTEGER"}}},
        ),
        types.FunctionDeclaration(
            name="execute_disruption_rescue",
            description="Handle midnight flight cancellation: hold BA-117 (07:15 AM), extend hotel + Forex window, notify employee.",
            parameters={"type": "OBJECT", "properties": {"trip_id": {"type": "INTEGER"}}},
        ),
        types.FunctionDeclaration(
            name="request_human_approval_gate",
            description="Pause autonomous execution and notify a human Management approver or HR Officer for mandatory sign-off.",
            parameters={
                "type": "OBJECT",
                "properties": {
                    "trip_id": {"type": "INTEGER"},
                    "gate_type": {"type": "STRING", "description": "MANAGEMENT_APPROVAL or HR_NOC_SIGNOFF"},
                    "reason": {"type": "STRING"},
                },
                "required": ["gate_type", "reason"],
            },
        ),
    ]
    return [types.Tool(function_declarations=decls)]


async def _record_and_emit_step(
    run: AgentRun,
    step_index: int,
    tool_name: str,
    fargs: dict[str, Any],
    provider: str,
    db: AsyncSession,
) -> tuple[dict[str, Any], int, str]:
    broadcaster.emit_agent_event(
        "agent_step_started",
        run.id,
        run.trip_id,
        {"step_index": step_index, "tool": tool_name, "args": fargs, "provider": provider},
    )
    t_tool = time.perf_counter()
    tool_out = await _exec_tool(tool_name, fargs, run.trip_id, db, mode=run.mode)
    tool_ms = max(12, int((time.perf_counter() - t_tool) * 1000))

    status = "OK"
    if tool_name == "request_human_approval_gate":
        status = "PAUSED_HITL"
    elif tool_out.get("blocked_by_mode") or tool_out.get("passed") is False:
        status = "BLOCKED"
    elif "error" in tool_out:
        status = "ERROR"

    step_row = AgentRunStep(
        run_id=run.id,
        step_index=step_index,
        tool_name=tool_name,
        args_json=json.dumps(fargs),
        result_json=json.dumps(tool_out),
        status=status,
        latency_ms=tool_ms,
    )
    db.add(step_row)
    run.updated_at = _utcnow()
    await db.commit()

    broadcaster.emit_agent_event(
        "agent_step_completed",
        run.id,
        run.trip_id,
        {
            "step_index": step_index,
            "tool": tool_name,
            "args": fargs,
            "result": tool_out,
            "status": status,
            "latency_ms": tool_ms,
            "provider": provider,
        },
    )
    broadcaster.emit_xray(
        tool_name=f"agent:{tool_name}",
        provider=provider,
        latency_ms=tool_ms,
        status=status,
        summary=f"Agent executed {tool_name}({json.dumps(fargs)[:60]})",
        output_json={"args": fargs, "result": tool_out},
    )
    return tool_out, tool_ms, status


def _deterministic_plan(goal: str, trip_id: int, mode: str) -> list[tuple[str, dict[str, Any]]]:
    g = goal.lower()
    if "rescue" in g or "cancel" in g or "disrupt" in g:
        return [
            ("get_trip_status", {"trip_id": trip_id}),
            ("execute_disruption_rescue", {"trip_id": trip_id}),
        ]
    if "sweep" in g or "closeout" in g or "reconcil" in g:
        return [
            ("get_trip_status", {"trip_id": trip_id}),
            ("reconcile_expense_receipts", {"trip_id": trip_id}),
            ("sweep_unused_forex", {"trip_id": trip_id}),
        ]
    if "exception" in g or "memo" in g or "cap" in g:
        return [
            ("get_trip_status", {"trip_id": trip_id}),
            ("search_policy_rag", {"question": goal}),
            ("get_transit_safe_flights", {"trip_id": trip_id}),
            ("draft_exception_memo", {"trip_id": trip_id, "reason": goal}),
        ]
    if mode == "ASSIST":
        return [
            ("get_trip_status", {"trip_id": trip_id}),
            ("search_policy_rag", {"question": goal}),
            ("get_transit_safe_flights", {"trip_id": trip_id}),
        ]
    plan: list[tuple[str, dict[str, Any]]] = [
        ("get_trip_status", {"trip_id": trip_id}),
        ("search_policy_rag", {"question": goal}),
        ("check_passport_buffer", {"trip_id": trip_id, "simulate_short_expiry": False}),
        ("get_transit_safe_flights", {"trip_id": trip_id}),
    ]
    if mode == "COPILOT":
        plan.append(
            (
                "request_human_approval_gate",
                {
                    "trip_id": trip_id,
                    "gate_type": "MANAGEMENT_APPROVAL",
                    "reason": "Automated compliance & route checks passed. Awaiting Management sign-off prior to booking and Forex issuance.",
                },
            )
        )
    else:
        plan.append(("confirm_booking_and_bleisure", {"trip_id": trip_id, "bleisure_days": 0}))
        plan.append(("issue_forex_85_15", {"trip_id": trip_id}))
    return plan


async def run_autonomous_agent(
    goal: str,
    trip_id: int,
    db: AsyncSession,
    max_steps: int = 7,
    mode: str = "COPILOT",
) -> dict[str, Any]:
    settings = get_settings()
    norm_mode = _normalize_mode(mode)
    start_total = time.perf_counter()

    run = AgentRun(
        trip_id=trip_id,
        goal=goal,
        mode=norm_mode,
        status="RUNNING",
        provider="local_fallback",
    )
    db.add(run)
    await db.commit()
    await db.refresh(run)

    broadcaster.emit_agent_event(
        "agent_run_started",
        run.id,
        trip_id,
        {"goal": goal, "mode": norm_mode, "status": "RUNNING"},
    )

    step_index = 1
    paused_at_gate: dict[str, Any] | None = None
    final_summary = ""
    provider = "local_fallback"

    if settings.GEMINI_API_KEY:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            model_name = settings.GEMINI_MODEL or "gemini-3.8-flash"
            provider = f"gemini_agent:{model_name}"
            tools = _build_gemini_tools()

            mode_rule = (
                "You are in ASSIST (read-only) mode: ONLY call read-only tools."
                if norm_mode == "ASSIST"
                else (
                    "You are in AUTOPILOT mode: complete all safe actions end-to-end (still honor passport hard-blocks)."
                    if norm_mode == "AUTOPILOT"
                    else "You are in COPILOT mode: run checks first, and ALWAYS call `request_human_approval_gate` before final booking/ticketing/Forex issuance."
                )
            )
            system_instruction = (
                "You are Travel-AgentX, an autonomous corporate travel & compliance orchestrator for Info Services. "
                f"Active trip_id is {trip_id}. {mode_rule} "
                "When writing your final summary, use short clear plain bullets (no giant markdown headers)."
            )

            contents: list[Any] = [
                types.Content(
                    role="user",
                    parts=[types.Part.from_text(text=f"Goal for trip_id={trip_id}: {goal}")],
                )
            ]

            for _ in range(max_steps):
                def _call_model():
                    return client.models.generate_content(
                        model=model_name,
                        contents=contents,
                        config=types.GenerateContentConfig(
                            system_instruction=system_instruction,
                            tools=tools,
                            temperature=0.2,
                        ),
                    )

                resp = await asyncio.to_thread(_call_model)
                cand = resp.candidates[0] if resp.candidates else None
                parts = cand.content.parts if (cand and cand.content and cand.content.parts) else []
                fn_calls = [p.function_call for p in parts if getattr(p, "function_call", None)]

                if not fn_calls:
                    final_summary = (resp.text or "").strip() or "Agent completed all requested steps."
                    break

                contents.append(cand.content)
                tool_response_parts = []
                stop_for_hitl = False

                for fc in fn_calls:
                    fname = fc.name
                    fargs = dict(fc.args or {})
                    tool_out, _, status = await _record_and_emit_step(
                        run, step_index, fname, fargs, provider, db
                    )
                    step_index += 1
                    if status == "PAUSED_HITL":
                        paused_at_gate = tool_out
                        stop_for_hitl = True
                    tool_response_parts.append(
                        types.Part.from_function_response(name=fname, response={"result": tool_out})
                    )

                contents.append(types.Content(role="user", parts=tool_response_parts))

                if stop_for_hitl:
                    try:
                        wrap = await asyncio.to_thread(
                            lambda: client.models.generate_content(
                                model=model_name,
                                contents=contents,
                                config=types.GenerateContentConfig(
                                    system_instruction=system_instruction,
                                    temperature=0.2,
                                ),
                            )
                        )
                        final_summary = (wrap.text or "").strip()
                    except Exception:
                        final_summary = (
                            f"Paused at {paused_at_gate.get('gate_type')}: {paused_at_gate.get('reason')}"
                        )
                    break

            if not final_summary:
                final_summary = f"Completed {step_index - 1} autonomous tool steps via {model_name}."
        except Exception as exc:
            provider = "local_fallback"
            if step_index == 1:
                final_summary = f"Fallback triggered ({type(exc).__name__}): executed deterministic agent plan."

    if step_index == 1:
        for fname, fargs in _deterministic_plan(goal, trip_id, norm_mode):
            out, _, status = await _record_and_emit_step(
                run, step_index, fname, fargs, provider, db
            )
            step_index += 1
            if status == "PAUSED_HITL":
                paused_at_gate = out
                break
        if not final_summary:
            final_summary = (
                f"Executed {step_index - 1} steps in {norm_mode} mode"
                + (
                    f" and paused at {paused_at_gate.get('gate_type')} awaiting human sign-off."
                    if paused_at_gate
                    else "."
                )
            )

    total_ms = max(20, int((time.perf_counter() - start_total) * 1000))
    run.provider = provider
    run.total_latency_ms = total_ms
    run.final_summary = final_summary
    if paused_at_gate:
        run.status = "PAUSED_HITL"
        run.paused_gate_type = str(paused_at_gate.get("gate_type", "MANAGEMENT_APPROVAL"))
        run.paused_reason = str(paused_at_gate.get("reason", ""))
        run.conversation_json = json.dumps(
            {"next_actions": ["confirm_booking_and_bleisure", "issue_forex_85_15"]}
        )
    else:
        run.status = "COMPLETED"
        run.paused_gate_type = None
        run.paused_reason = None
    run.updated_at = _utcnow()
    await db.commit()

    event_name = "agent_paused" if paused_at_gate else "agent_completed"
    broadcaster.emit_agent_event(
        event_name,
        run.id,
        trip_id,
        {
            "status": run.status,
            "provider": provider,
            "total_latency_ms": total_ms,
            "paused_at_gate": paused_at_gate,
            "summary": final_summary,
        },
    )
    broadcaster.emit_xray(
        tool_name="agent_orchestrator",
        provider=provider,
        latency_ms=total_ms,
        status=run.status,
        summary=f"Run #{run.id} ({norm_mode}) finished in {step_index - 1} tool calls ({total_ms}ms)",
        output_json={"run_id": run.id, "goal": goal, "mode": norm_mode, "paused_at_gate": paused_at_gate},
    )
    return await serialize_agent_run(run, db, include_bundle=True)


async def resume_agent_run(
    run_id: int,
    decision: str,
    note: str,
    db: AsyncSession,
) -> dict[str, Any]:
    run = (await db.execute(select(AgentRun).where(AgentRun.id == run_id))).scalar_one_or_none()
    if not run:
        raise ValueError(f"AgentRun {run_id} not found")
    if run.status != "PAUSED_HITL":
        return await serialize_agent_run(run, db, include_bundle=True)

    dec = (decision or "APPROVED").upper()
    existing_steps = (
        await db.execute(select(AgentRunStep).where(AgentRunStep.run_id == run.id))
    ).scalars().all()
    step_index = len(existing_steps) + 1
    t0 = time.perf_counter()

    if dec != "APPROVED":
        run.status = "COMPLETED"
        run.paused_gate_type = None
        run.paused_reason = None
        run.final_summary = (
            f"{run.final_summary}\n\n• **Human Gate Rejected**: Execution halted per reviewer decision."
            + (f" Note: {note}" if note else "")
        ).strip()
        run.updated_at = _utcnow()
        await db.commit()
        broadcaster.emit_agent_event(
            "agent_completed",
            run.id,
            run.trip_id,
            {"status": run.status, "summary": run.final_summary, "decision": "REJECTED"},
        )
        return await serialize_agent_run(run, db, include_bundle=True)

    # Approved: continue downstream workflow actions automatically!
    run.status = "RUNNING"
    await db.commit()
    broadcaster.emit_agent_event(
        "agent_run_started",
        run.id,
        run.trip_id,
        {"goal": run.goal, "mode": run.mode, "status": "RUNNING", "resumed": True},
    )

    continuation: list[tuple[str, dict[str, Any]]] = [
        ("confirm_booking_and_bleisure", {"trip_id": run.trip_id, "bleisure_days": 0}),
        ("issue_forex_85_15", {"trip_id": run.trip_id}),
    ]
    for fname, fargs in continuation:
        await _record_and_emit_step(run, step_index, fname, fargs, run.provider, db)
        step_index += 1

    extra_ms = max(20, int((time.perf_counter() - t0) * 1000))
    run.total_latency_ms += extra_ms
    run.status = "COMPLETED"
    run.paused_gate_type = None
    run.paused_reason = None
    run.final_summary = (
        f"{run.final_summary}\n\n"
        f"**Resumed After Human Approval ({dec})**:\n"
        "- Confirmed direct transit-safe flight `BA118` and hotel booking.\n"
        "- Issued £500 GBP Forex allowance (85% card £425 / 15% cash £75, card active)."
    ).strip()
    run.updated_at = _utcnow()
    await db.commit()

    broadcaster.emit_agent_event(
        "agent_completed",
        run.id,
        run.trip_id,
        {
            "status": run.status,
            "provider": run.provider,
            "total_latency_ms": run.total_latency_ms,
            "summary": run.final_summary,
            "resumed": True,
        },
    )
    broadcaster.emit_xray(
        tool_name="agent_resumed_after_hitl",
        provider=run.provider,
        latency_ms=extra_ms,
        status="COMPLETED",
        summary=f"Run #{run.id} resumed after {dec} and completed booking + Forex issuance",
        output_json={"run_id": run.id, "decision": dec, "note": note},
    )
    return await serialize_agent_run(run, db, include_bundle=True)
