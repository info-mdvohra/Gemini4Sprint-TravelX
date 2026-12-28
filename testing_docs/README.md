# Travel-AgentX · End-to-End AI & Agentic Testing Guide

Everything in this folder is ready for immediate **UI drag-and-drop testing** and **automated API testing** against your running Docker app at `http://localhost:8080`.

## Folder Contents

| File | Purpose | Expected AI Result |
| :--- | :--- | :--- |
| `clear_bank_statement.png` | Upload in **Stage 05 · Vision AI Document Scan** | High clarity score (`PASSED` or readable review with exact bank details detected) |
| `blurry_glare_statement.png` | Upload in **Stage 05** (negative clarity test) | Flagged `NEEDS_FIX` (glare / low legibility / missing details) |
| `blank_document.png` | Upload in **Stage 05** (negative blank test) | Flagged `NEEDS_FIX`, clarity score `0` |
| `heathrow_express_receipt.png` | Sample UK transit receipt (`£42.00`) | Matches Heathrow Express / `£42.00` GBP |
| `run_ai_e2e_tests.py` | Automated end-to-end AI test suite | Tests all 7 AI endpoints + Vision + Agent + Vector RAG |

---

## 1. Run the Automated AI Test Suite

```powershell
# Run inside the running Docker container (uses exact live Gemini 3.8 Flash + Embedding 001):
docker compose exec -T travel-agentx python - < testing_docs/run_ai_e2e_tests.py
```

---

## 2. Manual Browser Testing Checklist (`http://localhost:8080`)

### A. Autonomous Agent Autopilot (Multi-Step Function Calling)
1. On **Mission Control** (`/`), find the **Autonomous Agent Autopilot** card in the top-right rail.
2. Keep the default goal (or try your own, e.g. *"Check trip status, verify ENG flight cap, check passport validity, inspect transit-safe flights, and pause for approval."*).
3. Click **Run Autonomous Agent**.
4. Verify:
   - Provider shows `gemini_agent:gemini-3.8-flash`.
   - 4–5 tool calls appear with real latencies (`get_trip_status`, `search_policy_rag`, `check_passport_buffer`, `get_transit_safe_flights`, `request_human_approval_gate`).
   - Amber badge shows **Paused at HITL Gate: `MANAGEMENT_APPROVAL`**.
   - Click **X-Ray** in the top navigation bar to inspect every tool input/output JSON live.

### B. Vector RAG Policy Assistant (`gemini-embedding-001` + `numpy`)
1. In the **Policy RAG Assistant** card (right rail), ask:
   - `"Can I stop in Frankfurt without a transit visa?"`
   - `"What happens if I extend my trip over the weekend?"`
   - `"What is the Engineering flight cap?"`
2. Verify grounded policy answers return with `provider: gemini:gemini-3.8-flash`.

### C. Gemini Multimodal Vision Document Scan (Stage 05)
1. Click stage **05 Vision Docs** on the stepper (or use **Next Step →**).
2. Click **Choose File** and upload each test image from this folder:
   - `blank_document.png` → Click **Scan Uploaded File with Vision AI** → expect `NEEDS_FIX` (`0%`).
   - `blurry_glare_statement.png` → Expect `NEEDS_FIX` (glare/blur/missing legible fields).
   - `clear_bank_statement.png` → Expect crisp scan feedback with clear legible content detected.
3. Click **1-Click HR Sign-Off & Draft NOC** to complete human-in-the-loop review.

### D. Natural Language Trip Initiation (Stage 01)
1. Click stage **01 Initiation**.
2. Enter:
   > `Send Aarav Sharma from Mumbai BOM to Tokyo HND from Feb 10 2027 to Feb 16 2027 for FinTech Cloud Summit`
3. Click **Parse & Launch New Trip**.
4. Verify the Trip Switcher dropdown adds the new trip with route **`BOM→HND`**, dates **`2027-02-10` → `2027-02-16`**.

### E. Reset Back to Clean Demo State
Click **Reset** on the bottom **Sim** dock (or run `POST /api/v1/demo/reset`).

---

## 3. Quick API Commands (PowerShell)

```powershell
# Health & active Gemini models
curl.exe -s http://localhost:8080/healthz

# Reindex Policy RAG vector embeddings
curl.exe -s -X POST http://localhost:8080/api/v1/ai/reindex-policies

# Check live AI Agent X-Ray logs
curl.exe -s http://localhost:8080/api/v1/xray/logs

# Reset demo database cleanly
curl.exe -s -X POST http://localhost:8080/api/v1/demo/reset
```
