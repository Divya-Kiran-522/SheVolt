# HerRide / SheVolt — Security Analysis Package

Deliverables for **Task 1 (Static Analysis)** and **Task 2 (Dynamic Simulation)**.

| Artifact | Description |
|----------|-------------|
| [`STATIC_ANALYSIS_REPORT.md`](./STATIC_ANALYSIS_REPORT.md) | Vulnerabilities, syntax status, refactoring recommendations |
| [`dynamic_android_simulation.py`](./dynamic_android_simulation.py) | Android-client API harness (Expo/okhttp UA) |
| [`artifacts/DYNAMIC_SIMULATION_REPORT.md`](./artifacts/DYNAMIC_SIMULATION_REPORT.md) | Human-readable dynamic results (20/20) |
| [`artifacts/dynamic_simulation_results.json`](./artifacts/dynamic_simulation_results.json) | Machine-readable step results |
| [`artifacts/ANDROID_AVD_STATUS.md`](./artifacts/ANDROID_AVD_STATUS.md) | Why a full AVD was not booted + what was run instead |
| [`artifacts/expo_doctor.txt`](./artifacts/expo_doctor.txt) | `expo-doctor` — 18/18 passed |
| [`artifacts/expo_export_android.txt`](./artifacts/expo_export_android.txt) | Android Metro bundle export log |
| [`artifacts/expo_lint.txt`](./artifacts/expo_lint.txt) | ESLint (9 errors, 29 warnings) |
| [`artifacts/tsc_android.txt`](./artifacts/tsc_android.txt) | `tsc --noEmit` (empty = clean exit 0) |
| [`artifacts/android-export/`](./artifacts/android-export/) | Expo Android export (`*.hbc` bundle) |

## Re-run dynamic simulation

```bash
# Requires MongoDB on 27017 and backend with ALLOW_FAKE_FACE_VERIFICATION=true
EXPO_PUBLIC_BACKEND_URL=http://127.0.0.1:8000 \
  python analysis/dynamic_android_simulation.py
```

## Android AVD note

This environment has no `/dev/kvm`. Dynamic validation used a live backend + Android-client HTTP simulation + `npx expo export --platform android`. See `artifacts/ANDROID_AVD_STATUS.md`.
