"""HerRide backend API tests - covers auth, rides, wallet, sos, admin"""
import os
import time
import random
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://womenbike-taxi.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"
OTP = "123456"

# 100x100 dummy base64 (>50 chars)
DUMMY_B64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=" * 3

def _phone():
    return f"+9199999{random.randint(10000, 99999)}"

@pytest.fixture(scope="module")
def s():
    return requests.Session()

@pytest.fixture(scope="module")
def customer(s):
    p = _phone()
    r = s.post(f"{API}/auth/send-otp", json={"phone": p}); assert r.status_code == 200
    r = s.post(f"{API}/auth/verify-otp", json={"phone": p, "otp": OTP}); assert r.status_code == 200
    assert r.json()["exists"] is False
    r = s.post(f"{API}/auth/register", json={
        "phone": p, "otp": OTP, "name": "TEST_Priya", "email": "test_priya@example.com",
        "role": "customer", "selfie_base64": DUMMY_B64,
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
        "selfie_base64": DUMMY_B64,
        "gov_id_base64": DUMMY_B64, "license_base64": DUMMY_B64, "bike_doc_base64": DUMMY_B64,
        "police_verified": True,
    })
    assert r.status_code == 200, r.text
    data = r.json()
    return {"token": data["token"], "user": data["user"], "phone": p}

def H(token): return {"Authorization": f"Bearer {token}"}

# ===== Health =====
def test_health(s):
    r = s.get(f"{API}/")
    assert r.status_code == 200
    assert "HerRide" in r.json()["message"]

# ===== Auth =====
def test_send_otp_returns_dev_otp(s):
    r = s.post(f"{API}/auth/send-otp", json={"phone": _phone()})
    assert r.status_code == 200
    assert r.json()["dev_otp"] == OTP

def test_verify_otp_wrong(s):
    r = s.post(f"{API}/auth/verify-otp", json={"phone": _phone(), "otp": "000000"})
    assert r.status_code == 400

def test_verify_otp_new_phone_exists_false(s):
    r = s.post(f"{API}/auth/verify-otp", json={"phone": _phone(), "otp": OTP})
    assert r.status_code == 200
    assert r.json()["exists"] is False

def test_customer_registered(customer):
    u = customer["user"]
    assert u["role"] == "customer"
    assert u["gender"] == "female"
    assert u["face_verification"]["verified"] is True

def test_rider_registered_with_docs(rider):
    u = rider["user"]
    assert u["role"] == "rider"
    v = u["rider"]["verifications"]
    assert v["gov_id"]["verified"] and v["license"]["verified"] and v["bike_docs"]["verified"] and v["police"]["verified"]
    assert u["rider"]["verification_status"] == "verified"

def test_auth_me(s, customer):
    r = s.get(f"{API}/auth/me", headers=H(customer["token"]))
    assert r.status_code == 200
    assert r.json()["id"] == customer["user"]["id"]

def test_duplicate_phone_rejected(s, customer):
    r = s.post(f"{API}/auth/register", json={
        "phone": customer["phone"], "otp": OTP, "name": "dup",
        "role": "customer", "selfie_base64": DUMMY_B64,
    })
    assert r.status_code == 400

# ===== Rides =====
PICKUP = {"lat": 12.9716, "lng": 77.5946, "label": "MG Road"}
DROP = {"lat": 12.9352, "lng": 77.6245, "label": "Koramangala"}

def test_estimate(s, customer):
    r = s.post(f"{API}/rides/estimate", json={"pickup": PICKUP, "drop": DROP}, headers=H(customer["token"]))
    assert r.status_code == 200
    j = r.json()
    assert "moto" in j and "moto_plus" in j
    assert j["moto"]["fare"] > 0
    assert j["moto_plus"]["fare"] > j["moto"]["fare"]
    assert j["moto"]["distance_km"] > 0 and j["moto"]["duration_min"] > 0

def test_full_ride_lifecycle(s, customer, rider):
    # wallets before
    w_c_before = s.get(f"{API}/wallet", headers=H(customer["token"])).json()["wallet"]["balance"]
    w_r_before = s.get(f"{API}/wallet", headers=H(rider["token"])).json()["wallet"]["balance"]

    # book
    r = s.post(f"{API}/rides/book", json={"pickup": PICKUP, "drop": DROP, "ride_type": "moto"}, headers=H(customer["token"]))
    assert r.status_code == 200, r.text
    ride = r.json()
    ride_id = ride["id"]
    fare = ride["fare"]
    assert ride["status"] == "searching"

    # rider must be online-ish; check pending
    r = s.get(f"{API}/rides/pending", headers=H(rider["token"]))
    assert r.status_code == 200
    assert any(p["id"] == ride_id for p in r.json())

    # accept
    r = s.post(f"{API}/rides/{ride_id}/accept", headers=H(rider["token"]))
    assert r.status_code == 200
    assert r.json()["status"] == "accepted"
    assert r.json()["rider_id"] == rider["user"]["id"]

    # start
    r = s.post(f"{API}/rides/{ride_id}/start", headers=H(rider["token"]))
    assert r.status_code == 200
    assert r.json()["status"] == "in_progress"

    # complete
    r = s.post(f"{API}/rides/{ride_id}/complete", headers=H(rider["token"]))
    assert r.status_code == 200
    assert r.json()["status"] == "completed"

    # wallet deltas
    w_c_after = s.get(f"{API}/wallet", headers=H(customer["token"])).json()["wallet"]["balance"]
    w_r_after = s.get(f"{API}/wallet", headers=H(rider["token"])).json()["wallet"]["balance"]
    assert round(w_c_after, 2) == round(w_c_before - fare, 2)
    assert round(w_r_after, 2) == round(w_r_before + fare * 0.8, 2)

    # rate
    r = s.post(f"{API}/rides/{ride_id}/rate", json={"stars": 5, "comment": "great"}, headers=H(customer["token"]))
    assert r.status_code == 200 and r.json()["success"] is True

def test_cancel_ride(s, customer):
    r = s.post(f"{API}/rides/book", json={"pickup": PICKUP, "drop": DROP}, headers=H(customer["token"]))
    rid = r.json()["id"]
    r = s.post(f"{API}/rides/{rid}/cancel", json={"reason": "changed my mind"}, headers=H(customer["token"]))
    assert r.status_code == 200 and r.json()["status"] == "cancelled"

# ===== Rider status/earnings =====
def test_rider_toggle_status(s, rider):
    r = s.post(f"{API}/riders/status", json={"online": True, "location": {"lat": 12.97, "lng": 77.59}}, headers=H(rider["token"]))
    assert r.status_code == 200 and r.json()["online"] is True
    r = s.post(f"{API}/riders/status", json={"online": False}, headers=H(rider["token"]))
    assert r.status_code == 200 and r.json()["online"] is False

def test_rider_earnings(s, rider):
    r = s.get(f"{API}/riders/earnings", headers=H(rider["token"]))
    assert r.status_code == 200
    j = r.json()
    for k in ("today", "week", "total", "rides_completed", "recent"):
        assert k in j
    assert j["total"] >= 0

# ===== Wallet =====
def test_wallet_topup(s, customer):
    before = s.get(f"{API}/wallet", headers=H(customer["token"])).json()["wallet"]["balance"]
    r = s.post(f"{API}/wallet/topup", json={"amount": 100.0}, headers=H(customer["token"]))
    assert r.status_code == 200
    after = s.get(f"{API}/wallet", headers=H(customer["token"]))
    assert after.status_code == 200
    j = after.json()
    assert round(j["wallet"]["balance"], 2) == round(before + 100.0, 2)
    assert any(t["type"] == "topup" and t["amount"] == 100.0 for t in j["transactions"])

# ===== SOS =====
def test_sos_create(s, customer):
    r = s.post(f"{API}/sos", json={"message": "TEST_help", "location": {"lat": 12.97, "lng": 77.59}}, headers=H(customer["token"]))
    assert r.status_code == 200
    assert r.json()["status"] == "active"
    assert r.json()["message"] == "TEST_help"

# ===== Admin =====
def test_admin_stats(s):
    r = s.get(f"{API}/admin/stats")
    assert r.status_code == 200
    j = r.json()
    for k in ("customers", "riders", "total_rides", "completed_rides", "active_rides", "revenue"):
        assert k in j

def test_admin_users(s):
    r = s.get(f"{API}/admin/users")
    assert r.status_code == 200
    assert isinstance(r.json(), list)
    r = s.get(f"{API}/admin/users?role=rider")
    assert r.status_code == 200
    assert all(u["role"] == "rider" for u in r.json())

def test_admin_rides(s):
    r = s.get(f"{API}/admin/rides")
    assert r.status_code == 200
    assert isinstance(r.json(), list)

def test_admin_sos(s):
    r = s.get(f"{API}/admin/sos")
    assert r.status_code == 200
    assert isinstance(r.json(), list)
