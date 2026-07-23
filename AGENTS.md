# AGENTS.md

## Cursor Cloud specific instructions

HerRide is a women-only bike-taxi app. It has two runnable components plus a bundled admin dashboard:

- `backend/` — FastAPI + MongoDB (Motor). Entry point `backend/server.py`, API is under `/api`. Runs on port `8000`.
- `frontend/` — Expo / React Native (SDK 54) with an admin web view. Web dev server runs on port `8081`. Standard commands live in `frontend/package.json` and the READMEs.

The startup update script installs Python deps into `backend/.venv` and frontend `node_modules`. MongoDB is preinstalled at the system level (not via the update script). Start services manually as below.

### Local env files (git-ignored, recreate if missing)

Both `.env` files are git-ignored, so recreate them if they are absent:

- `backend/.env`:
  - `MONGO_URL=mongodb://127.0.0.1:27017`, `DB_NAME=herride`, `JWT_SECRET=herride-dev-secret-change-in-prod`
  - `ADMIN_EMAIL=admin@herride.app`, `ADMIN_PASSWORD=X*g0pT3vyx@HiEutaYlU` (the password the backend test suite expects)
  - `ALLOW_FAKE_FACE_VERIFICATION=true` and leave `EMERGENT_LLM_KEY` empty for local dev (see face-verification note below)
  - Leave `TWILIO_*` empty to use the mock OTP `123456`
- `frontend/.env`: `EXPO_PUBLIC_BACKEND_URL=http://localhost:8000` (leave `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` empty; web falls back to `MockMap`)

### Starting services

MongoDB is not managed by systemd here; start it manually before the backend:

```bash
mongod --dbpath /data/db --bind_ip 127.0.0.1 --port 27017   # run in its own tmux session
```

Backend (needs the venv + MongoDB running):

```bash
cd backend && . .venv/bin/activate && uvicorn server:app --host 0.0.0.0 --port 8000
```

Frontend web:

```bash
cd frontend && EXPO_PUBLIC_BACKEND_URL=http://localhost:8000 npx expo start --web --port 8081
```

### Non-obvious gotchas

- `emergentintegrations` is NOT on PyPI. It installs from Emergent's index: `--extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/`. The update script already includes this.
- Face verification is fail-closed. With no `EMERGENT_LLM_KEY`, registrations are rejected unless `ALLOW_FAKE_FACE_VERIFICATION=true` (dev bypass returns a mock "female verified" verdict, provider `"mock"`).
- Backend tests (`cd backend && EXPO_PUBLIC_BACKEND_URL=http://localhost:8000 pytest`) hit the live server, so the backend + MongoDB must be running. They also require a REAL `EMERGENT_LLM_KEY` (they assert `provider == "openai/gpt-4o"` and that male/blank selfies are rejected). Under the dev bypass, ~18/27 pass and the 9 face-verification tests fail by design. Set `EMERGENT_LLM_KEY` (and unset the bypass) to run the full suite.
- On web there is no camera; the face-verify screen fetches a real Unsplash portrait and posts it to the backend ("Verify (demo mode)" button), so onboarding works end-to-end in the browser.
- Frontend uses npm (there is a `frontend/package-lock.json`) even though `packageManager` pins yarn. A `preinstall` cmd-guard hook runs on install; it only blocks disallowed package operations and does not block a normal `npm install`.
- Admin dashboard is reachable from the welcome screen ("Admin Dashboard →") or `/admin-login`; log in with the `ADMIN_EMAIL` / `ADMIN_PASSWORD` above.
