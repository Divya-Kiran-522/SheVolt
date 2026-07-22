import React from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import MockMap from './MockMap';

type Pin = { top: string; left: string; color?: string; icon?: any };
type Coord = { lat: number; lng: number };

type Props = {
  variant?: 'light' | 'dark';
  pins?: Pin[];
  showRoute?: boolean;
  pickup?: Coord;
  drop?: Coord;
};

export default function RealMap(props: Props) {
  const { pickup, drop, variant } = props;
  // If no coordinates provided, fall back to the MockMap so existing screens still look great
  if (!pickup && !drop) return <MockMap {...props} />;

  const region = pickup
    ? { latitude: pickup.lat, longitude: pickup.lng, latitudeDelta: 0.05, longitudeDelta: 0.05 }
    : { latitude: 28.6139, longitude: 77.209, latitudeDelta: 0.08, longitudeDelta: 0.08 };

  return (
    <View style={styles.container}>
      <MapView
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={region}
        showsUserLocation
        showsMyLocationButton={false}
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
