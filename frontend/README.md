# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Copy env placeholders and set keys

   ```bash
   cp env.example .env
   ```

   Required:
   - `EXPO_PUBLIC_BACKEND_URL`
   - `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` — Maps SDK for Android + iOS

3. Start the app

   ```bash
   npx expo start
   ```

   On Windows PowerShell:

   ```powershell
   $env:EXPO_PUBLIC_BACKEND_URL = 'http://localhost:8000'
   $env:EXPO_PUBLIC_GOOGLE_MAPS_API_KEY = 'your-key'
   npx expo start
   ```

## Google Maps + live location

HerRide uses **`react-native-maps`** with `PROVIDER_GOOGLE` and **`expo-location`** for real-time GPS.

Native keys are injected by `app.config.js` during prebuild / EAS:

| Platform | Where the key lands |
|----------|---------------------|
| Android | `AndroidManifest.xml` → `com.google.android.geo.API_KEY` (play-services-maps via `react-native-maps`) |
| iOS | AppDelegate Google Maps SDK init (`ios.config.googleMapsApiKey`) |

```bash
# Inspect resolved config
npx expo config --type public | grep -i google

# Generate native projects (dev client / store builds)
npx expo prebuild
```

Live device location is provided by `src/hooks/useDeviceLocation.ts` (`watchPositionAsync`) and rendered on customer home, rider home, book, and active ride screens via `src/components/RealMap.tsx`.

Google Maps tiles require a **development build** or store binary with the key above. Expo Go may fall back depending on store keys; use `npx expo run:android` / `run:ios` for full SDK verification.

## Learn more

- [Expo Map View (react-native-maps)](https://docs.expo.dev/versions/latest/sdk/map-view/)
- [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/)
- [Expo documentation](https://docs.expo.dev/)
