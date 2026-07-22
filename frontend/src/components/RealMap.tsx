import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, Region } from 'react-native-maps';
import MockMap from './MockMap';

type Pin = { top: string; left: string; color?: string; icon?: any };
type Coord = { lat: number; lng: number };

type Props = {
  variant?: 'light' | 'dark';
  pins?: Pin[];
  showRoute?: boolean;
  pickup?: Coord;
  drop?: Coord;
  currentLocation?: Coord;
};

export default function RealMap(props: Props) {
  const { pickup, drop, currentLocation, variant } = props;
  const mapRef = useRef<MapView | null>(null);

  const focus = pickup || currentLocation;

  useEffect(() => {
    if (!mapRef.current || !focus) return;
    const region: Region = {
      latitude: focus.lat,
      longitude: focus.lng,
      latitudeDelta: 0.03,
      longitudeDelta: 0.03,
    };
    mapRef.current.animateToRegion(region, 600);
  }, [focus?.lat, focus?.lng]);

  // With no coords at all, show the mock so the UI never renders a grey square
  if (!pickup && !drop && !currentLocation) return <MockMap {...props} />;

  const initialRegion: Region = {
    latitude: focus?.lat ?? 28.6139,
    longitude: focus?.lng ?? 77.209,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        userInterfaceStyle={variant === 'dark' ? 'dark' : 'light'}
      >
        {pickup && (
          <Marker coordinate={{ latitude: pickup.lat, longitude: pickup.lng }} pinColor="#0B6645" title="Pickup" />
        )}
        {drop && (
          <Marker coordinate={{ latitude: drop.lat, longitude: drop.lng }} pinColor="#900030" title="Drop" />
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
