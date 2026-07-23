from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import math
import random
import bcrypt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from services import otp_service, face_verify


def _env(key: str, default: Optional[str] = None, required: bool = False) -> str:
    value = os.environ.get(key, default)
    if required and not value:
        raise RuntimeError(
            f"Missing required environment variable '{key}'. "
            f"Create a .env file or export {key} before running the backend."
        )
    return value or ""

mongo_url = _env('MONGO_URL', 'mongodb://127.0.0.1:27017')
client = AsyncIOMotorClient(mongo_url)
db = client[_env('DB_NAME', 'herride')]

JWT_SECRET = os.environ.get('JWT_SECRET', 'herride-dev-secret-change-in-prod')
JWT_ALG = 'HS256'
JWT_EXPIRE_DAYS = 30

ADMIN_EMAIL = os.environ.get('ADMIN_EMAIL', 'admin@herride.app').lower()
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', 'HerRide@2026!')

app = FastAPI(title="HerRide API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ================= Utils =================
def now_utc():
    return datetime.now(timezone.utc)

def iso(dt: datetime) -> str:
    return dt.isoformat()

def make_token(user_id: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "role": role,
        "exp": now_utc() + timedelta(days=JWT_EXPIRE_DAYS),
        "iat": now_utc(),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)

async def get_current_user(cred: Optional[HTTPAuthorizationCredentials] = Depends(security)):
    if not cred:
        raise HTTPException(status_code=401, detail="Missing token")
    try:
        payload = jwt.decode(cred.credentials, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

def haversine_km(lat1, lon1, lat2, lon2):
    R = 6371
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lon2 - lon1)
    a = math.sin(dphi/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dlmb/2)**2
    return 2 * R * math.asin(math.sqrt(a))


# ================= Models =================
class SendOtpReq(BaseModel):
    phone: str

class VerifyOtpReq(BaseModel):
    phone: str
    otp: str

class RegisterReq(BaseModel):
    phone: str
    otp: str
    name: str
    email: Optional[EmailStr] = None
    role: Literal["customer", "rider"]
    selfie_base64: str
    # Rider optional docs (mocked, base64)
    gov_id_base64: Optional[str] = None
    license_base64: Optional[str] = None
    bike_doc_base64: Optional[str] = None
    police_verified: Optional[bool] = None

class LatLng(BaseModel):
    lat: float
    lng: float
    label: Optional[str] = None

class EstimateReq(BaseModel):
    pickup: LatLng
    drop: LatLng

class BookReq(BaseModel):
    pickup: LatLng
    drop: LatLng
    ride_type: Literal["moto", "moto_plus"] = "moto"
    scheduled_at: Optional[str] = None

class RideAction(BaseModel):
    reason: Optional[str] = None

class RateReq(BaseModel):
    stars: int
    comment: Optional[str] = None

class OnlineToggleReq(BaseModel):
    online: bool
    location: Optional[LatLng] = None

class TopupReq(BaseModel):
    amount: float

class SosReq(BaseModel):
    ride_id: Optional[str] = None
    location: Optional[LatLng] = None
    message: Optional[str] = None


# ================= Auth =================
@api_router.post("/auth/send-otp")
async def send_otp(req: SendOtpReq):
    try:
        result = otp_service.send_otp(req.phone)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))
    await db.otp_log.insert_one({
        "id": str(uuid.uuid4()),
        "phone": req.phone,
        "mode": result.get("mode"),
        "created_at": iso(now_utc()),
    })
    resp = {"success": True, "message": "OTP sent", "mode": result["mode"]}
    if result["mode"] == "mock":
        resp["dev_otp"] = result["dev_otp"]
    return resp

@api_router.post("/auth/verify-otp")
async def verify_otp(req: VerifyOtpReq):
    if not otp_service.verify_otp(req.phone, req.otp):
        raise HTTPException(status_code=400, detail="Invalid OTP")
    user = await db.users.find_one({"phone": req.phone}, {"_id": 0})
    if user:
        token = make_token(user["id"], user["role"])
        return {"exists": True, "token": token, "user": user}
    return {"exists": False, "phone_verified": True}

@api_router.post("/auth/register")
async def register(req: RegisterReq):
    if not otp_service.verify_otp(req.phone, req.otp):
        raise HTTPException(status_code=400, detail="Invalid OTP")
    existing = await db.users.find_one({"phone": req.phone})
    if existing:
        raise HTTPException(status_code=400, detail="Account already exists for this phone")
    if not req.selfie_base64 or len(req.selfie_base64) < 50:
        raise HTTPException(status_code=400, detail="Selfie required for face verification")

    # Real AI face + gender + liveness verification (Emergent LLM / GPT-4o vision)
    verify_result = await face_verify.verify_selfie(req.selfie_base64, session_id=f"register-{req.phone}")
    if not verify_result.get("verified") or verify_result.get("gender") != "female":
        raise HTTPException(status_code=400, detail={
            "code": "face_verification_failed",
            "message": verify_result.get("reason") or "Face verification failed. HerRide is a women-only platform.",
            "verify_result": verify_result,
        })
    face_verification = {**verify_result, "verified_at": iso(now_utc())}

    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "phone": req.phone,
        "name": req.name,
        "email": req.email,
        "role": req.role,
        "gender": face_verification.get("gender", "female"),
        "face_verification": face_verification,
        "created_at": iso(now_utc()),
        "profile_photo": req.selfie_base64[:200000],  # store trimmed if huge
        "status": "active",
    }

    if req.role == "rider":
        user["rider"] = {
            "online": False,
            "location": None,
            "rating_avg": 5.0,
            "total_rides": 0,
            "verifications": {
                "gov_id": {"verified": bool(req.gov_id_base64), "provider": "mock"},
                "license": {"verified": bool(req.license_base64), "provider": "mock"},
                "bike_docs": {"verified": bool(req.bike_doc_base64), "provider": "mock"},
                "police": {"verified": bool(req.police_verified), "provider": "mock"},
            },
            "verification_status": "verified" if (req.gov_id_base64 and req.license_base64 and req.bike_doc_base64) else "pending",
        }

    await db.users.insert_one(user.copy())
    # Wallet
    await db.wallets.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "balance": 200.0 if req.role == "customer" else 0.0,
        "currency": "INR",
        "created_at": iso(now_utc()),
    })

    user.pop("_id", None)
    token = make_token(user_id, req.role)
    return {"token": token, "user": user}

@api_router.get("/auth/me")
async def me(user = Depends(get_current_user)):
    return user


class VerifyFaceReq(BaseModel):
    selfie_base64: str
    session_id: Optional[str] = None


@api_router.post("/verify/face")
async def preflight_face_verify(req: VerifyFaceReq):
    """Standalone face+gender+liveness check. Returns the raw verdict without registering
    a user. The women-only rule (gender=female + liveness) is applied here too — the
    endpoint responds 400 on failure so the frontend can stop the signup flow early."""
    if not req.selfie_base64 or len(req.selfie_base64) < 50:
        raise HTTPException(status_code=400, detail="Selfie required for face verification")
    result = await face_verify.verify_selfie(req.selfie_base64, session_id=req.session_id or f"preflight-{uuid.uuid4()}")
    if not result.get("verified") or result.get("gender") != "female":
        raise HTTPException(status_code=400, detail={
            "code": "face_verification_failed",
            "message": result.get("reason") or "Face verification failed. HerRide is a women-only platform.",
            "verify_result": result,
        })
    return result


# ================= Rides =================
BASE_FARE = 25.0
PER_KM = 8.0
PER_MIN = 1.5
AVG_SPEED_KMH = 25.0

def calc_fare(pickup: LatLng, drop: LatLng, ride_type: str = "moto"):
    dist_km = max(0.5, haversine_km(pickup.lat, pickup.lng, drop.lat, drop.lng))
    duration_min = (dist_km / AVG_SPEED_KMH) * 60
    fare = BASE_FARE + (dist_km * PER_KM) + (duration_min * PER_MIN)
    if ride_type == "moto_plus":
        fare *= 1.35
    return {
        "distance_km": round(dist_km, 2),
        "duration_min": round(duration_min, 1),
        "fare": round(fare, 2),
        "currency": "INR",
        "ride_type": ride_type,
    }

@api_router.post("/rides/estimate")
async def estimate(req: EstimateReq, user = Depends(get_current_user)):
    return {
        "moto": calc_fare(req.pickup, req.drop, "moto"),
        "moto_plus": calc_fare(req.pickup, req.drop, "moto_plus"),
    }

@api_router.post("/rides/book")
async def book_ride(req: BookReq, user = Depends(get_current_user)):
    if user["role"] != "customer":
        raise HTTPException(status_code=403, detail="Only customers can book rides")
    fare_info = calc_fare(req.pickup, req.drop, req.ride_type)
    ride_id = str(uuid.uuid4())
    otp = str(random.randint(1000, 9999))
    ride = {
        "id": ride_id,
        "customer_id": user["id"],
        "customer_name": user["name"],
        "rider_id": None,
        "pickup": req.pickup.dict(),
        "drop": req.drop.dict(),
        "ride_type": req.ride_type,
        "distance_km": fare_info["distance_km"],
        "duration_min": fare_info["duration_min"],
        "fare": fare_info["fare"],
        "currency": "INR",
        "status": "scheduled" if req.scheduled_at else "searching",
        "scheduled_at": req.scheduled_at,
        "otp": otp,
        "created_at": iso(now_utc()),
        "accepted_at": None,
        "started_at": None,
        "completed_at": None,
        "cancelled_at": None,
        "cancel_reason": None,
        "rating": None,
    }
    await db.rides.insert_one(ride.copy())
    ride.pop("_id", None)
    return ride

@api_router.get("/rides/pending")
async def pending_rides(user = Depends(get_current_user)):
    if user["role"] != "rider":
        raise HTTPException(status_code=403, detail="Riders only")
    # Only show pending requests to riders who are currently online.
    fresh = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    if not (fresh and (fresh.get("rider") or {}).get("online")):
        return []
    # SECURITY: strip `otp` from the pending list — the OTP is a shared secret
    # for the customer↔rider pickup handshake and must only be revealed AFTER acceptance.
    cursor = db.rides.find(
        {"status": "searching"},
        {"_id": 0, "otp": 0},
    ).sort("created_at", -1).limit(20)
    return await cursor.to_list(20)

@api_router.get("/rides/active")
async def active_ride(user = Depends(get_current_user)):
    q = {"customer_id" if user["role"] == "customer" else "rider_id": user["id"],
         "status": {"$in": ["searching", "accepted", "in_progress"]}}
    ride = await db.rides.find_one(q, {"_id": 0}, sort=[("created_at", -1)])
    return ride

@api_router.post("/rides/{ride_id}/accept")
async def accept_ride(ride_id: str, user = Depends(get_current_user)):
    if user["role"] != "rider":
        raise HTTPException(status_code=403, detail="Riders only")
    ride = await db.rides.find_one({"id": ride_id})
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    if ride["status"] != "searching":
        raise HTTPException(status_code=400, detail="Ride no longer available")
    await db.rides.update_one({"id": ride_id}, {"$set": {
        "status": "accepted",
        "rider_id": user["id"],
        "rider_name": user["name"],
        "rider_photo": user.get("profile_photo"),
        "accepted_at": iso(now_utc()),
    }})
    ride = await db.rides.find_one({"id": ride_id}, {"_id": 0})
    return ride

@api_router.post("/rides/{ride_id}/start")
async def start_ride(ride_id: str, user = Depends(get_current_user)):
    ride = await db.rides.find_one({"id": ride_id})
    if not ride or ride.get("rider_id") != user["id"]:
        raise HTTPException(status_code=404, detail="Ride not found")
    await db.rides.update_one({"id": ride_id}, {"$set": {
        "status": "in_progress", "started_at": iso(now_utc())
    }})
    return await db.rides.find_one({"id": ride_id}, {"_id": 0})

@api_router.post("/rides/{ride_id}/complete")
async def complete_ride(ride_id: str, user = Depends(get_current_user)):
    ride = await db.rides.find_one({"id": ride_id})
    if not ride or ride.get("rider_id") != user["id"]:
        raise HTTPException(status_code=404, detail="Ride not found")
    await db.rides.update_one({"id": ride_id}, {"$set": {
        "status": "completed", "completed_at": iso(now_utc())
    }})
    # Credit rider wallet
    await db.wallets.update_one({"user_id": user["id"]}, {"$inc": {"balance": ride["fare"] * 0.8}})
    await db.transactions.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "ride_id": ride_id,
        "type": "earning",
        "amount": round(ride["fare"] * 0.8, 2),
        "created_at": iso(now_utc()),
    })
    # Deduct customer wallet
    await db.wallets.update_one({"user_id": ride["customer_id"]}, {"$inc": {"balance": -ride["fare"]}})
    await db.transactions.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": ride["customer_id"],
        "ride_id": ride_id,
        "type": "ride_payment",
        "amount": -ride["fare"],
        "created_at": iso(now_utc()),
    })
    await db.users.update_one({"id": user["id"]}, {"$inc": {"rider.total_rides": 1}})
    return await db.rides.find_one({"id": ride_id}, {"_id": 0})

@api_router.post("/rides/{ride_id}/cancel")
async def cancel_ride(ride_id: str, req: RideAction, user = Depends(get_current_user)):
    ride = await db.rides.find_one({"id": ride_id})
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    if user["id"] not in (ride.get("customer_id"), ride.get("rider_id")):
        raise HTTPException(status_code=403, detail="Not your ride")
    await db.rides.update_one({"id": ride_id}, {"$set": {
        "status": "cancelled", "cancelled_at": iso(now_utc()), "cancel_reason": req.reason
    }})
    return await db.rides.find_one({"id": ride_id}, {"_id": 0})

@api_router.post("/rides/{ride_id}/rate")
async def rate_ride(ride_id: str, req: RateReq, user = Depends(get_current_user)):
    ride = await db.rides.find_one({"id": ride_id})
    if not ride or ride.get("customer_id") != user["id"]:
        raise HTTPException(status_code=404, detail="Ride not found")
    await db.rides.update_one({"id": ride_id}, {"$set": {
        "rating": {"stars": req.stars, "comment": req.comment, "at": iso(now_utc())}
    }})
    # Update rider avg
    if ride.get("rider_id"):
        rider = await db.users.find_one({"id": ride["rider_id"]})
        if rider:
            old_avg = rider.get("rider", {}).get("rating_avg", 5.0)
            total = rider.get("rider", {}).get("total_rides", 1)
            new_avg = ((old_avg * total) + req.stars) / (total + 1)
            await db.users.update_one({"id": ride["rider_id"]}, {"$set": {"rider.rating_avg": round(new_avg, 2)}})
    return {"success": True}

@api_router.get("/rides/history")
async def ride_history(user = Depends(get_current_user)):
    q = {"customer_id" if user["role"] == "customer" else "rider_id": user["id"]}
    cursor = db.rides.find(q, {"_id": 0}).sort("created_at", -1).limit(100)
    return await cursor.to_list(100)

@api_router.get("/rides/{ride_id}")
async def get_ride(ride_id: str, user = Depends(get_current_user)):
    ride = await db.rides.find_one({"id": ride_id}, {"_id": 0})
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    # Only involved parties see the pickup OTP; strip for everyone else.
    if user["id"] not in (ride.get("customer_id"), ride.get("rider_id")):
        ride.pop("otp", None)
    return ride


# ================= Rider =================
@api_router.post("/riders/status")
async def set_status(req: OnlineToggleReq, user = Depends(get_current_user)):
    if user["role"] != "rider":
        raise HTTPException(status_code=403, detail="Riders only")
    update = {"rider.online": req.online}
    if req.location:
        update["rider.location"] = req.location.dict()
    await db.users.update_one({"id": user["id"]}, {"$set": update})
    return {"success": True, "online": req.online}

@api_router.get("/riders/earnings")
async def earnings(user = Depends(get_current_user)):
    if user["role"] != "rider":
        raise HTTPException(status_code=403, detail="Riders only")
    txns = await db.transactions.find({"user_id": user["id"], "type": "earning"}, {"_id": 0}).to_list(500)
    today = now_utc().date()
    week_start = today - timedelta(days=today.weekday())
    today_total = sum(t["amount"] for t in txns if datetime.fromisoformat(t["created_at"]).date() == today)
    week_total = sum(t["amount"] for t in txns if datetime.fromisoformat(t["created_at"]).date() >= week_start)
    total = sum(t["amount"] for t in txns)
    rides_completed = await db.rides.count_documents({"rider_id": user["id"], "status": "completed"})
    return {
        "today": round(today_total, 2),
        "week": round(week_total, 2),
        "total": round(total, 2),
        "rides_completed": rides_completed,
        "recent": sorted(txns, key=lambda t: t["created_at"], reverse=True)[:20],
    }


# ================= Wallet =================
@api_router.get("/wallet")
async def get_wallet(user = Depends(get_current_user)):
    wallet = await db.wallets.find_one({"user_id": user["id"]}, {"_id": 0})
    if not wallet:
        wallet = {"id": str(uuid.uuid4()), "user_id": user["id"], "balance": 0.0, "currency": "INR", "created_at": iso(now_utc())}
        await db.wallets.insert_one(wallet.copy())
        wallet.pop("_id", None)
    txns = await db.transactions.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    return {"wallet": wallet, "transactions": txns}

@api_router.post("/wallet/topup")
async def topup(req: TopupReq, user = Depends(get_current_user)):
    if req.amount <= 0:
        raise HTTPException(status_code=400, detail="Invalid amount")
    await db.wallets.update_one({"user_id": user["id"]}, {"$inc": {"balance": req.amount}}, upsert=True)
    await db.transactions.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "ride_id": None,
        "type": "topup",
        "amount": req.amount,
        "created_at": iso(now_utc()),
    })
    return {"success": True}


# ================= SOS =================
@api_router.post("/sos")
async def create_sos(req: SosReq, user = Depends(get_current_user)):
    ev = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "user_name": user["name"],
        "role": user["role"],
        "ride_id": req.ride_id,
        "location": req.location.dict() if req.location else None,
        "message": req.message,
        "status": "active",
        "created_at": iso(now_utc()),
    }
    await db.sos_events.insert_one(ev.copy())
    ev.pop("_id", None)
    return ev


# ================= Admin =================
class AdminLoginReq(BaseModel):
    email: EmailStr
    password: str


def make_admin_token(email: str) -> str:
    payload = {
        "sub": f"admin:{email}",
        "role": "admin",
        "email": email,
        "exp": now_utc() + timedelta(days=7),
        "iat": now_utc(),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


async def require_admin(cred: Optional[HTTPAuthorizationCredentials] = Depends(security)):
    if not cred:
        raise HTTPException(status_code=401, detail="Admin token required")
    try:
        payload = jwt.decode(cred.credentials, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid admin token")
    if payload.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    return payload


async def _ensure_admin_seed():
    hashed = bcrypt.hashpw(ADMIN_PASSWORD.encode(), bcrypt.gensalt()).decode()
    doc = await db.admins.find_one({"email": ADMIN_EMAIL})
    if not doc:
        await db.admins.insert_one({
            "id": str(uuid.uuid4()),
            "email": ADMIN_EMAIL,
            "password_hash": hashed,
            "created_at": iso(now_utc()),
        })
        logger.info("Seeded admin user %s", ADMIN_EMAIL)
    else:
        # Sync password hash if the env password has changed
        if not bcrypt.checkpw(ADMIN_PASSWORD.encode(), doc["password_hash"].encode()):
            await db.admins.update_one({"email": ADMIN_EMAIL}, {"$set": {"password_hash": hashed, "rotated_at": iso(now_utc())}})
            logger.info("Rotated admin password for %s", ADMIN_EMAIL)


@api_router.post("/admin/login")
async def admin_login(req: AdminLoginReq):
    doc = await db.admins.find_one({"email": req.email.lower()})
    if not doc:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not bcrypt.checkpw(req.password.encode(), doc["password_hash"].encode()):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return {"token": make_admin_token(doc["email"]), "email": doc["email"]}


@api_router.get("/admin/stats")
async def admin_stats(_=Depends(require_admin)):
    total_customers = await db.users.count_documents({"role": "customer"})
    total_riders = await db.users.count_documents({"role": "rider"})
    verified_riders = await db.users.count_documents({"role": "rider", "rider.verification_status": "verified"})
    online_riders = await db.users.count_documents({"role": "rider", "rider.online": True})
    total_rides = await db.rides.count_documents({})
    completed = await db.rides.count_documents({"status": "completed"})
    active_rides = await db.rides.count_documents({"status": {"$in": ["searching", "accepted", "in_progress"]}})
    active_sos = await db.sos_events.count_documents({"status": "active"})
    # Revenue
    pipeline = [{"$match": {"status": "completed"}}, {"$group": {"_id": None, "total": {"$sum": "$fare"}}}]
    agg = await db.rides.aggregate(pipeline).to_list(1)
    revenue = round(agg[0]["total"], 2) if agg else 0.0
    return {
        "customers": total_customers,
        "riders": total_riders,
        "verified_riders": verified_riders,
        "online_riders": online_riders,
        "total_rides": total_rides,
        "completed_rides": completed,
        "active_rides": active_rides,
        "active_sos": active_sos,
        "revenue": revenue,
    }

@api_router.get("/admin/users")
async def admin_users(role: Optional[str] = None, _=Depends(require_admin)):
    q = {}
    if role in ("customer", "rider"):
        q["role"] = role
    users = await db.users.find(q, {"_id": 0, "profile_photo": 0}).sort("created_at", -1).limit(200).to_list(200)
    return users

@api_router.get("/admin/rides")
async def admin_rides(_=Depends(require_admin)):
    return await db.rides.find({}, {"_id": 0}).sort("created_at", -1).limit(200).to_list(200)

@api_router.get("/admin/sos")
async def admin_sos(_=Depends(require_admin)):
    return await db.sos_events.find({}, {"_id": 0}).sort("created_at", -1).limit(200).to_list(200)


# ================= Health =================
@api_router.get("/")
async def root():
    return {"message": "HerRide API", "version": "1.0"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def _startup():
    await _ensure_admin_seed()


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
