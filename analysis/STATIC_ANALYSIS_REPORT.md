# HerRide / SheVolt — Static Analysis Report

**Scope:** Expo/React Native Android app (`frontend/`) + FastAPI backend (`backend/`)  
**Date:** 2026-07-23  
**Method:** Manual source review + Python AST/`py_compile` validation  

---

## Executive summary

The codebase is functionally complete for a demo women-only bike-taxi flow, but it contains **production-blocking security flaws**: default JWT/admin secrets, universal mock OTP `123456`, unrestricted wallet top-up, ride IDOR (including trip OTPs), and non-idempotent ride completion that can mint money. Face verification is fail-closed when the LLM key is missing (good), but has a documented env bypass and an unauthenticated paid LLM endpoint.

**Python syntax:** All backend modules parse cleanly.  
**Frontend:** TypeScript `strict: true` is configured; runtime/demo secrets and insecure token storage remain.

---

## CRITICAL

### C1. Default JWT secret enables full admin API takeover

`backend/server.py` — `JWT_SECRET` defaults to `herride-dev-secret-change-in-prod`. The same secret signs user and admin tokens. `require_admin` only checks that the JWT signature is valid and `role == "admin"` — it does **not** look up an admin record in the database.

**Dynamically confirmed:** A forged HS256 token with `{"role":"admin"}` signed with the default secret returned **HTTP 200** from `GET /api/admin/stats`.

**Fix:** Require a strong `JWT_SECRET` at startup (no weak default). Use separate secrets for user vs admin tokens. Bind admin JWTs to DB admin records (or a denylist/jti).

### C2. Hardcoded default admin password (seeded + shown in UI)

`backend/server.py` defaults `ADMIN_PASSWORD` to `HerRide@2026!`.  
`frontend/app/admin-login.tsx` renders those credentials in the login UI.

**Fix:** Remove UI hint. Require strong `ADMIN_PASSWORD` with no default. Disable auto-seed in production.

### C3. Mock OTP is universal account takeover when Twilio is unset

`backend/services/otp_service.py` accepts `123456` for any phone when Twilio env vars are missing. There is no send-OTP prerequisite, TTL, or single-use consumption. The API returns `dev_otp`; the frontend advertises `123456`.

**Fix:** Allow mock OTP only when `APP_ENV=development`. Require Twilio (or equivalent) in staging/prod. Bind OTP to phone + short TTL + single use. Never return OTP outside local-only builds.

### C4. Unauthenticated free money: `/wallet/topup`

Any logged-in user can credit arbitrary balance with no payment provider, max amount, or fraud checks (`POST /api/wallet/topup`).

**Fix:** Replace with payment-gateway webhooks. Treat client top-up as intent only.

### C5. Ride completion not idempotent → double credit / double debit

`POST /rides/{id}/complete` does not require `status == in_progress`. Repeated calls re-credit the rider and re-debit the customer (negative balances allowed).

**Fix:** Atomic `find_one_and_update` with status gate; transactional wallet updates; balance checks.

### C6. Hardcoded Google Maps API key in committed config

`frontend/app.json` embeds `AIzaSyDK9VX-WRN-pbaFloPm3gk-mwjKGJP9Th0` for iOS and Android.

**Fix:** Rotate/revoke immediately. Load from env / EAS secrets; restrict by package name + SHA-1.

---

## HIGH

| ID | Finding | Location |
|----|---------|----------|
| H1 | IDOR on `GET /rides/{ride_id}` — any auth user can read any ride incl. OTP | `server.py` |
| H2 | Trip start does not verify ride OTP; no status gate | `server.py` |
| H3 | Accept-ride race (TOCTOU) — non-atomic read-then-write | `server.py` |
| H4 | Rider KYC is client-asserted mock (`police_verified` boolean) | `server.py` register |
| H5 | Unauthenticated `/api/verify/face` — LLM cost / DoS | `server.py` |
| H6 | Face verification bypass via `ALLOW_FAKE_FACE_VERIFICATION` | `face_verify.py` |
| H7 | CORS `allow_origins=["*"]` + `allow_credentials=True` | `server.py` |
| H8 | JWTs stored in AsyncStorage (SecureStore wrapper unused) | `frontend/src/api/client.ts` |
| H9 | OTP / selfie base64 passed through navigation params | auth screens |
| H10 | Admin-looking password hardcoded in tests | `backend/tests/test_herride_backend.py` |

---

## MEDIUM

- No rate limiting on OTP / admin login / face verify
- Phone numbers not E.164-validated server-side
- Exception detail leakage (`str(e)` in HTTP responses)
- Large selfie base64 stored in Mongo and returned via `/auth/me`
- Rating integrity gaps (no stars range, no completed-only, re-rate allowed)
- Cancel/start/complete state machine incomplete
- Web face-verify uses fixed Unsplash female portrait
- `LogBox.ignoreAllLogs(true)` masks runtime errors
- Missing `.env.example` despite README (and `.gitignore` ignores `.env.*`)
- Book ride without wallet balance check
- SOS endpoint has no escalation / abuse controls

---

## LOW / hygiene

- 30-day JWT lifetime, no revocation
- Admin UI link on public welcome screen
- Unused imports / dead `simulateProgress`
- Over-broad `requirements.txt` (boto3, pandas, numpy unused by app code)
- Dual JWT libs (`pyjwt` + unused `python-jose`)
- `random.randint` for ride OTP (prefer `secrets`)
- Deprecated Pydantic `.dict()` / FastAPI `@app.on_event`

---

## Syntax / compile status

| Check | Result |
|-------|--------|
| `py_compile` backend modules | **PASS** |
| Broken Python imports in reviewed modules | None detected |
| Frontend `tsc --noEmit` | **PASS** (exit 0) |
| `expo-doctor` | **18/18 PASS** |
| `expo export --platform android` | **PASS** — Hermes bundle `entry-*.hbc` (4.44 MB, 1514 modules) |
| `expo lint` | **9 errors**, 29 warnings — all errors are `react/no-unescaped-entities` (apostrophes in JSX text in `phone.tsx`, `register.tsx`, `welcome.tsx`, `earnings.tsx`, rider `index.tsx`) |
| Deprecated APIs | `.dict()` → `model_dump()`; startup/error events → lifespan |

---

## Refactoring recommendations

1. Split `server.py` into routers: `auth`, `rides`, `wallet`, `admin`, `sos` + shared `deps`/`security`/`models`.
2. Introduce an atomic ride state machine with money movement in one critical section.
3. OTP service: session store with TTL, attempt counters, single-use codes; strip mock path from prod builds.
4. Use existing SecureStore wrapper in `api/client.ts`.
5. Registration wizard: server session id — stop threading OTP/selfie through Expo Router params.
6. Typed API layer / shared OpenAPI types; reduce `any`.
7. Centralize API error mapping; avoid empty `catch {}`.
8. Gate demo affordances behind `__DEV__` / env flags.
9. Trim unused Python packages; one JWT library.
10. Structured logging for auth failures, SOS, wallet mutations.

---

## Positive controls (keep)

- Face verification fail-closed when LLM key missing (unless bypass flag)
- Server re-enforces `gender == "female"` + liveness/confidence thresholds
- Admin routes use `require_admin` role check (aside from forgeable secret)
- Cancel/rate endpoints check participant ownership
- bcrypt for admin password hashing

---

## Priority remediation order

1. Remove/require secrets (JWT, admin password, Maps key rotation)
2. Disable mock OTP + `dev_otp` outside local dev
3. Remove free `/wallet/topup`; fix complete-ride idempotency
4. Fix ride IDOR + OTP verification on start; atomic accept
5. Rate-limit auth/face; tighten CORS; SecureStore tokens
6. Real KYC gating for riders; strip demo UI secrets
