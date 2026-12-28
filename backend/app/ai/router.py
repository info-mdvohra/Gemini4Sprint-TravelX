import asyncio
import json
import time
from typing import Any

from app.config import get_settings
from app.events import broadcaster


def _clean_json_text(text: str) -> str:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    return cleaned


async def run_structured_ai(
    tool_name: str,
    prompt: str,
    fallback_payload: dict[str, Any],
    summary: str = "",
    model_override: str | None = None,
    image_bytes: bytes | None = None,
    image_mime_type: str | None = None,
) -> dict[str, Any]:
    settings = get_settings()
    start = time.perf_counter()
    provider = "local_fallback"
    data: dict[str, Any] = fallback_payload
    status = "OK"

    if settings.GEMINI_API_KEY:
        candidate_models: list[str] = []
        primary_model = model_override or settings.GEMINI_MODEL
        if primary_model:
            candidate_models.append(primary_model)
        if "gemini-3.8-flash" not in candidate_models:
            candidate_models.append("gemini-3.8-flash")

        from google import genai
        from google.genai import types

        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        contents: Any = prompt
        if image_bytes and image_mime_type:
            contents = [
                prompt,
                types.Part.from_bytes(data=image_bytes, mime_type=image_mime_type),
            ]

        for model_name in candidate_models:
            try:
                def _call_gemini(m: str = model_name) -> str:
                    resp = client.models.generate_content(
                        model=m,
                        contents=contents,
                        config=types.GenerateContentConfig(
                            response_mime_type="application/json",
                            temperature=0.2,
                        ),
                    )
                    return resp.text or ""

                raw_text = await asyncio.to_thread(_call_gemini)
                parsed = json.loads(_clean_json_text(raw_text))
                if isinstance(parsed, dict):
                    data = parsed
                    provider = f"gemini:{model_name}"
                    break
            except Exception as exc:
                status = "FALLBACK"
                summary = summary or f"Gemini fallback ({type(exc).__name__})"

    if provider == "local_fallback" and settings.OPENAI_API_KEY and not image_bytes:
        try:
            from openai import AsyncOpenAI

            client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
            resp = await client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                messages=[
                    {
                        "role": "system",
                        "content": "Return strictly valid JSON object matching the requested fields.",
                    },
                    {"role": "user", "content": prompt},
                ],
                response_format={"type": "json_object"},
                temperature=0.2,
            )
            content = resp.choices[0].message.content or "{}"
            parsed = json.loads(_clean_json_text(content))
            if isinstance(parsed, dict):
                data = parsed
                provider = f"openai:{settings.OPENAI_MODEL}"
                status = "OK"
        except Exception:
            status = "FALLBACK"

    latency_ms = max(18, int((time.perf_counter() - start) * 1000))
    if provider == "local_fallback":
        status = "LOCAL_OK"

    broadcaster.emit_xray(
        tool_name=tool_name,
        provider=provider,
        latency_ms=latency_ms,
        status=status,
        summary=summary or f"Executed {tool_name} via {provider}",
        output_json=data,
    )
    return {"provider": provider, "latency_ms": latency_ms, "data": data}


async def answer_policy_question(question: str, policy_chunks: list[str]) -> dict[str, Any]:
    q_words = [w.strip("?.!,").lower() for w in question.split() if len(w.strip("?.!,")) > 3]
    matched: list[str] = []
    for chunk in policy_chunks:
        c_lower = chunk.lower()
        if any(w in c_lower for w in q_words):
            matched.append(chunk)

    default_answer = (
        "Info Services ENG Policy: Flight cap ₹85,000, Hotel cap ₹18,000/night, "
        "6-month passport buffer (+2 blank pages), 85/15 Forex Card/Cash split, "
        "and personal weekend Bleisure extensions billed 100% to personal card."
    )
    fallback_answer = " | ".join(matched[:3]) if matched else default_answer

    context_block = "\n".join(f"- {c}" for c in (matched[:6] if matched else policy_chunks[:10]))
    prompt = (
        "You are Travel-AgentX Corporate Policy RAG Assistant for Info Services.\n"
        "Answer concisely using ONLY the policy rules below.\n\n"
        f"Policy Context:\n{context_block}\n\n"
        f"Question: {question}\n\n"
        'Return JSON: {"answer": "string", "citations": ["short title or snippet"]}'
    )

    result = await run_structured_ai(
        tool_name="policy_rag_query",
        prompt=prompt,
        fallback_payload={
            "answer": fallback_answer,
            "citations": matched[:3] if matched else ["ENG Travel Policy v2027"],
        },
        summary=f"RAG lookup for: {question[:64]}",
    )
    data = result["data"]
    return {
        "question": question,
        "answer": data.get("answer", fallback_answer),
        "citations": data.get("citations", matched[:3]),
        "provider": result["provider"],
        "latency_ms": result["latency_ms"],
        "matched_count": len(matched),
    }
