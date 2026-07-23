/**
 * Expo app config — injects Google Maps SDK keys into native projects on prebuild:
 * - Android → AndroidManifest.xml `<meta-data android:name="com.google.android.geo.API_KEY" …/>`
 *   and play-services-maps via react-native-maps Gradle deps
 * - iOS → AppDelegate GoogleMaps SDK init (`GMSServices.provideAPIKey`)
 *
 * Prefer EXPO_PUBLIC_GOOGLE_MAPS_API_KEY (or GOOGLE_MAPS_API_KEY) over the committed fallback.
 */
const appJson = require('./app.json');

const mapsApiKey =
  process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
  process.env.GOOGLE_MAPS_API_KEY ||
  appJson.expo?.android?.config?.googleMaps?.apiKey ||
  appJson.expo?.ios?.config?.googleMapsApiKey ||
  '';

if (!mapsApiKey) {
  console.warn(
    '[HerRide] Google Maps API key is missing. Set EXPO_PUBLIC_GOOGLE_MAPS_API_KEY before prebuild/EAS builds.',
  );
}

module.exports = () => {
  const expo = appJson.expo || {};
  const plugins = [...(expo.plugins || [])];

  // Ensure expo-location config plugin is present (permissions + Info.plist / AndroidManifest).
  const hasLocationPlugin = plugins.some(
    (p) => p === 'expo-location' || (Array.isArray(p) && p[0] === 'expo-location'),
  );
  if (!hasLocationPlugin) {
    plugins.push([
      'expo-location',
      {
        locationWhenInUsePermission:
          'Allow HerRide to use your location to show you on the map and book nearby rides.',
        locationAlwaysAndWhenInUsePermission:
          'Allow HerRide to use your location while online as a captain or during an active trip.',
        isIosBackgroundLocationEnabled: false,
        isAndroidBackgroundLocationEnabled: false,
      },
    ]);
  }

  return {
    ...expo,
    plugins,
    ios: {
      ...expo.ios,
      infoPlist: {
        ...(expo.ios?.infoPlist || {}),
        NSLocationWhenInUseUsageDescription:
          expo.ios?.infoPlist?.NSLocationWhenInUseUsageDescription ||
          'Show your live location on the map for booking rides',
        NSLocationAlwaysAndWhenInUseUsageDescription:
          'HerRide uses your location while you are online as a captain or during an active trip.',
      },
      config: {
        ...(expo.ios?.config || {}),
        // Written into iOS AppDelegate as Google Maps SDK API key
        googleMapsApiKey: mapsApiKey,
      },
    },
    android: {
      ...expo.android,
      permissions: Array.from(
        new Set([
          ...(expo.android?.permissions || []),
          'ACCESS_COARSE_LOCATION',
          'ACCESS_FINE_LOCATION',
          'ACCESS_NETWORK_STATE',
          'INTERNET',
        ]),
      ),
      config: {
        ...(expo.android?.config || {}),
        // Written into AndroidManifest.xml as com.google.android.geo.API_KEY
        googleMaps: {
          ...(expo.android?.config?.googleMaps || {}),
          apiKey: mapsApiKey,
        },
      },
    },
    extra: {
      ...(expo.extra || {}),
      googleMapsApiKey: mapsApiKey,
      eas: expo.extra?.eas,
    },
  };
};
