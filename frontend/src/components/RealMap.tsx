import React, { useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView, {
  Circle,
  Marker,
  Polyline,
  PROVIDER_GOOGLE,
  Region,
  type UserLocationChangeEvent,
} from 'react-native-maps';
import MockMap from './MockMap';
import { hasGoogleMapsKey } from '@/src/config/maps';

type Pin = { top: string; left: string; color?: string; icon?: any };
type Coord = { lat: number; lng: number; accuracy?: number | null };

type Props = {
  variant?: 'light' | 'dark';
  pins?: Pin[];
  showRoute?: boolean;
  pickup?: Coord;
  drop?: Coord;
  currentLocation?: Coord;
  /** Keep the camera centered on the live device location. */
  followUser?: boolean;
  /** Show the native "my location" button (Android / Google Maps). */
  showMyLocationButton?: boolean;
  onUserLocationChange?: (coord: Coord) => void;
};

const DELHI: Region = {
  latitude: 28.6139,
  longitude: 77.209,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

/**
 * Google Maps via react-native-maps (PROVIDER_GOOGLE).
 * Requires API key in app.config.js → AndroidManifest / iOS AppDelegate (expo prebuild).
 * Falls back to MockMap only when there is no usable coordinate and no Google key path.
 */
export default function RealMap(props: Props) {
  const {
    pickup,
    drop,
    currentLocation,
    variant,
    followUser = false,
    showMyLocationButton = true,
    onUserLocationChange,
  } = props;
  const mapRef = useRef<MapView | null>(null);

  const focus = currentLocation || pickup;
  const initialRegion = useMemo<Region>(() => {
    if (pickup && drop) {
      const midLat = (pickup.lat + drop.lat) / 2;
      const midLng = (pickup.lng + drop.lng) / 2;
      return {
        latitude: midLat,
        longitude: midLng,
        latitudeDelta: Math.max(Math.abs(pickup.lat - drop.lat) * 2.2, 0.04),
        longitudeDelta: Math.max(Math.abs(pickup.lng - drop.lng) * 2.2, 0.04),
      };
    }
    if (focus) {
      return {
        latitude: focus.lat,
        longitude: focus.lng,
        latitudeDelta: 0.04,
        longitudeDelta: 0.04,
      };
    }
    return DELHI;
  }, [focus?.lat, focus?.lng, pickup?.lat, pickup?.lng, drop?.lat, drop?.lng]);

  useEffect(() => {
    if (!mapRef.current || !focus) return;
    if (followUser) return; // camera is driven by followsUserLocation
    mapRef.current.animateToRegion(
      {
        latitude: focus.lat,
        longitude: focus.lng,
        latitudeDelta: 0.03,
        longitudeDelta: 0.03,
      },
      500,
    );
  }, [focus?.lat, focus?.lng, followUser]);

  // Fit pickup → drop when both are present and we are not following the user
  useEffect(() => {
    if (!mapRef.current || !pickup || !drop || followUser) return;
    mapRef.current.fitToCoordinates(
      [
        { latitude: pickup.lat, longitude: pickup.lng },
        { latitude: drop.lat, longitude: drop.lng },
      ],
      { edgePadding: { top: 60, right: 40, bottom: 80, left: 40 }, animated: true },
    );
  }, [pickup?.lat, pickup?.lng, drop?.lat, drop?.lng, followUser]);

  // Expo Go / missing key / no coords yet — keep UI alive with MockMap
  if (!hasGoogleMapsKey && !pickup && !drop && !currentLocation) {
    return <MockMap {...props} />;
  }

  const onUserLoc = (e: UserLocationChangeEvent) => {
    const c = e.nativeEvent.coordinate;
    if (!c || !onUserLocationChange) return;
    onUserLocationChange({
      lat: c.latitude,
      lng: c.longitude,
      accuracy: c.accuracy,
    });
  };

  return (
    <View style={styles.container} testID="google-map">
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        showsUserLocation
        showsMyLocationButton={showMyLocationButton && Platform.OS === 'android'}
        followsUserLocation={followUser}
        showsCompass={false}
        showsTraffic={false}
        loadingEnabled
        moveOnMarkerPress={false}
        userInterfaceStyle={variant === 'dark' ? 'dark' : 'light'}
        onUserLocationChange={onUserLocationChange ? onUserLoc : undefined}
      >
        {currentLocation?.accuracy != null && currentLocation.accuracy > 0 && currentLocation.accuracy < 200 && (
          <Circle
            center={{ latitude: currentLocation.lat, longitude: currentLocation.lng }}
            radius={currentLocation.accuracy}
            strokeColor="rgba(144,0,48,0.35)"
            fillColor="rgba(144,0,48,0.08)"
          />
        )}
        {pickup && (
          <Marker
            coordinate={{ latitude: pickup.lat, longitude: pickup.lng }}
            pinColor="#0B6645"
            title="Pickup"
            identifier="pickup"
          />
        )}
        {drop && (
          <Marker
            coordinate={{ latitude: drop.lat, longitude: drop.lng }}
            pinColor="#900030"
            title="Drop"
            identifier="drop"
          />
        )}
        {pickup && drop && (
          <Polyline
            coordinates={[
              { latitude: pickup.lat, longitude: pickup.lng },
              { latitude: drop.lat, longitude: drop.lng },
            ]}
            strokeColor="#900030"
            strokeWidth={4}
          />
        )}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#e6e2d9', overflow: 'hidden' },
});
