# HerRide

This repository contains the HerRide backend API and Expo frontend app.

## Backend setup

1. Create a Python virtual environment and activate it:
   - PowerShell:
     ```powershell
     python -m venv .venv
     .\.venv\Scripts\Activate.ps1
     ```
   - Command Prompt:
     ```cmd
     python -m venv .venv
     .\.venv\Scripts\activate.bat
     ```

2. Install backend dependencies:
   ```powershell
   python -m pip install --upgrade pip
   python -m pip install -r backend/requirements.txt
   ```

3. Copy the backend example env file and customize it:
   ```powershell
   copy backend\.env.example backend\.env
   ```

   Required values:
   - `MONGO_URL` (e.g. `mongodb://127.0.0.1:27017`)
   - `DB_NAME` (default: `herride`)
   - `JWT_SECRET`
   - `ADMIN_EMAIL`
   - `ADMIN_PASSWORD`

   Optional local dev settings:
   - `EMERGENT_LLM_KEY` can remain empty for local dev if you set `ALLOW_FAKE_FACE_VERIFICATION=true`
   - Twilio OTP values can remain empty to use mock OTP `123456`

4. Start the backend API:
   ```powershell
   cd backend
   uvicorn server:app --reload --host 0.0.0.0 --port 8000
   ```

   The backend will be available at `http://localhost:8000`.

## Frontend setup

1. Install dependencies:
   ```powershell
   cd frontend
   npm install
   ```

2. Start the Expo app with the backend URL configured:
   - PowerShell:
     ```powershell
     $env:EXPO_PUBLIC_BACKEND_URL = 'http://localhost:8000'
     npx expo start
     ```
   - Command Prompt:
     ```cmd
     set EXPO_PUBLIC_BACKEND_URL=http://localhost:8000
     npx expo start
     ```

   If you use a mobile device or emulator, point the backend URL to the host machine IP if `localhost` is not reachable.

3. Open the app in Expo Go, an emulator, or a web browser.

## Notes

- Google Maps: set `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` (see `frontend/env.example`). `frontend/app.config.js` injects it into AndroidManifest / iOS AppDelegate on prebuild. Live GPS uses `expo-location` (`useDeviceLocation`).

- The frontend uses `EXPO_PUBLIC_BACKEND_URL` to call the backend API.
- The backend includes a local dev bypass for face verification when `EMERGENT_LLM_KEY` is not set and `ALLOW_FAKE_FACE_VERIFICATION=true`.
- Use OTP code `123456` in dev mode when Twilio is not configured.

## Running backend tests

From the repository root:
```powershell
cd backend
pytest
```

Make sure `EXPO_PUBLIC_BACKEND_URL` is set if any tests depend on the frontend or environment.
