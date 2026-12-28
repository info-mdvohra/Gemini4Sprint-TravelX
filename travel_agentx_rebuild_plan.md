# Travel-AgentX · Complete From-Scratch Rebuild Blueprint

> **Scope:** Exact, minute-detail implementation plan to recreate the **entire working Travel-AgentX Corporate Travel, Visa & Treasury Platform** inside a brand-new empty folder.
> **Explicit Exclusion:** The `public-travel-agency/` directory and all of its files, routes, tests, and configs are **completely excluded** from this blueprint.

---

## Goal Description

Recreate **Travel-AgentX** — an 8-stage autonomous corporate travel, visa compliance, transit-safe booking, corporate Forex treasury, and midnight disruption recovery platform for Info Services — with:

- **Backend:** FastAPI (`0.115.6`) + async SQLAlchemy `2.0` (`aiosqlite`) + 13-table SQLite schema + idempotent startup seeding + real-time Server-Sent Events (SSE) bus + AI Agent X-Ray telemetry log.
- **Resilient AI Layer:** Multi-provider router (`Gemini → OpenAI → Deterministic Local Fallback`) + Vision AI document clarity & OCR receipt inspection. Works **100% out-of-the-box with zero API keys**.
- **Frontend:** Next.js `15` (App Router, static export to `out/`) + React `19` + TypeScript `5.7` + Tailwind CSS `3.4` + Framer Motion `12` + Phosphor Icons + Three.js `0.185.1` interactive 3D flight globe + CSS 3D tilt/flip Boarding Pass & Forex Card + Liquid Glass UI.
- **Packaging:** Single-container multi-stage Docker build (Node 20 builds Next.js static export → Python 3.12 FastAPI serves both `/api/v1/*` and the compiled SPA on port `8080`).

### System Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser (Next.js 15 Static SPA)"]
        UI["6 App Router Pages\n(/, /login, /approvals, /hr-vault, /finance, /admin)"]
        C3D["3D Spatial Components\n(FlightGlobe3D, BoardingPass3D, ForexCard3D, PolicyRadialGauge)"]
        MC["Mission Control\n(SimTelegramPhone, TimeWarpDock, AgentXRayDrawer)"]
        API["Typed API Client\n(src/lib/api.ts)"]
    end

    subgraph Backend["FastAPI Backend (:8000 dev / :8080 prod)"]
        MAIN["app/main.py\n(Lifespan Seed, CORS, /healthz, /events/stream, SPA Mount)"]
        AUTH["api/auth.py\n(/auth/*)"]
        TRIPS["api/trips.py\n(/trips/*)"]
        STAGES["api/stages.py\n(/approvals, /visa, /bookings, /forex, /disruptions, /ai, /admin)"]
        BUS["app/events.py\n(SSE Broadcaster + X-Ray Ring Buffer max=60)"]
        AI["app/ai/router.py & vision.py\n(Gemini → OpenAI → Local Fallback)"]
        DB[("SQLite via aiosqlite\n13 ORM Tables\ndata/travel_agentx.db")]
    end

    UI --> API
    C3D --> UI
    MC --> UI
    API -- "REST JSON / FormData" --> AUTH & TRIPS & STAGES
    BUS -- "SSE (/api/v1/events/stream)" --> UI
    TRIPS & STAGES --> AI
    AI --> BUS
    TRIPS & STAGES --> BUS
    AUTH & TRIPS & STAGES --> DB
    MAIN --> DB
```

### 8-Stage Travel Lifecycle

```mermaid
flowchart LR
    S1["01 Initiation\n(NLP Prompt)"] --> S2["02 Policy & Hold\n(96% Fit, 24h Hold)"]
    S2 --> S3["03 1-Tap Approval\n(T+7h Nudge / T+24h Escalate)"]
    S3 --> S4["04 6m Passport\n(Return + 182d Hard-Block)"]
    S4 --> S5["05 Vision AI Docs\n(Clarity Scan + HR NOC)"]
    S5 --> S6["06 Transit & Bleisure\n(FRA Blocked + Split Slider)"]
    S6 --> S7["07 Forex 85/15\n(Card/Cash, Swipe, OCR)"]
    S7 --> S8["08 Midnight Rescue\n(BA-119 Cancel & T+24h Sweep)"]
```

---

## User Review Required

> [!IMPORTANT]
> **API Keys Are Optional:** The app runs completely in deterministic demo mode (`DEMO_MODE=true`) when `GEMINI_API_KEY` and `OPENAI_API_KEY` are left blank in `.env`. If you later supply keys, the AI router automatically upgrades to `gemini-2.5-flash` or `gpt-4o-mini` with zero code changes.

> [!NOTE]
> **Hardcoded Demo Auth:** All 6 seeded personas share password `Demo@1234` and support 1-click switching via `POST /api/v1/auth/persona/{role}` while `DEMO_MODE=true`.

> [!WARNING]
> **Pinned Compatibility Dependencies:** Keep `bcrypt==4.2.1` alongside `passlib[bcrypt]==1.7.4` (newer bcrypt 4.3+/5.x breaks passlib version checks). Keep `three: "0.185.1"` paired with `@types/three: "0.185.0"`.

---

## Complete Target Directory Tree

Create this exact structure in your new folder (e.g., `TravelX_Fresh/`). **Do NOT create `public-travel-agency/`.**

```text
<NEW_ROOT>/
├── .env
├── .vscode/
│   └── settings.json
├── Dockerfile
├── docker-compose.yml
├── README.md
├── backend/
│   ├── requirements.txt
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── events.py
│   │   ├── main.py
│   │   ├── db/
│   │   │   ├── __init__.py          (optional empty file)
│   │   │   ├── database.py
│   │   │   ├── models.py
│   │   │   └── seed.py
│   │   ├── ai/
│   │   │   ├── __init__.py          (optional empty file)
│   │   │   ├── router.py
│   │   │   └── vision.py
│   │   └── api/
│   │       ├── __init__.py          (optional empty file)
│   │       ├── auth.py
│   │       ├── trips.py
│   │       └── stages.py
│   └── tests/
│       └── test_simulation_flow.py
└── frontend/
    ├── next.config.ts
    ├── package.json
    ├── postcss.config.mjs
    ├── tailwind.config.ts
    ├── tsconfig.json
    └── src/
        ├── lib/
        │   └── api.ts
        ├── components/
        │   ├── layout/
        │   │   └── TopNav.tsx
        │   ├── mission-control/
        │   │   ├── AgentXRayDrawer.tsx
        │   │   ├── SimTelegramPhone.tsx
        │   │   └── TimeWarpDock.tsx
        │   └── spatial/
        │       ├── BoardingPass3D.tsx
        │       ├── FlightGlobe3D.tsx
        │       ├── ForexCard3D.tsx
        │       └── PolicyRadialGauge.tsx
        └── app/
            ├── globals.css
            ├── layout.tsx
            ├── page.tsx
            ├── login/
            │   └── page.tsx
            ├── approvals/
            │   └── page.tsx
            ├── hr-vault/
            │   └── page.tsx
            ├── finance/
            │   └── page.tsx
            └── admin/
                └── page.tsx
```

---

## Proposed Changes (Step-by-Step Build Plan)

### Phase 1: Root Environment & Packaging Files

#### [NEW] `.env`
```env
# Optional AI API Keys (if blank, resilient deterministic local fallback runs automatically)
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini

# Demo Mode (hardcoded test credentials & 1-click persona switcher)
DEMO_MODE=true
```

#### [NEW] `.vscode/settings.json`
```json
{
    "python.terminal.useEnvFile": true
}
```

#### [NEW] `Dockerfile`
Multi-stage build compiling Next.js static export (`frontend/out`) and copying it into FastAPI's `./static` directory:
```dockerfile
# Stage 1: Build Next.js static export
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# Stage 2: Python 3.12 FastAPI Runtime
FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DEMO_MODE=true

COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./
COPY --from=frontend-builder /app/frontend/out ./static

EXPOSE 8080
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]
```

#### [NEW] `docker-compose.yml`
```yaml
services:
  travel-agentx:
    build: .
    ports:
      - "8080:8080"
    env_file:
      - .env
    environment:
      - DEMO_MODE=true
```

---

### Phase 2: Backend Dependencies, Config, Events & Database

#### [NEW] `backend/requirements.txt`
Exact pinned versions:
```text
fastapi==0.115.6
uvicorn[standard]==0.34.0
sqlalchemy==2.0.36
aiosqlite==0.20.0
pydantic==2.10.4
pydantic-settings==2.7.1
python-jose[cryptography]==3.3.0
passlib[bcrypt]==1.7.4
bcrypt==4.2.1
python-multipart==0.0.20
google-genai==1.2.0
openai==1.59.6
numpy==2.2.1
pytest==8.3.4
pytest-asyncio==0.25.2
httpx==0.28.1
```

#### [NEW] `backend/app/config.py`
Use `pydantic_settings.BaseSettings` with `@lru_cache` `get_settings()`:
- `APP_NAME = "Travel-AgentX"`
- `API_PREFIX = "/api/v1"`
- `DEMO_MODE = True`
- `DEMO_PASSWORD = "Demo@1234"`
- `JWT_SECRET = "travel-agentx-demo-jwt-secret-key-2027-infoservices"`
- `JWT_ALGORITHM = "HS256"`
- `JWT_EXPIRE_MINUTES = 1440`
- `GEMINI_API_KEY = ""`, `GEMINI_MODEL = "gemini-2.5-flash"`
- `OPENAI_API_KEY = ""`, `OPENAI_MODEL = "gpt-4o-mini"`
- `DATA_DIR`: defaults to `<backend>/data` (auto-created in `model_post_init`)
- `DATABASE_URL`: defaults to `f"sqlite+aiosqlite:///{(data_path / 'travel_agentx.db').as_posix()}"` (POSIX slashes prevent Windows URI errors)
- `UPLOAD_DIR`: defaults to `<backend>/data/uploads` (auto-created)
- `STATIC_DIR`: defaults to `<backend>/static`
- `model_config = SettingsConfigDict(env_file=".env", extra="ignore")`

#### [NEW] `backend/app/events.py`
Singleton `broadcaster = EventBroadcaster()` and `format_sse(data)`:
- Stores `_subscribers: list[asyncio.Queue[dict[str, Any]]]` (each queue `maxsize=100`).
- Stores `xray_logs: deque[dict[str, Any]] = deque(maxlen=60)`.
- `publish(event_type, payload)`: wraps `{ "type", "timestamp": iso+"Z", "payload" }`, pushes to `xray_logs.appendleft(...)` if `event_type == "xray"`, fans out via `put_nowait` (ignoring `asyncio.QueueFull`).
- `emit_xray(tool_name, provider, latency_ms, status, summary, output_json)`: emits `"xray"` event with `id: f"xr-{int(datetime.utcnow().timestamp() * 1000)}"`.
- `format_sse(data)`: returns `f"data: {json.dumps(data)}\n\n"`.

#### [NEW] `backend/app/db/database.py`
- `class Base(DeclarativeBase)`
- `engine = create_async_engine(settings.DATABASE_URL, echo=False, future=True)`
- `AsyncSessionLocal = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False, autoflush=False)`
- `async def get_db()` yielding `AsyncSession`.

#### [NEW] `backend/app/db/models.py` (Exact 13-Table Schema)

| # | Table (`__tablename__`) | Class | Columns (Type, Constraints, Defaults) |
| :--- | :--- | :--- | :--- |
| 1 | `departments` | `Department` | `id` (Int PK auto), `code` (Str(16) unique not null), `name` (Str(100) not null), `annual_budget_inr` (Float=5000000.0), `spent_inr` (Float=0.0), `flight_cap_inr` (Float=85000.0), `hotel_cap_per_night` (Float=18000.0), `default_per_diem_gbp` (Float=90.0) |
| 2 | `employees` | `Employee` | `id` (Int PK auto), `department_id` (FK `departments.id` not null), `full_name` (Str(120) not null), `email` (Str(160) unique not null), `role` (Str(32) not null), `grade` (Str(16)="L3"), `password_hash` (Str(255) not null), `avatar_initials` (Str(4)="IS") |
| 3 | `user_invites` | `UserInvite` | `id` (Int PK auto), `email` (Str(160) not null), `role` (Str(32) not null), `department_id` (FK `departments.id`), `token_hash` (Str(255) not null), `expires_at` (DateTime not null), `used_at` (DateTime nullable) |
| 4 | `travel_requests` | `TravelRequest` | `id` (Int PK auto), `trip_code` (Str(32) unique not null), `employee_id` (FK `employees.id`), `initiated_by_id` (FK `employees.id`), `origin_iata` (Str(8)), `destination_iata` (Str(8)), `departure_date` (Date), `return_date` (Date), `purpose` (Text), `current_stage` (Int=1), `status` (Str(32)="INITIATED"), `policy_fit_score` (Int=96), `fare_hold_expires_at` (DateTime nullable), `bleisure_days` (Int=0) |
| 5 | `approvals` | `Approval` | `id` (Int PK auto), `trip_id` (FK `travel_requests.id`), `approver_id` (FK `employees.id`), `backup_approver_id` (FK `employees.id` nullable), `stage` (Int=3), `decision` (Str(24)="PENDING"), `nudge_count` (Int=0), `last_nudged_at` (DateTime nullable), `escalate_at` (DateTime nullable), `decided_at` (DateTime nullable) |
| 6 | `employee_documents` | `EmployeeDocument` | `id` (Int PK auto), `employee_id` (FK `employees.id`), `doc_type` (Str(32)), `file_path` (Str(255)=""), `passport_number_masked` (Str(32)="Z••••8421"), `nationality` (Str(64)="Indian"), `expiry_date` (Date), `blank_pages` (Int=4), `is_verified` (Bool=True) |
| 7 | `trip_documents` | `TripDocument` | `id` (Int PK auto), `trip_id` (FK `travel_requests.id`), `doc_type` (Str(40)), `file_path` (Str(255)=""), `ai_check_status` (Str(24)="PENDING"), `ai_clarity_score` (Int=0), `ai_feedback_json` (Text="{}"), `ai_disclaimer_shown` (Bool=False), `hr_reviewed_by` (FK `employees.id` nullable), `hr_approved_at` (DateTime nullable) |
| 8 | `bookings` | `Booking` | `id` (Int PK auto), `trip_id` (FK `travel_requests.id`), `booking_type` (Str(24)), `provider_ref` (Str(64)), `title` (Str(160)), `is_fare_hold` (Bool=False), `fare_hold_expires_at` (DateTime nullable), `transit_visa_safe` (Bool=True), `transit_warning` (Text nullable), `is_bleisure_personal` (Bool=False), `corporate_amount_inr` (Float=0.0), `personal_amount_inr` (Float=0.0), `status` (Str(24)="HELD") |
| 9 | `forex_allowances` | `ForexAllowance` | `id` (Int PK auto), `trip_id` (FK `travel_requests.id`), `currency` (Str(8)="GBP"), `daily_per_diem` (Float=90.0), `transit_buffer` (Float=50.0), `total_amount` (Float=500.0), `card_load_amount` (Float=425.0), `cash_pickup_amount` (Float=75.0), `card_last4` (Str(4)="4821"), `card_status` (Str(24)="LOCKED"), `card_active_from` (DateTime nullable), `card_active_until` (DateTime nullable), `blocked_mccs_json` (Text=`'["7995 Gambling", "5944 Luxury Jewelry", "6051 Crypto"]'`), `spent_amount` (Float=0.0), `unused_swept_amount` (Float=0.0) |
| 10 | `expense_receipts` | `ExpenseReceipt` | `id` (Int PK auto), `trip_id` (FK `travel_requests.id`), `forex_id` (FK `forex_allowances.id`), `amount` (Float), `currency` (Str(8)="GBP"), `merchant_name` (Str(120)), `mcc_code` (Str(16)="4111"), `receipt_path` (Str(255)=""), `ocr_matched` (Bool=False), `ocr_extracted_json` (Text="{}"), `created_at` (DateTime default `utcnow`) |
| 11 | `disruption_events` | `DisruptionEvent` | `id` (Int PK auto), `trip_id` (FK `travel_requests.id`), `original_flight_ref` (Str(32)="BA-119"), `rebooked_flight_ref` (Str(32)="BA-117 (07:15 AM)"), `hotel_extended` (Bool=True), `forex_extended` (Bool=True), `employee_confirm_status` (Str(24)="PENDING"), `triggered_at` (DateTime default `utcnow`) |
| 12 | `notification_logs` | `NotificationLog` | `id` (Int PK auto), `trip_id` (FK `travel_requests.id` nullable), `recipient_id` (FK `employees.id` nullable), `channel` (Str(24)="TELEGRAM_SIM"), `event_key` (Str(64)), `title` (Str(160)), `message_text` (Text), `action_payload_json` (Text="{}"), `is_read` (Bool=False), `created_at` (DateTime default `utcnow`) |
| 13 | `policy_documents` | `PolicyDocument` | `id` (Int PK auto), `department_id` (FK `departments.id`), `title` (Str(160)), `chunk_text` (Text), `embedding_json` (Text="[]") |

#### [NEW] `backend/app/db/seed.py` (Exact Seed Records)
`async def seed_database(db: AsyncSession, force: bool = False)`: skips if `Department` count > 0 and `not force`. Hashes `settings.DEMO_PASSWORD` (`Demo@1234`) via `CryptContext(schemes=["bcrypt"], deprecated="auto")`.

**5 Seeded Departments:**

| Code | Name | Annual Budget (₹) | Spent (₹) | Flight Cap (₹) | Hotel Cap/Night (₹) | Per-Diem (£) |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| `ENG` | Engineering | 6,500,000 | 1,420,000 | 85,000 | 18,000 | 90 |
| `SALES` | Enterprise Sales | 8,200,000 | 2,890,000 | 95,000 | 22,000 | 110 |
| `HR` | Human Resources | 2,400,000 | 410,000 | 70,000 | 15,000 | 80 |
| `FIN` | Finance & Treasury | 3,000,000 | 520,000 | 75,000 | 16,000 | 85 |
| `MGMT` | Executive Management | 5,000,000 | 950,000 | 140,000 | 28,000 | 130 |

**6 Seeded Employees (all password `Demo@1234`):**

| Role | Name | Email | Dept | Grade | Initials |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `EMPLOYEE` | Aarav Sharma | `aarav.sharma@infoservices.com` | `ENG` | `L3` | `AS` |
| `PROJECT_HEAD` | Priya Nair | `priya.nair@infoservices.com` | `ENG` | `L5` | `PN` |
| `MANAGEMENT` | Vikram Mehta | `vikram.mehta@infoservices.com` | `MGMT` | `VP` | `VM` |
| `HR` | Ananya Iyer | `ananya.iyer@infoservices.com` | `HR` | `L5` | `AI` |
| `FINANCE` | Rohan Kapoor | `rohan.kapoor@infoservices.com` | `FIN` | `L6` | `RK` |
| `ADMIN` | SysAdmin Ops | `admin@infoservices.com` | `MGMT` | `ADM` | `AD` |

**Seeded Vault Passport (Aarav):** `doc_type="PASSPORT"`, `file_path="vault/aarav_passport.pdf"`, `passport_number_masked="Z••••8421"`, `nationality="Indian"`, `expiry_date=date(2029, 12, 12)`, `blank_pages=4`, `is_verified=True`.

**Seeded Flagship Trip (`#IS-2027-041`):**
- `BLR → LHR`, `2027-01-11` to `2027-01-15`, `purpose="Client AI Architecture Workshop (Canary Wharf, London)"`
- `employee_id=EMPLOYEE`, `initiated_by_id=PROJECT_HEAD`, `current_stage=2`, `status="FARE_HELD"`, `policy_fit_score=96`, `fare_hold_expires_at=now+24h`, `bleisure_days=0`
- Initial `Approval`: `approver=MANAGEMENT`, `backup=PROJECT_HEAD`, `stage=3`, `decision="PENDING"`, `nudge_count=0`, `escalate_at=now+24h`
- Initial `Booking`: `FLIGHT`, `provider_ref="BA118"`, `title="British Airways Direct · BLR → LHR (24h GDS Fare-Hold)"`, `is_fare_hold=True`, `transit_visa_safe=True`, `corporate_amount_inr=68500.0`, `status="HELD"`
- Initial `NotificationLog`: `channel="TELEGRAM_SIM"`, `event_key="APPROVAL_REQUEST"`, `title="1-Tap Approval · #IS-2027-041"`, `action_payload_json='{"trip_id": 1, "actions": ["APPROVE", "REJECT"]}'`

**10 Seeded Policy RAG Chunks (all attached to `ENG`):**
1. `ENG Flight Cap`: Engineering international economy flight cap is ₹85,000 per round-trip.
2. `ENG Hotel Cap`: Engineering hotel cap in Tier-1 cities (London/NYC) is ₹18,000 per night.
3. `24h GDS Fare-Hold`: All in-policy trips automatically lock a 24-hour GDS fare-hold before approval.
4. `SLA Escalation`: Pending approvals trigger a T+7h reminder nudge and T+24h backup escalation.
5. `6-Month Passport Rule`: Passport expiry must be >= Return Date + 6 Months with at least 2 blank pages.
6. `HR AI Disclaimer`: All AI vision document checks must display a human-review disclaimer before HR sign-off.
7. `Transit-Visa Filter`: Routes through Schengen/EU hubs without an Airport Transit Visa are hard-filtered.
8. `Bleisure Split`: Personal weekend extensions are billed 100% to the employee's personal card.
9. `Forex 85/15 Split`: Forex allowance is issued 85% on Corporate Forex Card and 15% emergency cash.
10. `Card Guardrails`: Forex cards activate T-12h, block Gambling/Luxury MCCs, and auto-sweep at T+24h.

---

### Phase 3: Resilient AI Router & Vision AI

#### [NEW] `backend/app/ai/router.py`
- `run_structured_ai(tool_name, prompt, fallback_payload, summary="")`:
  1. If `settings.GEMINI_API_KEY`: calls `google.genai.Client` → `models.generate_content(model=settings.GEMINI_MODEL, config=GenerateContentConfig(response_mime_type="application/json", temperature=0.2))`.
  2. Else/on error if `settings.OPENAI_API_KEY`: calls `AsyncOpenAI().chat.completions.create(..., response_format={"type": "json_object"})`.
  3. Else/on error: uses `fallback_payload` with `provider="local_fallback"`.
  4. Measures `latency_ms = max(18, elapsed_ms)`, calls `broadcaster.emit_xray(...)`, returns `{ "provider", "latency_ms", "data" }`.
- `answer_policy_question(question, policy_chunks)`:
  - Case-insensitive keyword match for words with `len(word) > 3`; returns matched chunks or default summary covering ENG caps, 6m passport rule, 85/15 forex, and bleisure split.

#### [NEW] `backend/app/ai/vision.py`
- `inspect_visa_document(doc_type, filename, simulate_blurry=False)`:
  - If `simulate_blurry` or `"blur"` in `filename.lower()`: emits X-Ray with `provider="vision_sim_blurry"`, `latency_ms=42`, `status="NEEDS_FIX"`, `clarity_score=41`, `issues` array, `fix_instructions`, and `bounding_box: {x:58, y:12, w:36, h:24}`.
  - Otherwise routes through `run_structured_ai` with fallback `clarity_score=95`, `status="PASSED"`, `bounding_box: {x:8, y:8, w:84, h:84}`.
- `ocr_expense_receipt(merchant, amount, currency)`:
  - Returns `{ ocr_matched: True, merchant_detected, amount_detected, currency, tax_deductible: True, confidence: 0.98 }`.

---

### Phase 4: REST & SSE API Surface + Entrypoint

#### [NEW] `backend/app/api/auth.py` (prefix `/auth`)
- `GET /api/v1/auth/personas` → returns `{ demo_mode, demo_password, personas[] }`
- `POST /api/v1/auth/login` → body `{ email, password }`; verifies bcrypt; returns `{ access_token, user }` (JWT HS256 with `sub`, `email`, `role`, `exp`).
- `POST /api/v1/auth/persona/{role}` → 403 if `not DEMO_MODE`, 404 if unknown role; returns `{ access_token, user }`.

#### [NEW] `backend/app/api/trips.py` (prefix `/trips`)
- Shared helper `build_trip_bundle(trip_id, db)` returning hydrated JSON with keys: `trip`, `employee`, `passport`, `approval`, `documents[]`, `bookings[]`, `forex`, `receipts[]`, `disruption`, `notifications[]` (latest 20 ordered DESC).
- `GET /api/v1/trips` → summary list ordered DESC by `id`.
- `GET /api/v1/trips/{trip_id}` → full `TripBundle`.
- `POST /api/v1/trips` → body `{ nlp_prompt?, origin_iata="BLR", destination_iata="LHR", departure_date="2027-01-11", return_date="2027-01-15", purpose, employee_email }`. Runs `parse_trip_initiation` AI tool if `nlp_prompt`, creates `#IS-2027-{42+count:03d}` at stage 2 `FARE_HELD`, adds pending `Approval` + held `BA118` `Booking`, publishes SSE `trip_updated`.
- `POST /api/v1/trips/{trip_id}/stage/{stage_num}` → clamps `1..8`, updates `current_stage`, publishes SSE `trip_updated`.

#### [NEW] `backend/app/api/stages.py`
All endpoints below return the updated `TripBundle` (unless noted) and publish SSE `trip_updated`:

| Method | Path | Body / Form | Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/approvals/{trip_id}/decide` | `{ decision: "APPROVED" \| "REJECTED" }` | Sets `approval.decision` & `decided_at`; if `APPROVED`, sets `status="APPROVED"`, `current_stage=max(s,4)`; logs Telegram card; emits AI X-Ray `record_approval_decision`. |
| `POST` | `/api/v1/approvals/{trip_id}/simulate-sla` | `{ mode: "T7H_NUDGE" \| "T24H_ESCALATE" }` | Increments `nudge_count`, sets `last_nudged_at`, appends actionable Telegram notification with `actions: ["APPROVE", "REJECT"]`. |
| `POST` | `/api/v1/visa/{trip_id}/check-passport` | `{ simulate_short_expiry: bool }` | Compares `date(2027,5,10)` (if simulated) or DB expiry against `return_date + 182 days` and `blank_pages >= 2`. Pass → `PASSPORT_VERIFIED` & stage ≥ 5; Fail → `PASSPORT_BLOCKED` & stage 4. Returns `{ ...bundle, passport_check: { passed, effective_expiry, required_min, message } }`. |
| `POST` | `/api/v1/visa/{trip_id}/upload-doc` | `FormData`: `doc_type`, `simulate_blurry`, `file?` | Runs `inspect_visa_document`, saves `TripDocument` (`ai_disclaimer_shown=True`), sets `DOCS_READY_FOR_HR` or `DOC_FIX_REQUIRED`. |
| `POST` | `/api/v1/visa/{trip_id}/hr-signoff` | none | Creates default clear `BANK_STATEMENT` if none exist; marks all docs reviewed by HR Lead; auto-drafts `NOC` doc (`clarity=100`); sets `status="HR_SIGNED_OFF"`, stage ≥ 6; logs notification. |
| `GET` | `/api/v1/bookings/{trip_id}/options` | none | Returns static list of `BA118` (safe, ₹68,500) and `LH755` via FRA (blocked, ₹62,000) + Hilton Canary Wharf info. |
| `POST` | `/api/v1/bookings/{trip_id}/confirm` | `{ bleisure_days: int }` | Clamps `0..5`; creates/updates `HOTEL` (`corp=64000`, `personal=n*14000`) & `INSURANCE` (`corp=9500`, `personal=n*800`); sets flight `CONFIRMED`; sets trip `BOOKED`, stage ≥ 7; emits AI X-Ray. |
| `POST` | `/api/v1/forex/{trip_id}/issue` | none | Creates/activates `ForexAllowance` (`£500`: `£425` card / `£75` cash, last4 `4821`, `ACTIVE`); sets `FOREX_ACTIVE`, stage ≥ 7; logs notification. |
| `POST` | `/api/v1/forex/{trip_id}/simulate-swipe` | none | Auto-issues forex if missing; adds `£42.00` to `spent_amount`; creates `ExpenseReceipt` (`Heathrow Express`, `MCC 4111`, `ocr_matched=False`); logs Telegram swipe card with `actions: ["OCR_RECEIPT"]`. |
| `POST` | `/api/v1/forex/{trip_id}/upload-receipt` | `{ merchant_name, amount }` | Runs `ocr_expense_receipt`; marks all receipts `ocr_matched=True`. |
| `POST` | `/api/v1/forex/{trip_id}/sweep` | none | Computes `unused = max(0, round(card_load - spent, 2))`; sets `card_status="SWEPT"`, trip `COMPLETED_SWEPT`, stage `8`; logs sweep notification. |
| `POST` | `/api/v1/disruptions/{trip_id}/trigger` | none | Creates/resets `DisruptionEvent` (`BA-119 (11:30 PM)` → `BA-117 (07:15 AM)`, hotel & forex extended, `PENDING`); sets stage `8`, `DISRUPTION_RESCUE`; logs actionable notification (`actions: ["CONFIRM_RESCUE"]`); emits AI X-Ray. |
| `POST` | `/api/v1/disruptions/{trip_id}/confirm` | none | Sets `employee_confirm_status="CONFIRMED"`, trip `RESCUE_CONFIRMED`; logs confirmation card. |
| `POST` | `/api/v1/ai/policy-chat` | `{ question: str }` | Runs `answer_policy_question` against all `PolicyDocument.chunk_text`. |
| `GET` | `/api/v1/admin/overview` | none | Returns `{ departments[], policies[] }`. |

#### [NEW] `backend/app/main.py`
- `lifespan`: `Base.metadata.create_all` then `await seed_database(db)`.
- `CORSMiddleware` with `allow_origins=["*"]`, `allow_credentials=True`, `allow_methods=["*"]`, `allow_headers=["*"]`.
- Include `auth.router`, `trips.router`, `stages.router` under `settings.API_PREFIX` (`/api/v1`).
- `GET /healthz` → `{ status: "ok", app: "Travel-AgentX", departments_seeded }`.
- `POST /api/v1/demo/reset` → deletes all 13 tables in strict **child-before-parent FK order**, commits, calls `seed_database(db, force=True)`, clears `broadcaster.xray_logs`.
- `GET /api/v1/xray/logs` → `{ logs: list(broadcaster.xray_logs) }`.
- `GET /api/v1/events/stream` → `StreamingResponse(..., media_type="text/event-stream")` sending initial `connected` event and `": keepalive\n\n"` every 20s.
- **Static SPA mount (registered LAST after all API routes):** if `STATIC_DIR` exists, mounts `/_next` and catches `/{full_path:path}` serving exact file, `<path>.html`, or `index.html`.

---

### Phase 5: Frontend Config, Theme & Typed API Client

#### [NEW] `frontend/package.json`
```json
{
  "name": "travel-agentx-frontend",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev -p 3000",
    "build": "next build",
    "start": "next start"
  },
  "dependencies": {
    "@phosphor-icons/react": "^2.1.7",
    "framer-motion": "^12.0.0",
    "next": "^15.1.6",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "three": "0.185.1"
  },
  "devDependencies": {
    "@types/node": "^22.10.5",
    "@types/react": "^19.0.7",
    "@types/react-dom": "^19.0.3",
    "@types/three": "0.185.0",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.49",
    "tailwindcss": "^3.4.17",
    "typescript": "^5.7.3"
  }
}
```

#### [NEW] `frontend/next.config.ts`
`output: "export"`, `images: { unoptimized: true }`.

#### [NEW] `frontend/postcss.config.mjs`
Standard `tailwindcss` + `autoprefixer` plugins.

#### [NEW] `frontend/tailwind.config.ts`
- `content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"]`
- `fontFamily`: `sans: ["Inter", "system-ui", "sans-serif"]`, `mono: ["JetBrains Mono", "monospace"]`
- `colors`: `obsidian: "#070913"`

#### [NEW] `frontend/tsconfig.json`
- `strict: true`, `target: "ES2022"`, `moduleResolution: "bundler"`, `jsx: "preserve"`, path alias `"@/*": ["./src/*"]`.

#### [NEW] `frontend/src/app/globals.css`
Define exact design tokens and animations:
- CSS vars: `--bg-obsidian: #070913`, `--glass-bg: rgba(15,23,42,0.58)`, `--glass-bg-elevated: rgba(30,41,59,0.68)`, `--glass-border: rgba(255,255,255,0.12)`, `--glass-specular-top: rgba(255,255,255,0.28)`, `--accent-indigo: #6366f1`, `--accent-cobalt: #3b82f6`, `--accent-cyan: #06b6d4`.
- `@keyframes meshBreathe` (18s animated radial indigo/cyan/blue background).
- `body.disruption-mode` swaps background radial gradients to rose/amber warning ambience.
- Utility classes: `.liquid-glass` (`backdrop-filter: blur(24px)`), `.liquid-glass-elevated` (`blur(28px)`), `.tabular-nums`, `.animate-laser` (2.4s vertical scan sweep for Stage 5).
- `@media (prefers-reduced-motion: reduce)` disabling animations.

#### [NEW] `frontend/src/app/layout.tsx`
Loads Google Fonts `Inter` (`--font-sans`) and `JetBrains_Mono` (`--font-mono`), applies `className="... dark"` on `<html>` and `antialiased selection:bg-indigo-500/40` on `<body>`.

#### [NEW] `frontend/src/lib/api.ts`
- `API_BASE`: `"http://localhost:8000/api/v1"` when `window.location.port === "3000"`, otherwise `"/api/v1"`.
- Exports `DemoUser` and `TripBundle` TypeScript interfaces matching the backend response shape.
- `req<T>(path, init)` skips setting `Content-Type: application/json` when `init.body instanceof FormData`.
- Exports `api` object with all 23 methods: `getPersonas`, `switchPersona`, `login`, `listTrips`, `getTrip`, `createTrip`, `jumpStage`, `decideApproval`, `simulateSla`, `checkPassport`, `uploadDoc`, `hrSignoff`, `getBookingOptions`, `confirmBooking`, `issueForex`, `simulateSwipe`, `uploadReceipt`, `sweepForex`, `triggerDisruption`, `confirmDisruption`, `policyChat`, `getAdminOverview`, `getXrayLogs`, `resetDemo`.

---

### Phase 6: Frontend Components (Layout, Mission Control & 3D Spatial)

#### [NEW] `frontend/src/components/layout/TopNav.tsx`
- Sticky frosted header with brand (`Travel-AgentX` / `INFO SERVICES · AUTONOMOUS`), 5 nav links (`Mission Control /`, `Approvals /approvals`, `HR Vault /hr-vault`, `Finance /finance`, `Admin /admin`), 1-click persona `<select>` persisting `tx_role` & `tx_token` in `localStorage`, optional `X-Ray` button with live badge count, and `Personas` link to `/login`.

#### [NEW] `frontend/src/components/mission-control/AgentXRayDrawer.tsx`
- Fixed right glass drawer (`w-96 max-w-[92vw]`, `z-50`) rendering `XRayEntry[]` cards with `tool`, `latency_ms`, `summary`, `provider`, and syntax-clean JSON `<pre>` output.

#### [NEW] `frontend/src/components/mission-control/SimTelegramPhone.tsx`
- Simulated pocket phone UI (`SSE LIVE` badge) displaying `bundle.notifications[]`.
- Renders contextual action buttons:
  - `1-Tap Approve` / reject icon when `actions` includes `"APPROVE"` and `approval.decision === "PENDING"`.
  - `Snap & Match £42 Receipt OCR` when `actions` includes `"OCR_RECEIPT"`.
  - `1-Tap Confirm BA-117 Rescue` when `actions` includes `"CONFIRM_RESCUE"` and `disruption.employee_confirm_status === "PENDING"`.

#### [NEW] `frontend/src/components/mission-control/TimeWarpDock.tsx`
- Fixed bottom-center floating dock with 6 buttons (`+7h Nudge`, `+24h Escalate`, `Test <6m Block`, `£42 Swipe`, `11:30 PM Cancel`, `T+24h Sweep`) + divider + `Reset`.

#### [NEW] `frontend/src/components/spatial/PolicyRadialGauge.tsx`
- SVG circular progress ring (`radius=38`, `viewBox="0 0 96 96"`) rotated `-90deg` with cyan→emerald linear gradient, centered tabular percentage, and ENG cap caption.

#### [NEW] `frontend/src/components/spatial/ForexCard3D.tsx`
- Interactive CSS 3D card (`perspective: 1000px`, `preserve-3d`) with pointer-move tilt (`rx`/`ry` + radial specular foil glare) and click/Enter/Space flip.
- Front face: `Info Services · Forex 85/15`, status pill (`LOCKED`/`ACTIVE`/`SWEPT`), remaining card balance, cash pickup (15%), spent amount, masked card digits `•••• 4821`.
- Back face: `T-12h / T+24h Guardrails`, blocked MCC pills, `Auto-Sweep at T+24h`, inline `Simulate £42 Swipe` button (`stopPropagation()`).

#### [NEW] `frontend/src/components/spatial/BoardingPass3D.tsx`
- Interactive CSS 3D tilt/flip boarding pass (`perspective: 1200px`, `h-56`).
- Automatically switches displayed flight from `BA118 (09:30 → 15:25)` to `BA-117 (07:15 → 13:10)` when `disruption.employee_confirm_status === "CONFIRMED"`.
- Front face: animated moving `AirplaneInFlight` icon, `DIRECT · TRANSIT-SAFE ✓`, passenger/date/gate/class metadata, perforated circular notches, Phosphor `QrCode`.
- Back face: Compliance & Fare-Hold Audit (`GDS PNR · 7XK92P`, Direct Safe, `CORP-INS-991`, Bleisure split count).

#### [NEW] `frontend/src/components/spatial/FlightGlobe3D.tsx`
- Three.js `0.185.1` WebGL globe with `OrbitControls` (zoom disabled, damping enabled):
  - Procedural 1024×512 `CanvasTexture` Earth (deep ocean gradient, graticule, 7 hand-drawn continent polygons, 11 glowing city nodes).
  - 900-point background starfield, Fresnel atmospheric `BackSide` halo, orbital torus ring.
  - 3 airport hubs (`BLR`, `LHR`, `FRA`) with pulsing radar ring beacons.
  - Two `QuadraticBezierCurve3` `TubeGeometry` arcs: safe direct `BLR → LHR` (cyan, turns amber in disruption mode) and blocked `BLR → FRA` (rose).
  - Procedural miniature 3D aircraft mesh flying continuously along the safe curve.
  - Full production lifecycle: `ResizeObserver`, `document.visibilitychange` pause, `prefers-reduced-motion` guard, and complete `.dispose()` cleanup on unmount.
  - Toggle buttons (`BA118 Direct` / `FRA Blocked`) + HUD pills (`8,042 KM · 10H 15M`, `ALT 38,000 FT · MACH 0.84`).

---

### Phase 7: All 6 Next.js App Router Pages

#### [NEW] `frontend/src/app/page.tsx` (Mission Control `/`)
- Connects to SSE `new EventSource(`${API_BASE}/events/stream`)` to receive live `trip_updated` and `xray` events.
- Live 1-second `setInterval` countdown clock for the 24h GDS Fare-Hold.
- Toggles `document.body.classList.add("disruption-mode")` while `disruption.employee_confirm_status === "PENDING"`.
- Renders:
  1. `TopNav`
  2. Conditional Midnight Disruption Takeover Banner
  3. 8-Stage Pipeline Stepper with Framer Motion `layoutId="stageHighlight"`
  4. 12-column grid:
     - Left/Center (`lg:col-span-8`): Trip Summary Header + `PolicyRadialGauge`, `BoardingPass3D`, `AnimatePresence` active workspace for **all 8 stages** (NLP Initiation, Policy & Hold, 1-Tap Approval & SLA, 6m Passport Buffer, Vision AI Docs with laser scan + mandatory AI disclaimer + HR Sign-Off, Transit-Safe Booking & Bleisure `0..4` nights slider, Forex 85/15 + `ForexCard3D`, Midnight Disruption Rescue), and `FlightGlobe3D`.
     - Right (`lg:col-span-4`): `SimTelegramPhone` + Policy RAG Assistant quick-ask input.
  5. `TimeWarpDock` + `AgentXRayDrawer`.

#### [NEW] `frontend/src/app/login/page.tsx` (`/login`)
- 2-column layout: 1-Click Demo Persona Grid (6 cards) + Pre-Filled Auth Form (`aarav.sharma@infoservices.com` / `Demo@1234`).

#### [NEW] `frontend/src/app/approvals/page.tsx` (`/approvals`)
- Management 1-Tap Approval Queue displaying `#IS-2027-041`, `PolicyRadialGauge`, 24h hold badge, `1-Tap Approve` and `Reject` buttons.

#### [NEW] `frontend/src/app/hr-vault/page.tsx` (`/hr-vault`)
- Mandatory amber AI human-review disclaimer banner, masked passport details, uploaded document list with clarity scores, and `1-Click HR Sign-Off & Draft NOC` button.

#### [NEW] `frontend/src/app/finance/page.tsx` (`/finance`)
- Buttons to `Issue 85/15 Allowance` and `Execute T+24h Sweep`, `ForexCard3D` (with inline swipe trigger), and `OCR Receipt Audit Log`.

#### [NEW] `frontend/src/app/admin/page.tsx` (`/admin`)
- Grid of all 5 department tenant cards with budget utilization progress bars & caps, plus grid of all 10 indexed Policy RAG rules.

---

### Phase 8: Automated Test Suite & README

#### [NEW] `backend/tests/test_simulation_flow.py`
Async `pytest` test (`httpx.AsyncClient` with `ASGITransport(app=app)`) validating the entire 8-stage flow end-to-end:
1. `GET /healthz` → `200`, `departments_seeded == 5`.
2. `POST /api/v1/auth/persona/MANAGEMENT` → `role == "MANAGEMENT"`.
3. SLA nudge + `POST /api/v1/approvals/1/decide` (`APPROVED`) → `current_stage >= 4`.
4. Short-expiry passport block (`passed is False`) then valid pass (`passed is True`).
5. Blurry doc upload (`status == "DOC_FIX_REQUIRED"`) then HR sign-off (`current_stage >= 6`).
6. Booking confirmation with `bleisure_days: 2` → `trip.bleisure_days == 2`.
7. Forex issue → £42 swipe → OCR receipt match → sweep (`card_status == "SWEPT"`, `unused_swept_amount == 383.0`).
8. Disruption trigger → confirm (`employee_confirm_status == "CONFIRMED"`).
9. `POST /api/v1/demo/reset` → `200`.

#### [NEW] `README.md`
Quick-start instructions for Docker (`docker compose up --build` → `http://localhost:8080`) and 2-terminal local dev (`:8000` backend + `:3000` frontend), plus table of the 6 hardcoded demo accounts.

---

## Verification Plan

### Automated Tests
After creating all files in the new folder:
```powershell
# 1. Backend end-to-end 8-stage simulation test
cd backend
pip install -r requirements.txt
pytest tests/test_simulation_flow.py -v

# 2. Frontend TypeScript & static export build check
cd ../frontend
npm install
npm run build
```

### Runtime Verification (Choose Either Option)
- **Option A — Single-Container Docker:**
  ```powershell
  docker compose up --build
  # Verify http://localhost:8080 and http://localhost:8080/healthz
  ```
- **Option B — Two-Terminal Local Dev:**
  ```powershell
  # Terminal 1
  cd backend; uvicorn app.main:app --reload --port 8000
  # Terminal 2
  cd frontend; npm run dev
  ```

### Manual Verification Checklist
1. Open `/` and confirm `#IS-2027-041` loads with `96%` radial gauge, live 24h countdown, 3D boarding pass, interactive 3D globe (orbit works, `BA118 Direct` / `FRA Blocked` toggle works), and seeded Telegram card.
2. Open `X-Ray` drawer and confirm live telemetry appears whenever actions are triggered.
3. Click through all 8 stages or use `Time-Warp` dock: `+7h Nudge`, `+24h Escalate`, `1-Tap Approve`, `Test <6m Block` → `Verify Valid Passport`, `Simulate Blurry Scan` → `Upload Clear Scan` → `HR Sign-Off & NOC`, `Bleisure` slider + booking confirm, `Issue £500` → flip 3D Forex card → `£42 Swipe` → `Snap & Match £42 Receipt OCR` → `T+24h Sweep` (`£383.00` swept), `11:30 PM Cancel` (ambient disruption theme activates) → `1-Tap Confirm Rescue` (3D boarding pass switches to `BA-117`).
4. Ask Policy RAG Assistant: *"What is ENG flight cap?"* and verify RAG answer returns.
5. Visit `/login`, `/approvals`, `/hr-vault`, `/finance`, and `/admin` — confirm all render cleanly with zero console errors.
6. Click `Reset` on the Time-Warp dock and verify database resets cleanly to initial seeded state.
7. Confirm no `public-travel-agency/` directory or references exist anywhere in the new folder.
