# Travel-AgentX

Autonomous corporate travel, visa compliance, transit-safe booking, corporate Forex treasury, and midnight disruption recovery platform for **Info Services**.

## Quick Start (Single-Container Docker — Recommended)

```bash
docker compose up --build
```

- App UI: http://localhost:8080
- Health Check: http://localhost:8080/healthz
- API Docs: http://localhost:8080/docs

## Local Development (2 Terminals)

```powershell
# Terminal 1 — FastAPI Backend (:8000)
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Next.js Frontend (:3000)
cd frontend
npm install
npm run dev
```

## AI Model Configuration

Copy `.env.example` to `.env` (already provided). Leaving API keys blank enables **100% deterministic local fallback** out-of-the-box. Supplying `GEMINI_API_KEY` automatically activates live Gemini inference with native Vision OCR & document clarity inspection.

| Variable | Default | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` | *(blank)* | Optional. Enables live Gemini router + Vision AI. |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Fast 1M-context workhorse. Alternatives: `gemini-3.8-flash`, `gemini-4-hydrogen`, `gemini-4-carbon`. |
| `GEMINI_VISION_MODEL` | `gemini-2.5-flash` | Dedicated model for Vision document clarity & receipt OCR. |
| `OPENAI_API_KEY` | *(blank)* | Optional secondary fallback provider. |
| `OPENAI_MODEL` | `gpt-4o-mini` | OpenAI fallback model. |
| `DEMO_MODE` | `true` | Enables 1-click persona switcher & hardcoded demo credentials. |

### Fallback Chain
`Gemini (GEMINI_MODEL / GEMINI_VISION_MODEL) → gemini-2.5-flash (if different) → OpenAI (OPENAI_MODEL) → Local Deterministic Fallback`

## Hardcoded Demo Personas (`Demo@1234`)

| Role | Name | Email | Department | Grade |
| --- | --- | --- | --- | --- |
| `EMPLOYEE` | Aarav Sharma | `aarav.sharma@infoservices.com` | `ENG` | `L3` |
| `PROJECT_HEAD` | Priya Nair | `priya.nair@infoservices.com` | `ENG` | `L5` |
| `MANAGEMENT` | Vikram Mehta | `vikram.mehta@infoservices.com` | `MGMT` | `VP` |
| `HR` | Ananya Iyer | `ananya.iyer@infoservices.com` | `HR` | `L5` |
| `FINANCE` | Rohan Kapoor | `rohan.kapoor@infoservices.com` | `FIN` | `L6` |
| `ADMIN` | SysAdmin Ops | `admin@infoservices.com` | `MGMT` | `ADM` |

## Automated Tests

```powershell
cd backend
pytest tests/test_simulation_flow.py -v
```
