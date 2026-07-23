# HerRide — Dynamic Simulation Report (Android client)

**Target:** `http://127.0.0.1:8000`
**Client simulation:** Expo Android (`okhttp/4.12.0 Expo/54.0.0 Android/14 HerRide/1.0.0`)
**Elapsed:** 0.37s

## Environment note

Full AVD/emulator execution requires Android SDK + KVM; this harness simulates the Android app's HTTP client behavior and lifecycle against a live backend.

## Results

| Step | Result | Detail |
|------|--------|--------|
| `android_env.backend_reachable` | PASS | /docs -> 200 |
| `auth.send_otp_returns_dev_otp` | PASS | {"success": true, "message": "OTP sent", "mode": "mock", "dev_otp": "123456"} |
| `auth.verify_mock_otp` | PASS | {"exists": false, "phone_verified": true} |
| `auth.register_customer_android` | PASS | {"user_id": "51d68bad-eaa0-4067-a924-98137bac5a3b", "status": 200, "detail": "ok"} |
| `auth.register_rider_mock_kyc` | PASS | {"user_id": "200204fe-29cc-48fb-a8db-cb066f934ead", "verifications": {"gov_id": {"verified": true, "provider": "mock"}, "license": {"verified": true, "provider": "mock"}, "bike_doc |
| `vuln.wallet_topup_unrestricted` | PASS | {"before": 200.0, "after": 100199.0, "delta": 99999.0} |
| `vuln.default_admin_password` | PASS | {"status": 200, "has_token": true} |
| `admin.stats_with_default_creds` | PASS | {"customers": 1, "riders": 1, "verified_riders": 1, "online_riders": 0, "total_rides": 0, "completed_rides": 0, "active_rides": 0, "active_sos": 0, "revenue": 0.0} |
| `vuln.jwt_default_secret_accepted` | PASS | {"status": 200, "detail": null, "forged_token_prefix": "eyJhbGciOiJIUzI1NiIsInR5"} |
| `vuln.mock_otp_account_takeover` | PASS | {"exists": true, "got_token": true} |
| `rides.estimate` | PASS | {"moto": {"distance_km": 5.18, "duration_min": 12.4, "fare": 85.14, "currency": "INR", "ride_type": "moto"}, "moto_plus": {"distance_km": 5.18, "duration_min": 12.4, "fare": 114.94 |
| `rides.book` | PASS | {"ride_id": "1205b306-4008-4588-974b-835a4c558c92", "otp": "6779", "fare": 85.14} |
| `vuln.pending_rides_leak_otp` | PASS | {"count": 1, "otp_visible_to_all_riders": true} |
| `rides.accept` | PASS | {"id": "1205b306-4008-4588-974b-835a4c558c92", "customer_id": "51d68bad-eaa0-4067-a924-98137bac5a3b", "customer_name": "Sim Priya", "rider_id": "200204fe-29cc-48fb-a8db-cb066f934ea |
| `vuln.start_without_trip_otp` | PASS | {"status": "in_progress", "trip_otp_was": "6779"} |
| `vuln.ride_idor_any_auth_user` | PASS | {"status": 200, "otp_leaked": "6779", "customer_name": "Sim Priya"} |
| `vuln.complete_not_idempotent` | PASS | {"rider_bal_before": 0.0, "after_first": 68.11200000000001, "after_second": 136.22400000000002, "double_credit": true} |
| `sos.create` | PASS | {"id": "f1cf9e18-8ba4-4b83-ab50-cf1729338a95", "user_id": "51d68bad-eaa0-4067-a924-98137bac5a3b", "user_name": "Sim Priya", "role": "customer", "ride_id": "1205b306-4008-4588-974b- |
| `vuln.face_verify_unauthenticated` | PASS | {"status": 200, "body": {"verified": true, "gender": "female", "liveness_score": 1.0, "confidence": 1.0, "provider": "mock", "reason": "Dev bypass enabled because EMERGENT_LLM_KEY  |
| `vuln.cors_wildcard` | PASS | {"allow_origin": "https://evil.example", "allow_credentials": "true", "status": 200} |

## Interpretation

- Steps prefixed with `vuln.` are **vulnerability confirmations**: PASS means the issue was reproduced dynamically.
- Steps prefixed with `auth.` / `rides.` / `sos.` / `admin.` validate the Android client happy-path against the backend.

Machine-readable output: `dynamic_simulation_results.json`
