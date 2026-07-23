# Android Virtual Device Status

- `/dev/kvm`: **unavailable** — hardware acceleration for the emulator is not present in this cloud VM.
- CPU reports VMX flags under a hypervisor, but nested KVM device node is missing.
- Android SDK command-line tools were fetched for tooling checks; a full AVD (system image + emulator) was **not** launched because software emulation without KVM is unreliable and multi-GB.

## What was simulated instead

1. **Live backend** on `127.0.0.1:8000` with MongoDB + `ALLOW_FAKE_FACE_VERIFICATION=true`.
2. **Android client API harness** (`analysis/dynamic_android_simulation.py`) using Expo Android User-Agent `okhttp/4.12.0 Expo/54.0.0 Android/14 HerRide/1.0.0`, exercising the same REST calls the RN app makes (`frontend/src/api/client.ts` → `/api/*`).
3. **Expo Android bundle export** (`npx expo export --platform android`) to validate the Android JS bundle compiles.
4. **TypeScript** (`tsc --noEmit`) and `expo-doctor`.

Backend host mapping for a real emulator would be `EXPO_PUBLIC_BACKEND_URL=http://10.0.2.2:8000` (Android emulator loopback to host).
