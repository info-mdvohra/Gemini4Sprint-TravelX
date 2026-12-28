import asyncio
import hashlib
import json
import math
import re
from typing import Any

import numpy as np
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db.models import PolicyDocument

_FALLBACK_DIM = 256
_cached_embed_model: str | None = None


def _hash_embed(text: str, dim: int = _FALLBACK_DIM) -> list[float]:
    """Deterministic L2-normalized character/word trigram embedding for offline/fallback vector search."""
    vec = np.zeros(dim, dtype=np.float32)
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    features: list[str] = list(tokens)
    for tok in tokens:
        if len(tok) >= 3:
            for i in range(len(tok) - 2):
                features.append(tok[i : i + 3])
    for feat in features:
        h = int(hashlib.md5(feat.encode("utf-8")).hexdigest()[:8], 16)
        idx = h % dim
        sign = 1.0 if ((h >> 8) & 1) == 0 else -1.0
        vec[idx] += sign
    norm = float(np.linalg.norm(vec))
    if norm > 0:
        vec /= norm
    return vec.tolist()


def _detect_gemini_embed_model() -> str | None:
    global _cached_embed_model
    if _cached_embed_model is not None:
        return _cached_embed_model or None

    settings = get_settings()
    if not settings.GEMINI_API_KEY:
        _cached_embed_model = ""
        return None

    try:
        from google import genai

        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        names = [m.name or "" for m in client.models.list()]
        for preferred in ["models/gemini-embedding-001", "models/text-embedding-004"]:
            if preferred in names:
                _cached_embed_model = preferred.replace("models/", "")
                return _cached_embed_model
        for n in names:
            if "embed" in n.lower():
                _cached_embed_model = n.replace("models/", "")
                return _cached_embed_model
    except Exception:
        pass

    _cached_embed_model = ""
    return None


async def embed_text(text: str) -> tuple[list[float], str]:
    """Return (embedding_vector, provider_label)."""
    settings = get_settings()
    if settings.GEMINI_API_KEY:
        model_name = await asyncio.to_thread(_detect_gemini_embed_model)
        if model_name:
            try:
                from google import genai

                client = genai.Client(api_key=settings.GEMINI_API_KEY)

                def _call() -> list[float]:
                    resp = client.models.embed_content(model=model_name, contents=text)
                    values = resp.embeddings[0].values
                    arr = np.asarray(values, dtype=np.float32)
                    n = float(np.linalg.norm(arr))
                    if n > 0:
                        arr /= n
                    return arr.tolist()

                vec = await asyncio.to_thread(_call)
                return vec, f"gemini_embed:{model_name}"
            except Exception:
                pass
    return _hash_embed(text), "numpy_hash_embed"


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    a = np.asarray(vec_a, dtype=np.float32)
    b = np.asarray(vec_b, dtype=np.float32)
    if a.size == 0 or b.size == 0 or a.size != b.size:
        return -1.0
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom == 0.0 or math.isnan(denom):
        return -1.0
    return float(np.dot(a, b) / denom)


async def ensure_policy_embeddings(db: AsyncSession, force: bool = False) -> dict[str, Any]:
    policies = (await db.execute(select(PolicyDocument).order_by(PolicyDocument.id))).scalars().all()
    indexed = 0
    provider_used = "existing"
    for p in policies:
        needs = force or not p.embedding_json or p.embedding_json == "[]"
        if needs:
            vec, prov = await embed_text(f"{p.title}: {p.chunk_text}")
            p.embedding_json = json.dumps(vec)
            provider_used = prov
            indexed += 1
    if indexed > 0:
        await db.commit()
    return {"total_policies": len(policies), "newly_indexed": indexed, "embed_provider": provider_used}


async def vector_search_policies(
    db: AsyncSession,
    query: str,
    top_k: int = 4,
) -> dict[str, Any]:
    await ensure_policy_embeddings(db, force=False)
    policies = (await db.execute(select(PolicyDocument).order_by(PolicyDocument.id))).scalars().all()
    q_vec, q_prov = await embed_text(query)

    scored: list[tuple[float, PolicyDocument]] = []
    for p in policies:
        try:
            p_vec = json.loads(p.embedding_json or "[]")
        except Exception:
            p_vec = []
        sim = cosine_similarity(q_vec, p_vec)
        if sim < 0:
            # Dimension mismatch (e.g., upgraded from hash to gemini embed) — re-embed on the fly
            p_vec, _ = await embed_text(f"{p.title}: {p.chunk_text}")
            p.embedding_json = json.dumps(p_vec)
            sim = cosine_similarity(q_vec, p_vec)
        scored.append((sim, p))

    scored.sort(key=lambda x: x[0], reverse=True)
    top = scored[:top_k]
    return {
        "embed_provider": q_prov,
        "results": [
            {
                "id": p.id,
                "title": p.title,
                "chunk_text": p.chunk_text,
                "score": round(float(score), 4),
            }
            for score, p in top
        ],
    }
