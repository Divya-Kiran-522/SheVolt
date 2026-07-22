"""Twilio Verify OTP integration. Falls back to mock OTP (123456) when Twilio env vars are missing."""
import os
import logging
import requests
from requests.auth import HTTPBasicAuth
from typing import Tuple

log = logging.getLogger(__name__)

MOCK_OTP = "123456"


def _cfg() -> Tuple[str, str, str]:
    return (
        os.environ.get('TWILIO_ACCOUNT_SID', '').strip(),
        os.environ.get('TWILIO_AUTH_TOKEN', '').strip(),
        os.environ.get('TWILIO_VERIFY_SERVICE_SID', '').strip(),
    )


def is_configured() -> bool:
    sid, tok, svc = _cfg()
    return bool(sid and tok and svc)


def send_otp(phone: str) -> dict:
    """Send an OTP. Returns dict with keys: mode, dev_otp (if mock)."""
    sid, tok, svc = _cfg()
    if not (sid and tok and svc):
        return {"mode": "mock", "dev_otp": MOCK_OTP, "message": "OTP sent (dev mode)"}
    try:
        r = requests.post(
            f"https://verify.twilio.com/v2/Services/{svc}/Verifications",
            auth=HTTPBasicAuth(sid, tok),
            data={"To": phone, "Channel": "sms"},
            timeout=15,
        )
        if r.status_code >= 400:
            log.error("Twilio send failed %s %s", r.status_code, r.text)
            raise RuntimeError(f"Twilio send failed: {r.text}")
        return {"mode": "twilio", "status": r.json().get("status", "pending")}
    except requests.RequestException as e:
        log.exception("Twilio send exception")
        raise RuntimeError(f"Twilio request error: {e}")


def verify_otp(phone: str, code: str) -> bool:
    sid, tok, svc = _cfg()
    if not (sid and tok and svc):
        return code == MOCK_OTP
    try:
        r = requests.post(
            f"https://verify.twilio.com/v2/Services/{svc}/VerificationCheck",
            auth=HTTPBasicAuth(sid, tok),
            data={"To": phone, "Code": code},
            timeout=15,
        )
        if r.status_code >= 400:
            log.error("Twilio check failed %s %s", r.status_code, r.text)
            return False
        return r.json().get("status") == "approved"
    except requests.RequestException:
        log.exception("Twilio verify exception")
        return False
