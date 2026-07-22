# HerRide — Product Requirements Doc

## Product
A women-only bike taxi mobile app (React Native / Expo) with three surfaces built into a single Expo project:
1. **Customer app** — book & track bike rides
2. **Rider (Captain) app** — accept requests and earn
3. **Admin dashboard** — protected web view for ops

Design language: iOS-native clean, deep burgundy (#900030) brand palette, safety-first UI.

## Core rules
- Women-only platform (both customer & rider)
- **AI face + gender + liveness verification** — real, via OpenAI **GPT-4o vision** using the Emergent LLM key.
- Rider extra KYC: gov ID, licence, bike doc, police (mocked upload UI, auto-verified on submit).
- Bike rides only (Moto / Moto Plus)

## Auth
- Phone + OTP with **Twilio Verify** (real SMS) when `TWILIO_*` env vars are set; falls back to mock OTP `123456` otherwise.
- JWT tokens, user token in AsyncStorage `herride.token`, admin token in `herride.admin_token`.
- Role locked at registration; same phone cannot be both roles.

## Admin
- Seeded on startup from env (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, defaults: `admin@herride.app` / `HerRide@2026!`).
- Endpoints (`/api/admin/*`) require an admin JWT (`role: admin`).
- `POST /api/admin/login` issues the admin JWT.

## Backend (FastAPI + MongoDB) — all under `/api`
- Auth: `POST /auth/send-otp`, `/auth/verify-otp`, `/auth/register`, `GET /auth/me`
- Rides: `POST /rides/estimate|book|{id}/accept|start|complete|cancel|rate`, `GET /rides/pending|active|history|{id}`
- Rider: `POST /riders/status`, `GET /riders/earnings`
- Wallet: `GET /wallet`, `POST /wallet/topup`
- SOS: `POST /sos`
- Admin (JWT-protected): `POST /admin/login`, `GET /admin/stats|users|rides|sos`

## Frontend flow (Expo Router)
- `(auth)` group: welcome → phone → otp → register → face-verify (camera capture on native, demo selfie on web) → rider-docs (rider only)
- `(customer)` tabs: Home (map + book), My Rides, Wallet, Profile
- `(rider)` tabs: Drive, Earnings, Wallet, Profile
- Modal routes: `/book`, `/ride/[id]` (Hold-to-Alert SOS, share, rate)
- `/admin-login` → `/admin` (protected)

## Maps
- **Google Maps via `react-native-maps`** on native (Android/iOS). API key configured in `app.json` (both iOS and Android) — same key also exposed as `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`.
- On **web** and inside Expo Go on iOS (native maps requires a dev build), the app falls back to the stylized `MockMap` component — no crash.

## Env variables
Backend `/app/backend/.env`:
- `MONGO_URL`, `DB_NAME`
- `JWT_SECRET`
- `EMERGENT_LLM_KEY` — for face verification
- `GOOGLE_MAPS_API_KEY` — Google Maps
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` — optional, real OTP when set

Frontend `/app/frontend/.env`:
- `EXPO_PUBLIC_BACKEND_URL`
- `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`

## Business enhancement
- **"HerRide Plus"** premium subscription: ₹149/month for priority pairing with top-rated captains, waived cancellation fees, unlimited SOS concierge, and ride insurance.
