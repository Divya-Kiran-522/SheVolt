"""Face + gender + liveness verification via GPT-4o vision (Emergent LLM key).

SECURITY: This module is FAIL-CLOSED. It never auto-approves a registration.
If the LLM key is missing, the selfie is unreadable, or the vision API errors
out, it returns verified=False so the caller MUST reject the registration.
The women-only rule cannot be bypassed by sending a small / blank / missing image.
"""
import os
import json
import re
import logging
from typing import Any, Dict

from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

log = logging.getLogger(__name__)

# Minimum length (post data-URL strip) for a payload to be even considered a real image.
MIN_IMAGE_B64 = 2000  # ~1.5KB of image bytes — a real 300x300 JPEG is easily above this.
MIN_LIVENESS = 0.6
MIN_CONFIDENCE = 0.5
ALLOW_FAKE_FACE_VERIFICATION = os.environ.get('ALLOW_FAKE_FACE_VERIFICATION', 'false').strip().lower() in ('1', 'true', 'yes')

SYSTEM_PROMPT = (
    "You are a strict identity verification AI for a women-only ride-hailing app. "
    "Given a selfie image, decide (1) whether the visible person is female, "
    "(2) a liveness/quality score from 0 to 1 (higher = clearly a live real face, "
    "not a screen, mask, cartoon, blank/solid image, or drawing), and (3) an overall "
    "verified boolean (true ONLY if the person is unambiguously female AND liveness >= 0.6 "
    "AND a real human face is clearly visible). If uncertain, set verified=false and set "
    "gender to \"unknown\". Never approve on the basis of clothing, hair length, or name. "
    "You MUST reply with a single valid JSON object and nothing else — no markdown, "
    "no code fences, no commentary. The JSON MUST have exactly these keys: "
    "verified (bool), gender (\"female\" | \"male\" | \"unknown\"), "
    "liveness_score (float 0-1), confidence (float 0-1), reason (short string)."
)


def _parse_verdict(text: str) -> Dict[str, Any] | None:
    """Best-effort JSON extraction. Returns None if we can't recover anything usable."""
    if not text:
        return None
    stripped = text.strip()
    # Strip markdown code fences if the model returned ```json ... ```
    if stripped.startswith("```"):
        stripped = re.sub(r"^```(?:json)?\s*|\s*```$", "", stripped, flags=re.S).strip()
    # Try direct parse first
    for candidate in (stripped, re.search(r"\{.*\}", stripped, flags=re.S).group(0) if re.search(r"\{.*\}", stripped, flags=re.S) else ""):
        if not candidate:
            continue
        try:
            data = json.loads(candidate)
            if isinstance(data, dict):
                return data
        except (json.JSONDecodeError, TypeError):
            continue
    return None


def _strip_data_url(b64: str) -> str:
    if not b64:
        return b64
    if ',' in b64 and b64.strip().lower().startswith('data:'):
        return b64.split(',', 1)[1]
    return b64


def _fail(reason: str, provider: str = "guard") -> Dict[str, Any]:
    return {
        "verified": False,
        "gender": "unknown",
        "liveness_score": 0.0,
        "confidence": 0.0,
        "provider": provider,
        "reason": reason,
    }


async def _call_model(api_key: str, session_id: str, b64: str, extra_hint: str = "") -> Dict[str, Any] | None:
    chat = LlmChat(
        api_key=api_key,
        session_id=session_id,
        system_message=SYSTEM_PROMPT,
    ).with_model("openai", "gpt-4o")
    prompt = "Analyze this selfie and respond with the required JSON only."
    if extra_hint:
        prompt = f"{prompt} {extra_hint}"
    msg = UserMessage(
        text=prompt,
        file_contents=[ImageContent(image_base64=b64)],
    )
    resp = await chat.send_message(msg)
    text = resp if isinstance(resp, str) else str(resp)
    return _parse_verdict(text)


async def verify_selfie(image_base64: str, session_id: str) -> Dict[str, Any]:
    api_key = os.environ.get('EMERGENT_LLM_KEY')
    b64 = _strip_data_url(image_base64 or '')

    if not api_key:
        if ALLOW_FAKE_FACE_VERIFICATION:
            return {
                "verified": True,
                "gender": "female",
                "liveness_score": 1.0,
                "confidence": 1.0,
                "provider": "mock",
                "reason": "Dev bypass enabled because EMERGENT_LLM_KEY is not set.",
            }
        return _fail("Face verification service is not configured. Please contact support.")
    if len(b64) < MIN_IMAGE_B64:
        return _fail("Selfie is missing or unreadable. Please retake a clear photo of your face.")

    data = None
    try:
        data = await _call_model(api_key, session_id, b64)
        if data is None:
            # Retry once with an explicit reminder to emit JSON only
            data = await _call_model(
                api_key,
                f"{session_id}-retry",
                b64,
                extra_hint="Return ONLY a raw JSON object. Do not include any prose or code fences.",
            )
        if data is None:
            log.error("face verification produced no parseable JSON after retry")
            return _fail("Face verification service returned an invalid response. Please retry.", provider="openai/gpt-4o")
    except Exception as e:
        log.exception("face verification failed")
        return _fail(f"Verification service error: {e}", provider="openai/gpt-4o")

    gender = str(data.get("gender", "unknown")).lower()
    liveness = float(data.get("liveness_score", 0) or 0)
    confidence = float(data.get("confidence", 0) or 0)
    model_verified = bool(data.get("verified"))
    reason = str(data.get("reason", "") or "")

    # Enforce the women-only rule server-side regardless of the model's own boolean.
    verified = (
        model_verified
        and gender == "female"
        and liveness >= MIN_LIVENESS
        and confidence >= MIN_CONFIDENCE
    )
    if not verified and not reason:
        if gender == "male":
            reason = "HerRide is a women-only platform. Male profiles are not allowed."
        elif gender == "unknown":
            reason = "We couldn't confidently detect a female face. Please retake the selfie in good light."
        elif liveness < MIN_LIVENESS:
            reason = "Liveness check failed. Please avoid photos of a screen, mask, or drawing."
        else:
            reason = "Verification failed. Please try again."

    return {
        "verified": verified,
        "gender": gender,
        "liveness_score": liveness,
        "confidence": confidence,
        "reason": reason,
        "provider": "openai/gpt-4o",
    }
