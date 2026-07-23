import { useCallback, useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';
import { Platform } from 'react-native';

export type DeviceCoords = {
  lat: number;
  lng: number;
  label?: string;
  accuracy?: number | null;
  heading?: number | null;
  speed?: number | null;
  timestamp?: number;
};

type PermissionState = 'granted' | 'denied' | 'undetermined' | 'restricted';

type State = {
  coords: DeviceCoords | null;
  loading: boolean;
  error: string | null;
  permission: PermissionState;
  canAskAgain: boolean;
  watching: boolean;
};

export type UseDeviceLocationOptions = {
  /** Request permission + first fix on mount (default true). */
  auto?: boolean;
  /** Continuously watch GPS updates (default true on native, false on web). */
  watch?: boolean;
  /** Minimum movement in meters before emitting an update. */
  distanceIntervalMeters?: number;
  /** Desired time between updates in ms (Android / best-effort). */
  timeIntervalMs?: number;
};

const DEFAULT: DeviceCoords = { lat: 28.6139, lng: 77.209, label: 'Delhi (default)' };

async function reverseLabel(lat: number, lng: number): Promise<string> {
  try {
    const rev = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    const r = rev?.[0];
    if (r) {
      return [r.name, r.street, r.city].filter(Boolean).slice(0, 2).join(', ') || 'Current Location';
    }
  } catch {
    // ignore geocode failures — coords still usable
  }
  return 'Current Location';
}

function toCoords(pos: Location.LocationObject, label?: string): DeviceCoords {
  return {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    label: label || 'Current Location',
    accuracy: pos.coords.accuracy,
    heading: pos.coords.heading,
    speed: pos.coords.speed,
    timestamp: pos.timestamp,
  };
}

/**
 * Real-time device location via expo-location (Android / iOS / web).
 * Uses high-accuracy GPS on native and `watchPositionAsync` for live updates.
 */
export function useDeviceLocation(options: UseDeviceLocationOptions | boolean = true) {
  const opts: UseDeviceLocationOptions =
    typeof options === 'boolean' ? { auto: options } : options;

  const auto = opts.auto !== false;
  const watch = opts.watch ?? Platform.OS !== 'web';
  const distanceInterval = opts.distanceIntervalMeters ?? 8;
  const timeInterval = opts.timeIntervalMs ?? 2000;

  const [state, setState] = useState<State>({
    coords: null,
    loading: false,
    error: null,
    permission: 'undetermined',
    canAskAgain: true,
    watching: false,
  });

  const subRef = useRef<Location.LocationSubscription | null>(null);
  const labelRef = useRef<string>('Current Location');
  const lastGeocodeAt = useRef(0);

  const stopWatching = useCallback(() => {
    subRef.current?.remove();
    subRef.current = null;
    setState((s) => (s.watching ? { ...s, watching: false } : s));
  }, []);

  const startWatching = useCallback(async () => {
    if (Platform.OS === 'web') return;
    stopWatching();
    try {
      subRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval,
          timeInterval,
          mayShowUserSettingsDialog: true,
        },
        (pos) => {
          const now = Date.now();
          // Refresh reverse-geocode label occasionally, not every GPS tick
          const shouldGeocode = now - lastGeocodeAt.current > 45000;
          if (shouldGeocode) {
            lastGeocodeAt.current = now;
            reverseLabel(pos.coords.latitude, pos.coords.longitude).then((label) => {
              labelRef.current = label;
              setState((s) => ({
                ...s,
                coords: toCoords(pos, label),
                loading: false,
                error: null,
                permission: 'granted',
                watching: true,
              }));
            });
          } else {
            setState((s) => ({
              ...s,
              coords: toCoords(pos, labelRef.current),
              loading: false,
              error: null,
              permission: 'granted',
              watching: true,
            }));
          }
        },
      );
      setState((s) => ({ ...s, watching: true }));
    } catch (e: any) {
      setState((s) => ({
        ...s,
        watching: false,
        error: e?.message || 'Could not watch location.',
      }));
    }
  }, [distanceInterval, timeInterval, stopWatching]);

  const refresh = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        stopWatching();
        setState({
          coords: DEFAULT,
          loading: false,
          error: 'Location permission denied — using default city center.',
          permission: perm.status as PermissionState,
          canAskAgain: perm.canAskAgain ?? true,
          watching: false,
        });
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Platform.OS === 'web' ? Location.Accuracy.Balanced : Location.Accuracy.High,
      });
      const label = await reverseLabel(pos.coords.latitude, pos.coords.longitude);
      labelRef.current = label;
      lastGeocodeAt.current = Date.now();

      setState({
        coords: toCoords(pos, label),
        loading: false,
        error: null,
        permission: 'granted',
        canAskAgain: true,
        watching: false,
      });

      if (watch) {
        await startWatching();
      }
    } catch (e: any) {
      stopWatching();
      setState({
        coords: DEFAULT,
        loading: false,
        error: e?.message || 'Could not read location.',
        permission: 'undetermined',
        canAskAgain: true,
        watching: false,
      });
    }
  }, [watch, startWatching, stopWatching]);

  useEffect(() => {
    if (auto) refresh();
    return () => stopWatching();
  }, [auto, refresh, stopWatching]);

  return { ...state, refresh, stopWatching, startWatching };
}
