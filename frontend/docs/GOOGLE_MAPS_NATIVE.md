# Google Maps native wiring (Expo prebuild)

HerRide uses Expo CNG. Running `npx expo prebuild` materializes the Google Maps SDK configuration from `app.config.js`:

## Android

`android/app/src/main/AndroidManifest.xml` (inside `<application>`):

```xml
<meta-data
  android:name="com.google.android.geo.API_KEY"
  android:value="${EXPO_PUBLIC_GOOGLE_MAPS_API_KEY}"/>
```

`react-native-maps` pulls in `com.google.android.gms:play-services-maps` via its Android Gradle module (equivalent to adding the play-services-maps library in `build.gradle`).

## iOS

`ios.config.googleMapsApiKey` is applied during prebuild so AppDelegate initializes the Google Maps SDK (`GMSServices.provideAPIKey`).

Add GoogleMaps via CocoaPods automatically when the iOS project is generated (`npx expo prebuild --platform ios` / `pod install`).

## App code

- Maps: `src/components/RealMap.tsx` → `PROVIDER_GOOGLE`
- Live GPS: `src/hooks/useDeviceLocation.ts` → `expo-location` `watchPositionAsync`
