"""HerRide backend API tests - covers auth, rides, wallet, sos, admin (JWT)"""
import os
import random
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://womenbike-taxi.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"
OTP = "123456"

ADMIN_EMAIL = "admin@herride.app"
ADMIN_PASSWORD = "HerRide@2026!"

# stub selfie: data-url header + 100 chars dummy → post-decode len < 200 → mock branch
STUB_SELFIE = "data:image/jpeg;base64," + ("A" * 100)


def _phone():
    return f"+9199999{random.randint(10000, 99999)}"


def H(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def s():
    return requests.Session()


@pytest.fixture(scope="module")
def customer(s):
    p = _phone()
    r = s.post(f"{API}/auth/send-otp", json={"phone": p}); assert r.status_code == 200
    r = s.post(f"{API}/auth/verify-otp", json={"phone": p, "otp": OTP}); assert r.status_code == 200
    r = s.post(f"{API}/auth/register", json={
        "phone": p, "otp": OTP, "name": "TEST_Priya",
        "role": "customer", "selfie_base64": STUB_SELFIE,
    })
    assert r.status_code == 200, r.text
    data = r.json()
    return {"token": data["token"], "user": data["user"], "phone": p}


@pytest.fixture(scope="module")
def rider(s):
    p = _phone()
    s.post(f"{API}/auth/send-otp", json={"phone": p})
    r = s.post(f"{API}/auth/register", json={
        "phone": p, "otp": OTP, "name": "TEST_Anjali", "role": "rider",
        "selfie_base64": STUB_SELFIE,
        "gov_id_base64": STUB_SELFIE, "license_base64": STUB_SELFIE, "bike_doc_base64": STUB_SELFIE,
        "police_verified": True,
    })
    assert r.status_code == 200, r.text
    data = r.json()
    return {"token": data["token"], "user": data["user"], "phone": p}


@pytest.fixture(scope="module")
def admin_token(s):
    r = s.post(f"{API}/admin/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    return r.json()["token"]


# ===== Health =====
def test_health(s):
    r = s.get(f"{API}/")
    assert r.status_code == 200
    assert "HerRide" in r.json()["message"]


# ===== Auth =====
def test_send_otp_returns_dev_otp(s):
    """Twilio env empty → mock OTP 123456 in dev_otp"""
    r = s.post(f"{API}/auth/send-otp", json={"phone": _phone()})
    assert r.status_code == 200
    assert r.json()["dev_otp"] == OTP


def test_register_rejects_short_selfie(s):
    """selfie_base64 < 50 chars → 400"""
    p = _phone()
    s.post(f"{API}/auth/send-otp", json={"phone": p})
    r = s.post(f"{API}/auth/register", json={
        "phone": p, "otp": OTP, "name": "TEST_short", "role": "customer",
        "selfie_base64": "tiny",
    })
    assert r.status_code == 400, r.text


def test_register_stub_selfie_mock_verified(customer):
    """Stub selfie (>=50 chars, decoded < 200 chars) uses mock verifier → success + provider=mock + female"""
    u = customer["user"]
    assert u["role"] == "customer"
    assert u["gender"] == "female"
    fv = u.get("face_verification") or {}
    assert fv.get("verified") is True
    assert fv.get("provider") == "mock"


def test_auth_me(s, customer):
    r = s.get(f"{API}/auth/me", headers=H(customer["token"]))
    assert r.status_code == 200
    assert r.json()["id"] == customer["user"]["id"]


# ===== Admin login =====
def test_admin_login_success(s):
    r = s.post(f"{API}/admin/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200
    j = r.json()
    assert isinstance(j.get("token"), str) and len(j["token"]) > 20
    assert j.get("email") == ADMIN_EMAIL


def test_admin_login_wrong_password(s):
    r = s.post(f"{API}/admin/login", json={"email": ADMIN_EMAIL, "password": "wrong-pass"})
    assert r.status_code == 401


def test_admin_login_wrong_email(s):
    r = s.post(f"{API}/admin/login", json={"email": "nobody@herride.app", "password": ADMIN_PASSWORD})
    assert r.status_code == 401


# ===== Admin endpoints auth matrix =====
ADMIN_ENDPOINTS = ["/admin/stats", "/admin/users", "/admin/rides", "/admin/sos"]


@pytest.mark.parametrize("path", ADMIN_ENDPOINTS)
def test_admin_endpoints_no_token(s, path):
    r = s.get(f"{API}{path}")
    assert r.status_code in (401, 403), f"{path} without token → {r.status_code}"


@pytest.mark.parametrize("path", ADMIN_ENDPOINTS)
def test_admin_endpoints_garbage_token(s, path):
    r = s.get(f"{API}{path}", headers=H("garbage.token.xxx"))
    assert r.status_code == 401, f"{path} garbage → {r.status_code}"


@pytest.mark.parametrize("path", ADMIN_ENDPOINTS)
def test_admin_endpoints_customer_token_forbidden(s, path, customer):
    r = s.get(f"{API}{path}", headers=H(customer["token"]))
    assert r.status_code == 403, f"{path} customer token → {r.status_code}"


@pytest.mark.parametrize("path", ADMIN_ENDPOINTS)
def test_admin_endpoints_admin_token_ok(s, path, admin_token):
    r = s.get(f"{API}{path}", headers=H(admin_token))
    assert r.status_code == 200, f"{path} admin token → {r.status_code} :: {r.text}"


def test_admin_stats_shape(s, admin_token):
    r = s.get(f"{API}/admin/stats", headers=H(admin_token))
    assert r.status_code == 200
    j = r.json()
    for k in ("customers", "riders", "verified_riders", "online_riders",
              "total_rides", "completed_rides", "active_rides", "active_sos", "revenue"):
        assert k in j, f"missing key {k}"
    assert j["customers"] >= 1  # at least our test customer


def test_admin_users_filter(s, admin_token):
    r = s.get(f"{API}/admin/users?role=rider", headers=H(admin_token))
    assert r.status_code == 200
    users = r.json()
    assert isinstance(users, list)
    assert all(u["role"] == "rider" for u in users)


def test_admin_rides_and_sos(s, admin_token):
    for path in ("/admin/rides", "/admin/sos"):
        r = s.get(f"{API}{path}", headers=H(admin_token))
        assert r.status_code == 200
        assert isinstance(r.json(), list)


# ===== Existing critical flows (smoke, since iterations 1-2 verified full lifecycle) =====
PICKUP = {"lat": 12.9716, "lng": 77.5946, "label": "MG Road"}
DROP = {"lat": 12.9352, "lng": 77.6245, "label": "Koramangala"}


def test_estimate(s, customer):
    r = s.post(f"{API}/rides/estimate", json={"pickup": PICKUP, "drop": DROP}, headers=H(customer["token"]))
    assert r.status_code == 200
    j = r.json()
    assert j["moto"]["fare"] > 0 and j["moto_plus"]["fare"] > j["moto"]["fare"]


def test_book_and_cancel(s, customer):
    r = s.post(f"{API}/rides/book", json={"pickup": PICKUP, "drop": DROP, "ride_type": "moto"}, headers=H(customer["token"]))
    assert r.status_code == 200
    rid = r.json()["id"]
    r = s.post(f"{API}/rides/{rid}/cancel", json={"reason": "test"}, headers=H(customer["token"]))
    assert r.status_code == 200 and r.json()["status"] == "cancelled"


def test_sos_create(s, customer):
    r = s.post(f"{API}/sos", json={"message": "TEST_help", "location": {"lat": 12.97, "lng": 77.59}}, headers=H(customer["token"]))
    assert r.status_code == 200
    assert r.json()["status"] == "active"


def test_rider_registered_verified(rider):
    u = rider["user"]
    assert u["role"] == "rider"
    assert u["rider"]["verification_status"] == "verified"
