from typing import Any

from app.ai.router import run_structured_ai
from app.config import get_settings
from app.events import broadcaster


async def inspect_visa_document(
    doc_type: str,
    filename: str,
    simulate_blurry: bool = False,
    image_bytes: bytes | None = None,
    mime_type: str | None = None,
) -> dict[str, Any]:
    if simulate_blurry or "blur" in (filename or "").lower():
        payload: dict[str, Any] = {
            "status": "NEEDS_FIX",
            "clarity_score": 41,
            "doc_type": doc_type,
            "filename": filename,
            "issues": [
                "Top-right corner glare obscures bank seal and statement period.",
                "Low resolution (< 150 DPI) detected on account balance table.",
            ],
            "fix_instructions": "Re-upload a flat, well-lit PDF or 300 DPI scan without flash glare.",
            "bounding_box": {"x": 58, "y": 12, "w": 36, "h": 24},
            "ai_disclaimer": "AI pre-check only — mandatory human HR Officer verification required before NOC issuance.",
        }
        broadcaster.emit_xray(
            tool_name="vision_document_clarity",
            provider="vision_sim_blurry",
            latency_ms=42,
            status="NEEDS_FIX",
            summary=f"Blurry/glare defect flagged on {doc_type} ({filename})",
            output_json=payload,
        )
        return payload

    fallback_payload: dict[str, Any] = {
        "status": "PASSED",
        "clarity_score": 95,
        "doc_type": doc_type,
        "filename": filename,
        "issues": [],
        "fix_instructions": "All corners legible, official stamp visible, ready for HR Officer sign-off.",
        "bounding_box": {"x": 8, "y": 8, "w": 84, "h": 84},
        "ai_disclaimer": "AI pre-check only — mandatory human HR Officer verification required before NOC issuance.",
    }

    settings = get_settings()
    is_supported_image = bool(
        image_bytes
        and mime_type
        and mime_type.startswith(("image/", "application/pdf"))
    )

    prompt = (
        f"Inspect this corporate visa compliance document (expected type: {doc_type}, filename: {filename}). "
        "Check legibility, corner clipping, glare, blur, and whether key details look verifiable. "
        'Return JSON with keys: "status" ("PASSED" or "NEEDS_FIX"), "clarity_score" (0-100 int), '
        '"doc_type", "filename", "issues" (array of strings), "fix_instructions" (string), '
        '"bounding_box" ({"x": int, "y": int, "w": int, "h": int} percentages 0-100), '
        '"ai_disclaimer" (string reminding human HR Officer verification is required).'
    )

    result = await run_structured_ai(
        tool_name="vision_document_clarity",
        prompt=prompt,
        fallback_payload=fallback_payload,
        summary=f"Vision AI clarity scan on {doc_type} ({filename})",
        model_override=settings.GEMINI_VISION_MODEL,
        image_bytes=image_bytes if is_supported_image else None,
        image_mime_type=mime_type if is_supported_image else None,
    )
    data = result["data"]
    data.setdefault("doc_type", doc_type)
    data.setdefault("filename", filename)
    data.setdefault("ai_disclaimer", fallback_payload["ai_disclaimer"])
    data["provider"] = result["provider"]
    data["latency_ms"] = result["latency_ms"]
    return data


async def ocr_expense_receipt(
    merchant: str,
    amount: float,
    currency: str = "GBP",
    image_bytes: bytes | None = None,
    mime_type: str | None = None,
) -> dict[str, Any]:
    fallback_payload: dict[str, Any] = {
        "ocr_matched": True,
        "merchant_detected": merchant,
        "amount_detected": round(float(amount), 2),
        "currency": currency,
        "tax_deductible": True,
        "confidence": 0.98,
    }
    settings = get_settings()
    is_supported_image = bool(
        image_bytes
        and mime_type
        and mime_type.startswith(("image/", "application/pdf"))
    )

    prompt = (
        f"Extract expense receipt fields. Expected merchant: {merchant}, expected amount: {amount} {currency}. "
        'Return JSON: {"ocr_matched": bool, "merchant_detected": string, "amount_detected": float, '
        '"currency": string, "tax_deductible": bool, "confidence": float 0-1}.'
    )

    result = await run_structured_ai(
        tool_name="vision_receipt_ocr",
        prompt=prompt,
        fallback_payload=fallback_payload,
        summary=f"OCR receipt match for {merchant} ({currency} {amount:.2f})",
        model_override=settings.GEMINI_VISION_MODEL,
        image_bytes=image_bytes if is_supported_image else None,
        image_mime_type=mime_type if is_supported_image else None,
    )
    data = result["data"]
    data["provider"] = result["provider"]
    data["latency_ms"] = result["latency_ms"]
    return data
