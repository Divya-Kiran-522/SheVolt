import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { colors, spacing, radius } from '@/src/theme';
import RealMap from '@/src/components/RealMap';
import Button from '@/src/components/Button';
import { api } from '@/src/api/client';
import { useAuth } from '@/src/context/AuthContext';
import { showToast } from '@/src/components/Toast';
import { useDeviceLocation } from '@/src/hooks/useDeviceLocation';

export default function RiderHome() {
  const { user, refresh } = useAuth();
  const [online, setOnline] = useState(user?.rider?.online || false);
  const [pending, setPending] = useState<any[]>([]);
  const [showRequest, setShowRequest] = useState(false);
  const [current, setCurrent] = useState<any>(null);
  const [active, setActive] = useState<any>(null);
  const { coords } = useDeviceLocation({ auto: true, watch: true, distanceIntervalMeters: 12, timeIntervalMs: 3000 });
  const router = useRouter();

  const loadPending = async () => {
    if (!online) { setPending([]); return; }
    try { const r = await api('/rides/pending'); setPending(r || []); } catch {}
    try { const a = await api('/rides/active'); setActive(a); } catch {}
  };

  useFocusEffect(useCallback(() => { loadPending(); }, [online]));

  useEffect(() => {
    if (!online) return;
    const t = setInterval(loadPending, 4000);
    return () => clearInterval(t);
  }, [online]);

  // Push live GPS to backend while online (captain presence)
  useEffect(() => {
    if (!online || !coords) return;
    const sync = async () => {
      try {
        await api('/riders/status', {
          method: 'POST',
          body: JSON.stringify({
            online: true,
            location: { lat: coords.lat, lng: coords.lng, label: coords.label },
          }),
        });
      } catch {}
    };
    sync();
    const t = setInterval(sync, 12000);
    return () => clearInterval(t);
  }, [online, coords?.lat, coords?.lng]);

  // Auto-show incoming request popup
  useEffect(() => {
    if (online && pending.length && !current && !active && !showRequest) {
      setCurrent(pending[0]);
      setShowRequest(true);
    }
  }, [pending, online]);

  const toggleOnline = async () => {
    try {
      const payload: any = { online: !online };
      if (coords) payload.location = { lat: coords.lat, lng: coords.lng, label: coords.label };
      await api('/riders/status', { method: 'POST', body: JSON.stringify(payload) });
      setOnline(!online);
      showToast(!online ? 'You are online' : 'You are offline', 'success');
      refresh();
    } catch (e: any) { showToast(e.message, 'error'); }
  };

  const accept = async () => {
    try {
      const r = await api(`/rides/${current.id}/accept`, { method: 'POST' });
      setShowRequest(false);
      setCurrent(null);
      router.push(`/ride/${r.id}`);
    } catch (e: any) { showToast(e.message, 'error'); }
  };
  const reject = () => { setShowRequest(false); setCurrent(null); };

  return (
    <View style={styles.container} testID="rider-home">
      <View style={styles.mapWrap}>
        <RealMap
          variant={online ? 'light' : 'dark'}
          currentLocation={coords || undefined}
          followUser={online}
          showMyLocationButton
        />
      </View>

      <SafeAreaView style={styles.headerAbs} edges={['top']} pointerEvents="box-none">
        <View style={styles.header}>
          <Pressable style={styles.headerBtn} onPress={() => router.push('/(rider)/profile')} testID="menu-btn">
            <Ionicons name="menu" size={22} color={colors.onSurface} />
          </Pressable>
          <Pressable style={[styles.togglePill, online ? styles.togglePillOn : styles.togglePillOff]} onPress={toggleOnline} testID="online-toggle">
            <View style={[styles.toggleDot, { backgroundColor: online ? colors.success : colors.onSurfaceTertiary }]} />
            <Text style={styles.toggleText}>{online ? 'ONLINE' : 'OFFLINE'}</Text>
          </Pressable>
          <Pressable style={[styles.headerBtn, { backgroundColor: colors.error }]} testID="sos-quick" onPress={() => api('/sos', { method: 'POST', body: '{}' }).then(() => showToast('SOS alert sent', 'success')).catch(() => {})}>
            <Ionicons name="warning" size={20} color="#fff" />
          </Pressable>
        </View>
      </SafeAreaView>

      <View style={styles.sheet}>
        <View style={styles.handle} />
        {active ? (
          <Pressable style={styles.activeCard} onPress={() => router.push(`/ride/${active.id}`)} testID="active-ride">
            <View style={styles.activeDot} />
            <View style={{ flex: 1 }}>
              <Text style={styles.activeTitle}>Active ride in progress</Text>
              <Text style={styles.activeSub}>Tap to open navigation</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.brandPrimary} />
          </Pressable>
        ) : online ? (
          <>
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Text style={styles.statVal}>{pending.length}</Text>
                <Text style={styles.statLbl}>Requests</Text>
              </View>
              <View style={styles.statDiv} />
              <View style={styles.stat}>
                <Text style={styles.statVal}>{user?.rider?.rating_avg?.toFixed(1) || '5.0'}★</Text>
                <Text style={styles.statLbl}>Rating</Text>
              </View>
              <View style={styles.statDiv} />
              <View style={styles.stat}>
                <Text style={styles.statVal}>{user?.rider?.total_rides || 0}</Text>
                <Text style={styles.statLbl}>Trips</Text>
              </View>
            </View>
            <Text style={styles.sectionTitle}>Nearby Requests</Text>
            {pending.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="hourglass" size={28} color={colors.brandPrimary} />
                <Text style={styles.emptyTitle}>Waiting for requests…</Text>
                <Text style={styles.emptyDesc}>You're online. New rides will appear here.</Text>
              </View>
            ) : (
              pending.map((p) => (
                <Pressable key={p.id} style={styles.reqCard} onPress={() => { setCurrent(p); setShowRequest(true); }} testID={`req-${p.id}`}>
                  <View style={styles.reqIcon}><Ionicons name="location" size={20} color={colors.brandPrimary} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.reqCust}>{p.customer_name}</Text>
                    <Text style={styles.reqRoute} numberOfLines={1}>{p.pickup?.label || 'Pickup'} → {p.drop?.label || 'Drop'}</Text>
                  </View>
                  <Text style={styles.reqFare}>₹{p.fare?.toFixed(0)}</Text>
                </Pressable>
              ))
            )}
          </>
        ) : (
          <View style={styles.offlineCard}>
            <Text style={styles.offlineTitle}>You're offline</Text>
            <Text style={styles.offlineDesc}>Go online to start receiving ride requests from women customers near you.</Text>
            <Button testID="go-online-btn" title="Go Online" onPress={toggleOnline} />
          </View>
        )}
      </View>

      {/* Incoming Request Modal */}
      <Modal transparent visible={showRequest} animationType="slide" onRequestClose={reject}>
        <View style={styles.modalOverlay}>
          <View style={styles.reqModal} testID="request-modal">
            <View style={styles.reqBadge}>
              <Ionicons name="flash" size={14} color="#fff" />
              <Text style={styles.reqBadgeText}>NEW RIDE REQUEST</Text>
            </View>
            <Text style={styles.reqFareBig}>₹{current?.fare?.toFixed(0)}</Text>
            <Text style={styles.reqMeta}>{current?.distance_km} km • ~{Math.round(current?.duration_min || 0)} min</Text>
            <View style={styles.reqLocs}>
              <View style={styles.locRow}>
                <View style={[styles.locDot, { backgroundColor: colors.success }]} />
                <Text style={styles.locText} numberOfLines={1}>{current?.pickup?.label || 'Pickup'}</Text>
              </View>
              <View style={styles.dashLine} />
              <View style={styles.locRow}>
                <View style={[styles.locDot, { backgroundColor: colors.brandPrimary }]} />
                <Text style={styles.locText} numberOfLines={1}>{current?.drop?.label || 'Drop'}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable style={[styles.rejectBtn]} onPress={reject} testID="reject-btn"><Text style={styles.rejectText}>Reject</Text></Pressable>
              <Pressable style={[styles.acceptBtn]} onPress={accept} testID="accept-btn"><Text style={styles.acceptText}>Accept</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  mapWrap: { flex: 1 },
  headerAbs: { position: 'absolute', top: 0, left: 0, right: 0 },
  header: { flexDirection: 'row', paddingHorizontal: spacing.lg, paddingTop: spacing.sm, alignItems: 'center', gap: spacing.sm },
  headerBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  togglePill: { flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: radius.pill },
  togglePillOn: { backgroundColor: '#fff' },
  togglePillOff: { backgroundColor: colors.surfaceInverse },
  toggleDot: { width: 10, height: 10, borderRadius: 5 },
  toggleText: { fontSize: 13, fontWeight: '800', color: colors.onSurface, letterSpacing: 1 },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, paddingBottom: spacing.xl, marginTop: -20, gap: spacing.md, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: -4 } },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, alignSelf: 'center' },
  statsRow: { flexDirection: 'row', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary },
  stat: { flex: 1, alignItems: 'center' },
  statDiv: { width: 1, backgroundColor: colors.borderStrong },
  statVal: { fontSize: 18, fontWeight: '800', color: colors.onSurface },
  statLbl: { fontSize: 11, color: colors.onSurfaceSecondary, marginTop: 2 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.onSurfaceSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  emptyCard: { alignItems: 'center', gap: 6, padding: spacing.xl, borderRadius: radius.md, backgroundColor: colors.brandTertiary },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  emptyDesc: { fontSize: 12, color: colors.onSurfaceSecondary },
  reqCard: { flexDirection: 'row', gap: spacing.md, alignItems: 'center', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary },
  reqIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brandTertiary, alignItems: 'center', justifyContent: 'center' },
  reqCust: { fontSize: 14, fontWeight: '700', color: colors.onSurface },
  reqRoute: { fontSize: 12, color: colors.onSurfaceSecondary, marginTop: 2 },
  reqFare: { fontSize: 16, fontWeight: '800', color: colors.brandPrimary },
  offlineCard: { alignItems: 'center', gap: spacing.md, padding: spacing.xl },
  offlineTitle: { fontSize: 20, fontWeight: '800', color: colors.onSurface },
  offlineDesc: { fontSize: 14, color: colors.onSurfaceSecondary, textAlign: 'center' },
  activeCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.brandTertiary, padding: spacing.lg, borderRadius: radius.md },
  activeDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.success },
  activeTitle: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  activeSub: { fontSize: 13, color: colors.onSurfaceSecondary },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  reqModal: { backgroundColor: '#fff', padding: spacing.xl, borderTopLeftRadius: 28, borderTopRightRadius: 28, gap: spacing.md, alignItems: 'stretch' },
  reqBadge: { flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-start', backgroundColor: colors.brandPrimary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  reqBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  reqFareBig: { fontSize: 44, fontWeight: '800', color: colors.onSurface, letterSpacing: -1 },
  reqMeta: { fontSize: 13, color: colors.onSurfaceSecondary, marginTop: -8 },
  reqLocs: { padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, gap: 4 },
  locRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  locDot: { width: 10, height: 10, borderRadius: 5 },
  locText: { flex: 1, fontSize: 14, color: colors.onSurface, fontWeight: '500' },
  dashLine: { width: 1, height: 12, borderLeftWidth: 1, borderColor: colors.borderStrong, borderStyle: 'dashed', marginLeft: 4 },
  rejectBtn: { flex: 1, height: 52, borderRadius: radius.pill, backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
  rejectText: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  acceptBtn: { flex: 2, height: 52, borderRadius: radius.pill, backgroundColor: colors.brandPrimary, alignItems: 'center', justifyContent: 'center' },
  acceptText: { fontSize: 15, fontWeight: '800', color: '#fff' },
});
