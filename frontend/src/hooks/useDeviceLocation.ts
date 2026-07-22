import { useCallback, useEffect, useState } from 'react';
import * as Location from 'expo-location';
import { Platform } from 'react-native';

export type DeviceCoords = { lat: number; lng: number; label?: string };

type State = {
  coords: DeviceCoords | null;
  loading: boolean;
  error: string | null;
  permission: 'granted' | 'denied' | 'undetermined' | 'restricted';
  canAskAgain: boolean;
};

const DEFAULT: DeviceCoords = { lat: 28.6139, lng: 77.209, label: 'Delhi (default)' };

export function useDeviceLocation(auto = true) {
  const [state, setState] = useState<State>({
    coords: null,
    loading: false,
    error: null,
    permission: 'undetermined',
    canAskAgain: true,
  });

  const refresh = useCallback(async () => {
    setState(s => ({ ...s, loading: true, error: null }));
    try {
      // On web, expo-location uses the browser Geolocation API — works but requires HTTPS + user gesture.
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setState({
          coords: DEFAULT,
          loading: false,
          error: 'Location permission denied — using default city center.',
          permission: perm.status,
          canAskAgain: perm.canAskAgain ?? true,
        });
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Platform.OS === 'web' ? Location.Accuracy.Balanced : Location.Accuracy.High,
      });
      let label = 'Current Location';
      try {
        const rev = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        const r = rev?.[0];
        if (r) {
          label = [r.name, r.street, r.city].filter(Boolean).slice(0, 2).join(', ') || label;
        }
      } catch {}
      setState({
        coords: { lat: pos.coords.latitude, lng: pos.coords.longitude, label },
        loading: false,
        error: null,
        permission: 'granted',
        canAskAgain: true,
      });
    } catch (e: any) {
      setState({
        coords: DEFAULT,
        loading: false,
        error: e?.message || 'Could not read location.',
        permission: 'undetermined',
        canAskAgain: true,
      });
    }
  }, []);

  useEffect(() => {
    if (auto) refresh();
  }, [auto, refresh]);

  return { ...state, refresh };
}
