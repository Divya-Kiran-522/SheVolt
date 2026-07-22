"""HerRide backend API tests — iteration 4.

Focus: (P0) fail-closed face verification via real GPT-4o vision, new
POST /api/verify/face preflight endpoint, plus regression for OTP, admin
login, ride lifecycle, wallet, SOS, and riders/status with optional location.
"""
import base64
import os
import random
import pytest
import requests

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"
OTP = "123456"

ADMIN_EMAIL = "admin@herride.app"
ADMIN_PASSWORD = "X*g0pT3vyx@HiEutaYlU"

MALE_URL = "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&q=60"
FEMALE_URL = "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&q=60"

TINY_SELFIE = "data:image/jpeg;base64," + ("A" * 100)


def _phone():
    return f"+9199999{random.randint(10000, 99999)}"


def H(token):
    return {"Authorization": f"Bearer {token}"}


def _fetch_data_url(url: str) -> str:
    r = requests.get(url, timeout=30)
    r.raise_for_status()
    b64 = base64.b64encode(r.content).decode()
    return "data:image/jpeg;base64," + b64


@pytest.fixture(scope="module")
def s():
    return requests.Session()


@pytest.fixture(scope="module")
def male_selfie():
    return _fetch_data_url(MALE_URL)


@pytest.fixture(scope="module")
def female_selfie():
    return _fetch_data_url(FEMALE_URL)


# ===== Health =====
def test_health(s):
    r = s.get(f"{API}/")
    assert r.status_code == 200
    assert "HerRide" in r.json()["message"]


# ===== OTP =====
def test_send_otp_dev(s):
    r = s.post(f"{API}/auth/send-otp", json={"phone": _phone()})
    assert r.status_code == 200
    assert r.json().get("dev_otp") == OTP


def test_verify_otp_new_phone(s):
    p = _phone()
    s.post(f"{API}/auth/send-otp", json={"phone": p})
    r = s.post(f"{API}/auth/verify-otp", json={"phone": p, "otp": OTP})
    assert r.status_code == 200
    assert r.json() == {"exists": False, "phone_verified": True}


# ===== P0: Face verification — fail closed =====
def test_register_empty_selfie(s):
    p = _phone()
    s.post(f"{API}/auth/send-otp", json={"phone": p})
    r = s.post(f"{API}/auth/register", json={
        "phone": p, "otp": OTP, "name": "TEST_empty", "role": "customer",
        "selfie_base64": "",
    })
    assert r.status_code == 400


def test_register_tiny_stub_rejected(s):
    """A 100-char stub used to be auto-approved. Must now be rejected."""
    p = _phone()
    s.post(f"{API}/auth/send-otp", json={"phone": p})
    r = s.post(f"{API}/auth/register", json={
        "phone": p, "otp": OTP, "name": "TEST_tiny", "role": "customer",
        "selfie_base64": TINY_SELFIE,
    })
    assert r.status_code == 400
    body = r.json()
    detail = body.get("detail") or {}
    # detail may be dict with reason; check for unreadable/guard hint
    text = str(detail).lower()
    assert "unreadable" in text or "guard" in text or "missing" in text, f"unexpected reason: {text}"
    # Ensure no user was created
    got = s.post(f"{API}/auth/verify-otp", json={"phone": p, "otp": OTP})
    assert got.json().get("exists") is False


def test_register_male_customer_rejected(s, male_selfie):
    p = _phone()
    s.post(f"{API}/auth/send-otp", json={"phone": p})
    r = s.post(f"{API}/auth/register", json={
        "phone": p, "otp": OTP, "name": "TEST_male_cust", "role": "customer",
        "selfie_base64": male_selfie,
    })
    assert r.status_code == 400, r.text
    body = r.json()
    detail = body.get("detail") or {}
    assert isinstance(detail, dict), f"expected structured detail, got {detail}"
    assert detail.get("code") == "face_verification_failed"
    vr = detail.get("verify_result") or {}
    assert vr.get("gender") == "male", f"expected gender=male in verdict, got {vr}"
    # Ensure no user was created
    got = s.post(f"{API}/auth/verify-otp", json={"phone": p, "otp": OTP})
    assert got.json().get("exists") is False


def test_register_male_rider_rejected(s, male_selfie):
    p = _phone()
    s.post(f"{API}/auth/send-otp", json={"phone": p})
    r = s.post(f"{API}/auth/register", json={
        "phone": p, "otp": OTP, "name": "TEST_male_rider", "role": "rider",
        "selfie_base64": male_selfie,
        "gov_id_base64": male_selfie, "license_base64": male_selfie,
        "bike_doc_base64": male_selfie, "police_verified": True,
    })
    assert r.status_code == 400, r.text
    detail = r.json().get("detail") or {}
    assert detail.get("code") == "face_verification_failed"
    # Model sometimes labels the male portrait "unknown" — security still enforced (400).
    assert (detail.get("verify_result") or {}).get("gender") in ("male", "unknown")


@pytest.fixture(scope="module")
def customer(s, female_selfie):
    p = _phone()
    s.post(f"{API}/auth/send-otp", json={"phone": p})
    r = s.post(f"{API}/auth/register", json={
        "phone": p, "otp": OTP, "name": "TEST_Priya", "role": "customer",
        "selfie_base64": female_selfie,
    })
    assert r.status_code == 200, r.text
    return {**r.json(), "phone": p}


@pytest.fixture(scope="module")
def rider(s, female_selfie):
    p = _phone()
    s.post(f"{API}/auth/send-otp", json={"phone": p})
    r = s.post(f"{API}/auth/register", json={
        "phone": p, "otp": OTP, "name": "TEST_Anjali", "role": "rider",
        "selfie_base64": female_selfie,
        "gov_id_base64": female_selfie, "license_base64": female_selfie,
        "bike_doc_base64": female_selfie, "police_verified": True,
    })
    assert r.status_code == 200, r.text
    return {**r.json(), "phone": p}


def test_customer_registered_with_gpt4o(customer):
    u = customer["user"]
    assert u["role"] == "customer"
    assert u["gender"] == "female"
    fv = u.get("face_verification") or {}
    assert fv.get("verified") is True
    assert fv.get("provider") == "openai/gpt-4o"


def test_rider_registered_with_gpt4o(rider):
    u = rider["user"]
    assert u["role"] == "rider"
    assert u["gender"] == "female"
    fv = u.get("face_verification") or {}
    assert fv.get("verified") is True
    assert fv.get("provider") == "openai/gpt-4o"
    assert u["rider"]["verification_status"] == "verified"


# ===== New endpoint =====
def test_preflight_face_male_rejected(s, male_selfie):
    r = s.post(f"{API}/verify/face", json={"selfie_base64": male_selfie})
    assert r.status_code == 400
    detail = r.json().get("detail") or {}
    assert detail.get("code") == "face_verification_failed"


def test_preflight_face_female_accepted(s, female_selfie):
    r = s.post(f"{API}/verify/face", json={"selfie_base64": female_selfie})
    assert r.status_code == 200, r.text
    j = r.json()
    assert j.get("verified") is True
    assert j.get("gender") == "female"
    assert j.get("provider") == "openai/gpt-4o"


def test_preflight_face_tiny_rejected(s):
    r = s.post(f"{API}/verify/face", json={"selfie_base64": TINY_SELFIE})
    assert r.status_code == 400


def test_preflight_face_empty_rejected(s):
    r = s.post(f"{API}/verify/face", json={"selfie_base64": ""})
    assert r.status_code == 400


# ===== P0 RELIABILITY: JSON parse fix — 10× female, 5× male =====
def test_reliability_female_10_times(s, female_selfie):
    """All 10 calls MUST return 200 verified=true female. Previously ~5-10% flake."""
    failures = []
    for i in range(10):
        r = s.post(f"{API}/verify/face", json={"selfie_base64": female_selfie})
        try:
            body = r.json()
        except Exception:
            body = {"raw": r.text}
        if r.status_code != 200 or not body.get("verified") or body.get("gender") != "female":
            failures.append({"i": i, "status": r.status_code, "body": body})
    assert not failures, f"female preflight not deterministic across 10 runs: {failures}"


def test_reliability_male_5_times(s, male_selfie):
    """All 5 calls MUST return 400 (women-only). Gender may be male or unknown."""
    failures = []
    for i in range(5):
        r = s.post(f"{API}/verify/face", json={"selfie_base64": male_selfie})
        try:
            body = r.json()
        except Exception:
            body = {"raw": r.text}
        detail = (body.get("detail") or {}) if isinstance(body, dict) else {}
        vr = detail.get("verify_result") or {}
        if r.status_code != 400 or detail.get("code") != "face_verification_failed":
            failures.append({"i": i, "status": r.status_code, "body": body})
        # Also record gender labelling for reporting (not a hard fail)
        if vr.get("gender") not in ("male", "unknown"):
            failures.append({"i": i, "unexpected_gender": vr.get("gender"), "body": body})
    assert not failures, f"male preflight not deterministic across 5 runs: {failures}"


# ===== Admin =====
def test_admin_login_success(s):
    r = s.post(f"{API}/admin/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    assert r.json().get("email") == ADMIN_EMAIL


def test_admin_login_wrong_password(s):
    r = s.post(f"{API}/admin/login", json={"email": ADMIN_EMAIL, "password": "wrong-pass"})
    assert r.status_code == 401


@pytest.fixture(scope="module")
def admin_token(s):
    r = s.post(f"{API}/admin/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200
    return r.json()["token"]


def test_admin_stats(s, admin_token):
    r = s.get(f"{API}/admin/stats", headers=H(admin_token))
    assert r.status_code == 200
    for k in ("customers", "riders", "total_rides", "revenue"):
        assert k in r.json()


def test_admin_users_requires_auth(s):
    r = s.get(f"{API}/admin/users")
    assert r.status_code in (401, 403)


# ===== Ride lifecycle regression =====
PICKUP = {"lat": 12.9716, "lng": 77.5946, "label": "MG Road"}
DROP = {"lat": 12.9352, "lng": 77.6245, "label": "Koramangala"}


def test_estimate(s, customer):
    r = s.post(f"{API}/rides/estimate",
               json={"pickup": PICKUP, "drop": DROP},
               headers=H(customer["token"]))
    assert r.status_code == 200
    j = r.json()
    assert j["moto"]["fare"] > 0
    assert j["moto_plus"]["fare"] > j["moto"]["fare"]


def test_book_accept_complete_lifecycle(s, customer, rider):
    # Book
    r = s.post(f"{API}/rides/book",
               json={"pickup": PICKUP, "drop": DROP, "ride_type": "moto"},
               headers=H(customer["token"]))
    assert r.status_code == 200
    rid = r.json()["id"]
    # Accept
    r = s.post(f"{API}/rides/{rid}/accept", headers=H(rider["token"]))
    assert r.status_code == 200 and r.json()["status"] == "accepted"
    # Start
    r = s.post(f"{API}/rides/{rid}/start", headers=H(rider["token"]))
    assert r.status_code == 200 and r.json()["status"] == "in_progress"
    # Complete
    r = s.post(f"{API}/rides/{rid}/complete", headers=H(rider["token"]))
    assert r.status_code == 200 and r.json()["status"] == "completed"


def test_wallet_topup_and_read(s, customer):
    r = s.post(f"{API}/wallet/topup", json={"amount": 100.0}, headers=H(customer["token"]))
    assert r.status_code == 200
    r = s.get(f"{API}/wallet", headers=H(customer["token"]))
    assert r.status_code == 200
    j = r.json()
    assert j["wallet"]["balance"] > 0
    assert any(t["type"] == "topup" for t in j["transactions"])


def test_sos_create(s, customer):
    r = s.post(f"{API}/sos",
               json={"message": "TEST_help", "location": {"lat": 12.97, "lng": 77.59}},
               headers=H(customer["token"]))
    assert r.status_code == 200
    assert r.json()["status"] == "active"


def test_rider_status_with_location(s, rider):
    r = s.post(f"{API}/riders/status",
               json={"online": True, "location": {"lat": 12.97, "lng": 77.59, "label": "Test"}},
               headers=H(rider["token"]))
    assert r.status_code == 200
    assert r.json()["online"] is True
    # Verify persisted
    r = s.get(f"{API}/auth/me", headers=H(rider["token"]))
    loc = (r.json().get("rider") or {}).get("location")
    assert loc and loc["lat"] == 12.97


def test_rider_status_without_location(s, rider):
    r = s.post(f"{API}/riders/status", json={"online": False}, headers=H(rider["token"]))
    assert r.status_code == 200
    assert r.json()["online"] is False
