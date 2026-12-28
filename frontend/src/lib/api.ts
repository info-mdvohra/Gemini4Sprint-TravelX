export const API_BASE =
  typeof window !== "undefined" && window.location.port === "3000"
    ? "http://localhost:8000/api/v1"
    : "/api/v1";

export interface DemoUser {
  id: number;
  full_name: string;
  email: string;
  role: string;
  grade: string;
  department_id?: number;
  department_code: string;
  avatar_initials: string;
}

export type AgentMode = "ASSIST" | "COPILOT" | "AUTOPILOT";

export interface AgentRunStep {
  id?: number;
  run_id?: number;
  step_index?: number;
  tool: string;
  args: Record<string, unknown>;
  result?: Record<string, unknown>;
  status?: "RUNNING" | "OK" | "PAUSED_HITL" | "BLOCKED" | "ERROR" | string;
  latency_ms: number;
  created_at?: string | null;
}

export interface AgentRun {
  id: number;
  trip_id: number;
  goal: string;
  mode: AgentMode;
  status: "RUNNING" | "PAUSED_HITL" | "COMPLETED" | "FAILED" | string;
  provider: string;
  total_latency_ms: number;
  steps: AgentRunStep[];
  paused_at_gate: { paused?: boolean; gate_type?: string; reason?: string } | null;
  summary: string;
  created_at?: string | null;
  updated_at?: string | null;
  bundle?: TripBundle;
}

export interface XRayEntry {
  id: string;
  tool: string;
  provider: string;
  latency_ms: number;
  status: string;
  summary: string;
  output_json: Record<string, unknown>;
  timestamp?: string;
}

export interface TripSummary {
  id: number;
  trip_code: string;
  origin_iata: string;
  destination_iata: string;
  departure_date: string | null;
  return_date: string | null;
  purpose: string;
  current_stage: number;
  status: string;
  policy_fit_score: number;
  bleisure_days: number;
}

export interface TripBundle {
  trip: {
    id: number;
    trip_code: string;
    employee_id: number;
    initiated_by_id: number;
    origin_iata: string;
    destination_iata: string;
    departure_date: string | null;
    return_date: string | null;
    purpose: string;
    current_stage: number;
    status: string;
    policy_fit_score: number;
    fare_hold_expires_at: string | null;
    bleisure_days: number;
  };
  employee: {
    id: number;
    full_name: string;
    email: string;
    role: string;
    grade: string;
    department_code: string;
    department_name: string;
    flight_cap_inr: number;
    hotel_cap_per_night: number;
    avatar_initials: string;
  } | null;
  passport: {
    id: number;
    doc_type: string;
    passport_number_masked: string;
    nationality: string;
    expiry_date: string | null;
    blank_pages: number;
    is_verified: boolean;
  } | null;
  approval: {
    id: number;
    approver_id: number;
    backup_approver_id: number | null;
    stage: number;
    decision: string;
    nudge_count: number;
    last_nudged_at: string | null;
    escalate_at: string | null;
    decided_at: string | null;
  } | null;
  documents: Array<{
    id: number;
    doc_type: string;
    file_path: string;
    ai_check_status: string;
    ai_clarity_score: number;
    ai_feedback: Record<string, unknown>;
    ai_disclaimer_shown: boolean;
    hr_reviewed_by: number | null;
    hr_approved_at: string | null;
  }>;
  bookings: Array<{
    id: number;
    booking_type: string;
    provider_ref: string;
    title: string;
    is_fare_hold: boolean;
    fare_hold_expires_at: string | null;
    transit_visa_safe: boolean;
    transit_warning: string | null;
    is_bleisure_personal: boolean;
    corporate_amount_inr: number;
    personal_amount_inr: number;
    status: string;
  }>;
  forex: {
    id: number;
    currency: string;
    daily_per_diem: number;
    transit_buffer: number;
    total_amount: number;
    card_load_amount: number;
    cash_pickup_amount: number;
    card_last4: string;
    card_status: string;
    card_active_from: string | null;
    card_active_until: string | null;
    blocked_mccs: string[];
    spent_amount: number;
    unused_swept_amount: number;
  } | null;
  receipts: Array<{
    id: number;
    amount: number;
    currency: string;
    merchant_name: string;
    mcc_code: string;
    ocr_matched: boolean;
    ocr_extracted: Record<string, unknown>;
    created_at: string | null;
  }>;
  disruption: {
    id: number;
    original_flight_ref: string;
    rebooked_flight_ref: string;
    hotel_extended: boolean;
    forex_extended: boolean;
    employee_confirm_status: string;
    triggered_at: string | null;
  } | null;
  notifications: Array<{
    id: number;
    channel: string;
    event_key: string;
    title: string;
    message_text: string;
    action_payload: { trip_id?: number; actions?: string[] };
    is_read: boolean;
    created_at: string | null;
  }>;
  passport_check?: {
    passed: boolean;
    effective_expiry: string;
    required_min: string;
    message: string;
  };
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token =
    typeof window !== "undefined" ? window.localStorage.getItem("tx_token") : null;
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export const api = {
  getPersonas: () =>
    req<{ demo_mode: boolean; demo_password: string | null; personas: DemoUser[] }>(
      "/auth/personas"
    ),
  switchPersona: (role: string) =>
    req<{ access_token: string; user: DemoUser }>(`/auth/persona/${role}`, {
      method: "POST",
    }),
  login: (email: string, password: string) =>
    req<{ access_token: string; user: DemoUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  listTrips: () => req<TripSummary[]>("/trips"),
  getTrip: (tripId: number) => req<TripBundle>(`/trips/${tripId}`),
  createTrip: (payload: {
    nlp_prompt?: string;
    origin_iata?: string;
    destination_iata?: string;
    departure_date?: string;
    return_date?: string;
    purpose?: string;
    employee_email?: string;
  }) =>
    req<TripBundle>("/trips", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  jumpStage: (tripId: number, stageNum: number) =>
    req<TripBundle>(`/trips/${tripId}/stage/${stageNum}`, { method: "POST" }),
  decideApproval: (tripId: number, decision: "APPROVED" | "REJECTED") =>
    req<TripBundle>(`/approvals/${tripId}/decide`, {
      method: "POST",
      body: JSON.stringify({ decision }),
    }),
  simulateSla: (tripId: number, mode: "T7H_NUDGE" | "T24H_ESCALATE") =>
    req<TripBundle>(`/approvals/${tripId}/simulate-sla`, {
      method: "POST",
      body: JSON.stringify({ mode }),
    }),
  checkPassport: (tripId: number, simulate_short_expiry: boolean) =>
    req<TripBundle>(`/visa/${tripId}/check-passport`, {
      method: "POST",
      body: JSON.stringify({ simulate_short_expiry }),
    }),
  uploadDoc: (tripId: number, formData: FormData) =>
    req<TripBundle>(`/visa/${tripId}/upload-doc`, {
      method: "POST",
      body: formData,
    }),
  hrSignoff: (tripId: number) =>
    req<TripBundle>(`/visa/${tripId}/hr-signoff`, { method: "POST" }),
  getBookingOptions: (tripId: number) =>
    req<{
      trip_id: number;
      flights: Array<{
        ref: string;
        airline: string;
        route: string;
        duration: string;
        price_inr: number;
        transit_visa_safe: boolean;
        warning: string | null;
      }>;
      hotel: {
        name: string;
        rate_per_night_inr: number;
        corp_nights: number;
        corp_total_inr: number;
      };
    }>(`/bookings/${tripId}/options`),
  confirmBooking: (tripId: number, bleisure_days: number) =>
    req<TripBundle>(`/bookings/${tripId}/confirm`, {
      method: "POST",
      body: JSON.stringify({ bleisure_days }),
    }),
  issueForex: (tripId: number) =>
    req<TripBundle>(`/forex/${tripId}/issue`, { method: "POST" }),
  simulateSwipe: (tripId: number) =>
    req<TripBundle>(`/forex/${tripId}/simulate-swipe`, { method: "POST" }),
  uploadReceipt: (tripId: number, merchant_name: string, amount: number) =>
    req<TripBundle>(`/forex/${tripId}/upload-receipt`, {
      method: "POST",
      body: JSON.stringify({ merchant_name, amount }),
    }),
  sweepForex: (tripId: number) =>
    req<TripBundle>(`/forex/${tripId}/sweep`, { method: "POST" }),
  triggerDisruption: (tripId: number) =>
    req<TripBundle>(`/disruptions/${tripId}/trigger`, { method: "POST" }),
  confirmDisruption: (tripId: number) =>
    req<TripBundle>(`/disruptions/${tripId}/confirm`, { method: "POST" }),
  policyChat: (question: string) =>
    req<{
      question: string;
      answer: string;
      citations?: string[];
      provider?: string;
      embed_provider?: string;
      vector_matches?: Array<{ id: number; title: string; chunk_text: string; score: number }>;
      latency_ms?: number;
      matched_count: number;
    }>("/ai/policy-chat", {
      method: "POST",
      body: JSON.stringify({ question }),
    }),
  reindexPolicies: () =>
    req<{ total_policies: number; newly_indexed: number; embed_provider: string }>(
      "/ai/reindex-policies",
      { method: "POST" }
    ),
  runAgent: (goal: string, trip_id: number, mode: AgentMode = "COPILOT") =>
    req<AgentRun>("/agent/run", {
      method: "POST",
      body: JSON.stringify({ goal, trip_id, mode, max_steps: 7 }),
    }),
  listAgentRuns: (tripId: number) =>
    req<{ runs: AgentRun[] }>(`/agent/runs/${tripId}`),
  resumeAgentRun: (runId: number, decision: "APPROVED" | "REJECTED", note = "") =>
    req<AgentRun>(`/agent/runs/${runId}/resume`, {
      method: "POST",
      body: JSON.stringify({ decision, note }),
    }),
  getAdminOverview: () =>
    req<{
      departments: Array<{
        id: number;
        code: string;
        name: string;
        annual_budget_inr: number;
        spent_inr: number;
        flight_cap_inr: number;
        hotel_cap_per_night: number;
        default_per_diem_gbp: number;
      }>;
      policies: Array<{
        id: number;
        department_id: number;
        title: string;
        chunk_text: string;
      }>;
    }>("/admin/overview"),
  getXrayLogs: () => req<{ logs: XRayEntry[] }>("/xray/logs"),
  getOooStatus: () => req<{ ooo: Record<string, boolean> }>("/approvals/ooo"),
  setOooStatus: (role: string, is_ooo: boolean) =>
    req<{ ooo: Record<string, boolean> }>("/approvals/ooo", {
      method: "POST",
      body: JSON.stringify({ role, is_ooo }),
    }),
  evaluateRouting: (tripId: number) =>
    req<{
      trip_id: number;
      tier: string;
      assigned_role: string;
      assigned_name: string;
      ooo_delegated: boolean;
      fare_inr: number;
      cap_inr: number;
      reason: string;
      ooo_state: Record<string, boolean>;
    }>(`/approvals/${tripId}/evaluate-routing`, { method: "POST" }),
  getVisaPacket: (tripId: number) =>
    req<{
      packet_ref: string;
      generated_at: string;
      trip: TripBundle["trip"];
      employee: Record<string, unknown>;
      passport: Record<string, unknown>;
      hr_signed_off: boolean;
      hr_officer: string;
      noc_letter: { subject: string; body: string };
      flight: Record<string, unknown>;
      hotel: Record<string, unknown>;
      insurance: { provider: string; policy_no: string; coverage: string };
      documents: TripBundle["documents"];
    }>(`/visa/${tripId}/packet`),
  uploadReceiptFile: (tripId: number, formData: FormData) =>
    req<TripBundle & { ocr_result?: Record<string, unknown> }>(
      `/forex/${tripId}/upload-receipt-file`,
      { method: "POST", body: formData }
    ),
  requestForexBoost: (tripId: number, amount_gbp = 150, reason = "Client dinner / urgent expense") =>
    req<TripBundle>(`/forex/${tripId}/request-boost`, {
      method: "POST",
      body: JSON.stringify({ amount_gbp, reason }),
    }),
  approveForexBoost: (tripId: number) =>
    req<TripBundle>(`/forex/${tripId}/approve-boost`, { method: "POST" }),
  getClientDelayEmail: (tripId: number) =>
    req<{ to: string; subject: string; body: string; provider: string; latency_ms: number }>(
      `/disruptions/${tripId}/client-email`
    ),
  getPocketItinerary: (tripId: number) =>
    req<{
      trip_code: string;
      traveler: string;
      route: string;
      dates: string;
      active_flight: string;
      pnr: string;
      terminal_gate: string;
      hotel: string;
      hotel_checkin: string;
      embassy_sos: string;
      forex_card_last4: string;
      forex_balance_gbp: number;
      forex_status: string;
      offline_qr_payload: string;
    }>(`/trips/${tripId}/pocket-itinerary`),
  resetDemo: () => req<{ status: string }>("/demo/reset", { method: "POST" }),
};
