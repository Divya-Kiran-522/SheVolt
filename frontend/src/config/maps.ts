import Constants from 'expo-constants';

/**
 * Google Maps API key used by react-native-maps (PROVIDER_GOOGLE).
 * Native Android/iOS binaries also receive this key via app.config.js →
 * AndroidManifest / AppDelegate during `expo prebuild`.
 */
export const GOOGLE_MAPS_API_KEY =
  process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
  (Constants.expoConfig?.extra as { googleMapsApiKey?: string } | undefined)?.googleMapsApiKey ||
  Constants.expoConfig?.ios?.config?.googleMapsApiKey ||
  Constants.expoConfig?.android?.config?.googleMaps?.apiKey ||
  '';

export const hasGoogleMapsKey = Boolean(GOOGLE_MAPS_API_KEY && !GOOGLE_MAPS_API_KEY.includes('YOUR_'));
