import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

export type Ride = {
  id: string;
  customer_id: string;
  customer_name?: string;
  rider_id?: string | null;
  status: string;
  fare: number;
  distance_km: number;
  duration_min: number;
  pickup?: { lat: number; lng: number; label?: string };
  drop?: { lat: number; lng: number; label?: string };
  ride_type?: string;
  created_at: string;
};

type Ctx = {
  online: boolean;
  toggleOnline: () => Promise<void>;
  pending: Ride[];
  activeRide: Ride | null;
  loading: boolean;
  refresh: () => Promise<void>;
  accept: (rideId: string) => Promise<Ride | null>;
  reject: (rideId: string) => void;
  dismissRequestModal: () => void;
  currentRequest: Ride | null;
  showRequestModal: boolean;
};

const POLL_MS = 2000;
const NOT_INITIALIZED = () => { throw new Error('RiderRealtime not initialized'); };

const RiderRealtimeCtx = createContext<Ctx>({
  online: false,
  toggleOnline: NOT_INITIALIZED as any,
  pending: [],
  activeRide: null,
  loading: false,
  refresh: NOT_INITIALIZED as any,
  accept: NOT_INITIALIZED as any,
  reject: NOT_INITIALIZED as any,
  dismissRequestModal: () => {},
  currentRequest: null,
  showRequestModal: false,
});

export const useRiderRealtime = () => useContext(RiderRealtimeCtx);

export const RiderRealtimeProvider = ({ children }: { children: React.ReactNode }) => {
  const { user, refresh: refreshAuth } = useAuth();
  const [online, setOnline] = useState<boolean>(!!user?.rider?.online);
  const [pending, setPending] = useState<Ride[]>([]);
  const [activeRide, setActiveRide] = useState<Ride | null>(null);
  const [loading, setLoading] = useState(false);
  const [currentRequest, setCurrentRequest] = useState<Ride | null>(null);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const rejectedIds = useRef<Set<string>>(new Set());
  const appStateRef = useRef(AppState.currentState);

  // Keep local online in sync when user context changes (e.g., after login / refresh)
  useEffect(() => {
    setOnline(!!user?.rider?.online);
  }, [user?.rider?.online]);

  const fetchState = useCallback(async () => {
    if (!user || user.role !== 'rider') return;
    // Skip when app is background to save battery
    if (appStateRef.current !== 'active') return;
    try {
      const [pRes, aRes] = await Promise.all([
        online ? api('/rides/pending') : Promise.resolve([]),
        api('/rides/active'),
      ]);
      const nextPending = (Array.isArray(pRes) ? pRes : []) as Ride[];
      setPending(nextPending);
      setActiveRide((aRes as Ride | null) || null);
    } catch {
      // swallow — will retry on next tick
    }
  }, [online, user?.id]);

  // Poll while rider is authenticated
  useEffect(() => {
    if (!user || user.role !== 'rider') return;
    let cancelled = false;
    const tick = async () => {
      if (!cancelled) await fetchState();
    };
    tick(); // immediate
    const id = setInterval(tick, POLL_MS);
    return () => { cancelled = true; clearInterval(id); };
  }, [fetchState, user?.id, user?.role]);

  // Auto-open the incoming-request modal the moment a new pending ride shows up
  useEffect(() => {
    if (!online || activeRide || showRequestModal || currentRequest) return;
    const next = pending.find(p => !rejectedIds.current.has(p.id));
    if (next) {
      setCurrentRequest(next);
      setShowRequestModal(true);
    }
  }, [pending, online, activeRide, showRequestModal, currentRequest]);

  // Track app state so we don't hammer the server in background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      appStateRef.current = s;
      if (s === 'active') fetchState();
    });
    return () => sub.remove();
  }, [fetchState]);

  const toggleOnline = useCallback(async () => {
    if (!user || user.role !== 'rider') return;
    const target = !online;
    try {
      setLoading(true);
      await api('/riders/status', { method: 'POST', body: JSON.stringify({ online: target }) });
      setOnline(target);
      refreshAuth();
      // Immediate fetch after status change
      setTimeout(fetchState, 100);
    } finally {
      setLoading(false);
    }
  }, [online, user, refreshAuth, fetchState]);

  const accept = useCallback(async (rideId: string) => {
    try {
      const ride = await api(`/rides/${rideId}/accept`, { method: 'POST' });
      setShowRequestModal(false);
      setCurrentRequest(null);
      setActiveRide(ride);
      setPending(prev => prev.filter(p => p.id !== rideId));
      return ride;
    } catch (e) {
      // Ride was taken by someone else or cancelled — clear it locally
      rejectedIds.current.add(rideId);
      setShowRequestModal(false);
      setCurrentRequest(null);
      setPending(prev => prev.filter(p => p.id !== rideId));
      throw e;
    }
  }, []);

  const reject = useCallback((rideId: string) => {
    rejectedIds.current.add(rideId);
    setShowRequestModal(false);
    setCurrentRequest(null);
  }, []);

  const dismissRequestModal = useCallback(() => {
    if (currentRequest) rejectedIds.current.add(currentRequest.id);
    setShowRequestModal(false);
    setCurrentRequest(null);
  }, [currentRequest]);

  return (
    <RiderRealtimeCtx.Provider
      value={{
        online,
        toggleOnline,
        pending,
        activeRide,
        loading,
        refresh: fetchState,
        accept,
        reject,
        dismissRequestModal,
        currentRequest,
        showRequestModal,
      }}
    >
      {children}
    </RiderRealtimeCtx.Provider>
  );
};
