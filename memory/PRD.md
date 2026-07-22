# HerRide — Product Requirements Doc (MVP)

## Product
A women-only bike taxi mobile app (React Native / Expo) with three surfaces built into a single Expo project:
1. **Customer app** — book & track bike rides
2. **Rider (Captain) app** — accept requests and earn
3. **Admin dashboard** — web view for ops

Design language: iOS-native clean, deep burgundy (#900030) brand palette, safety-first UI.

## Core rules
- Women-only platform (both customer & rider)
- Face + gender + liveness verification (MOCKED — always returns female/verified)
- Rider extra KYC: gov ID, licence, bike doc, police (MOCKED)
- Bike rides only (Moto / Moto Plus)

## Auth
- Phone + OTP (mocked, OTP = `123456`)
- JWT tokens, stored in AsyncStorage under `herride.token`
- Role locked at registration; same phone cannot be both roles

## Backend (FastAPI + MongoDB) — all under `/api`
- `POST /auth/send-otp`, `/auth/verify-otp`, `/auth/register` (customer/rider), `GET /auth/me`
- Rides: `POST /rides/estimate|book|{id}/accept|start|complete|cancel|rate`, `GET /rides/pending|active|history|{id}`
- Rider: `POST /riders/status`, `GET /riders/earnings`
- Wallet: `GET /wallet`, `POST /wallet/topup`
- SOS: `POST /sos`
- Admin (unauth for MVP): `/admin/stats|users|rides|sos`

## Frontend flow (Expo Router)
- `(auth)` group: welcome → phone → otp → register → face-verify → rider-docs
- `(customer)` tabs: Home (map + book), My Rides, Wallet, Profile
- `(rider)` tabs: Drive (online/offline + pending), Earnings, Wallet, Profile
- Modal routes: `/book`, `/ride/[id]` (SOS hold-to-trigger, share, rate)
- `/admin` — web dashboard

## Mocked / simplified for MVP
- Face + gender + liveness verification
- Rider document verification
- OTP delivery (`123456`)
- Payments (wallet is mocked; every customer starts with ₹200)
- Live GPS map (stylized "MockMap" image + animated pins & route line)
- Push notifications (not built)

## Business enhancement idea
- Premium subscription "HerRide Plus": priority pairing with top-rated captains, ride insurance, unlimited SOS support — recurring revenue on top of per-ride commission.
