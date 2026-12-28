"""End-to-end automated AI & Agentic test suite for Travel-AgentX.
Runs cleanly with Python stdlib against http://localhost:8080.
"""

import json
import os
import struct
import time
import urllib.request
import zlib

BASE_URL = os.environ.get("TRAVEL_AGENTX_URL", "http://localhost:8080")


def get(path: str):
    with urllib.request.urlopen(f"{BASE_URL}{path}", timeout=60) as r:
        return json.loads(r.read().decode())


def post(path: str, body=None):
    data = json.dumps(body).encode() if body is not None else b""
    req = urllib.request.Request(
        f"{BASE_URL}{path}",
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.loads(r.read().decode())


def upload_png(path: str, doc_type: str, filename: str, png_bytes: bytes):
    boundary = "----TravelAgentXTestBoundary"
    header = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="doc_type"\r\n\r\n{doc_type}\r\n'
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="simulate_blurry"\r\n\r\nfalse\r\n'
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
        f"Content-Type: image/png\r\n\r\n"
    ).encode()
    body = header + png_bytes + f"\r\n--{boundary}--\r\n".encode()
    req = urllib.request.Request(
        f"{BASE_URL}{path}",
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.loads(r.read().decode())


def make_blank_png() -> bytes:
    w, h = 64, 64
    raw = b"".join(b"\x00" + b"\xf5\xf5\xf5" * w for _ in range(h))

    def chunk(ctype, data):
        return (
            struct.pack(">I", len(data))
            + ctype
            + data
            + struct.pack(">I", zlib.crc32(ctype + data) & 0xFFFFFFFF)
        )

    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw))
        + chunk(b"IEND", b"")
    )


def main():
    results = []

    def check(name: str, ok: bool, detail: str):
        results.append((name, ok, detail))
        mark = "PASS" if ok else "FAIL"
        print(f"[{mark}] {name}: {detail}")

    # 1. Health check & Gemini config
    h = get("/healthz")
    check(
        "Health & Gemini Config",
        h.get("status") == "ok" and h.get("gemini_configured") is True,
        f"model={h.get('gemini_model')}, vision={h.get('gemini_vision_model')}, depts={h.get('departments_seeded')}",
    )

    # 2. Vector RAG Reindexing (gemini-embedding-001)
    idx = post("/api/v1/ai/reindex-policies")
    check(
        "Vector RAG Reindex",
        idx.get("total_policies") == 10 and "gemini_embed" in str(idx.get("embed_provider")),
        f"indexed={idx.get('newly_indexed')}/{idx.get('total_policies')}, provider={idx.get('embed_provider')}",
    )

    # 3. Vector RAG Query + Grounded Gemini Answer
    rag = post("/api/v1/ai/policy-chat", {"question": "Can I stop in Frankfurt without a transit visa?"})
    top = rag.get("vector_matches", [{}])[0]
    check(
        "Vector RAG Transit-Visa Query",
        "gemini:" in str(rag.get("provider")) and top.get("title") == "Transit-Visa Filter",
        f"provider={rag.get('provider')}, top={top.get('title')} ({top.get('score')})",
    )

    # 4. NLP Trip Initiation
    trip_res = post(
        "/api/v1/trips",
        {
            "nlp_prompt": "Book Aarav Sharma from Mumbai BOM to Tokyo HND from Feb 10 2027 to Feb 16 2027 for FinTech Cloud Summit"
        },
    )
    tr = trip_res["trip"]
    check(
        "NLP Trip Parsing",
        tr["origin_iata"] == "BOM" and tr["destination_iata"] == "HND" and tr["departure_date"] == "2027-02-10",
        f"{tr['trip_code']} {tr['origin_iata']}->{tr['destination_iata']} ({tr['departure_date']}..{tr['return_date']})",
    )

    # 5. Real Vision AI Negative Test (blank PNG)
    vis = upload_png("/api/v1/visa/1/upload-doc", "BANK_STATEMENT", "blank_document.png", make_blank_png())
    latest = vis["documents"][-1]
    check(
        "Vision AI Blank Doc Rejection",
        latest["ai_check_status"] == "NEEDS_FIX" and "gemini:" in str(latest["ai_feedback"].get("provider")),
        f"status={latest['ai_check_status']}, score={latest['ai_clarity_score']}, provider={latest['ai_feedback'].get('provider')}",
    )

    # 6. Multi-Step Autonomous Gemini Function-Calling Agent
    agent = post(
        "/api/v1/agent/run",
        {
            "trip_id": 1,
            "goal": "Check trip status, verify ENG flight cap and transit-visa rules using policy search, validate passport 6-month buffer, check transit-safe flights, and pause for human approval.",
            "max_steps": 6,
        },
    )
    tools_called = [s["tool"] for s in agent["steps"]]
    check(
        "Autonomous Multi-Step Agent",
        "gemini_agent:" in str(agent.get("provider"))
        and len(tools_called) >= 3
        and agent.get("paused_at_gate") is not None,
        f"provider={agent.get('provider')}, tools={tools_called}, hitl={agent.get('paused_at_gate', {}).get('gate_type')}",
    )

    # 7. X-Ray Telemetry Check
    xr = get("/api/v1/xray/logs")
    check("X-Ray Telemetry Bus", len(xr.get("logs", [])) >= 5, f"entries={len(xr.get('logs', []))}")

    # Clean reset
    post("/api/v1/demo/reset")
    passed = sum(1 for _, ok, _ in results if ok)
    print(f"\nSUMMARY: {passed}/{len(results)} AI E2E checks PASSED")
    if passed != len(results):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
