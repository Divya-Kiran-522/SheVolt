# AGENTS.md

## Cursor Cloud specific instructions

HerRide is a women-only bike ride-hailing app with two parts:

- `backend/` — FastAPI API (`server.py`) backed by MongoDB (via `motor`). Prefix: `/api`.
- `frontend/` — Expo (React Native) app; runs on web for local testing.

Standard setup/run/test commands live in `README.md` (backend) and `frontend/README.md`. Notes below are the non-obvious, Cloud-specific caveats.

### Services

MongoDB is required by the backend and is NOT auto-started. Start it (data dir `/data/db` is created during setup) before running the backend or tests:

```
mongod --dbpath /data/db --bind_ip 127.0.0.1 --port 27017
```

Backend (from `backend/`, needs Mongo up):

```
.venv/bin/uvicorn server:app --host 0.0.0.0 --port 8000
```

Frontend web (from `frontend/`):

```
EXPO_PUBLIC_BACKEND_URL=http://localhost:8000 npx expo start --web --port 8081
```

### Non-obvious caveats

- Backend requires a `backend/.env` file (gitignored, not committed). It is created during environment setup. Without it the app still boots on defaults, but for the pytest suite the admin password must match the value hardcoded in `backend/tests/test_herride_backend.py` (`ADMIN_EMAIL=admin@herride.app`, `ADMIN_PASSWORD=X*g0pT3vyx@HiEutaYlU`).
- `emergentintegrations` is not on PyPI. It installs from the Emergent index: `--extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/`. Installing it upgrades fastapi/pydantic, so always install `requirements.txt` WITH that extra index in the same command so the pinned `fastapi==0.110.1` wins.
- Face verification (`services/face_verify.py`) calls GPT-4o via `EMERGENT_LLM_KEY`. That key is not present in this environment. Set `ALLOW_FAKE_FACE_VERIFICATION=true` with an empty `EMERGENT_LLM_KEY` in `backend/.env` to bypass it for local dev (returns a mock verified=female verdict). The frontend web signup uses a built-in "demo mode" selfie that works with this bypass.
- Because the LLM key is absent, the 9 face-verification tests in `backend/tests/` that assert `provider == "openai/gpt-4o"` will FAIL; the other 16 tests (health, OTP, admin, ride lifecycle, wallet, SOS, rider status) pass. To run the full suite, add an `EMERGENT_LLM_KEY` secret and set `ALLOW_FAKE_FACE_VERIFICATION=false`.
- OTP is mocked to `123456` when Twilio env vars are empty (`services/otp_service.py`).
- Run pytest with the backend already running and `EXPO_PUBLIC_BACKEND_URL` set: `cd backend && EXPO_PUBLIC_BACKEND_URL=http://localhost:8000 .venv/bin/pytest tests/` (the tests hit the live HTTP server, they are not in-process).
- Frontend uses yarn (`packageManager: yarn@1.22.22`); `yarn install` generates an (uncommitted) `frontend/yarn.lock`. `yarn lint` currently reports pre-existing errors/warnings (mostly `react/no-unescaped-entities`) — these are code issues, not environment problems.
