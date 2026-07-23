import React from 'react';
import { View, Text, StyleSheet, Pressable, RefreshControl, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, spacing, radius } from '@/src/theme';
import MockMap from '@/src/components/RealMap';
import Button from '@/src/components/Button';
import { api } from '@/src/api/client';
import { useAuth } from '@/src/context/AuthContext';
import { useRiderRealtime } from '@/src/context/RiderRealtimeContext';
import { showToast } from '@/src/components/Toast';
import { useDeviceLocation } from '@/src/hooks/useDeviceLocation';

export default function RiderHome() {
  const { user } = useAuth();
  const { online, toggleOnline, pending, activeRide, refresh } = useRiderRealtime();
  const { coords } = useDeviceLocation();
  const router = useRouter();
  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = async () => { setRefreshing(true); await refresh(); setRefreshing(false); };

  return (
    <View style={styles.container} testID="rider-home">
      <View style={styles.mapWrap}>
        <MockMap
          variant={online ? 'light' : 'dark'}
          currentLocation={coords || undefined}
          pins={online ? [{ top: '40%', left: '30%', icon: 'person' }, { top: '55%', left: '65%', icon: 'person' }] : []}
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
          <Pressable
            style={[styles.headerBtn, { backgroundColor: colors.error }]}
            testID="sos-quick"
            onPress={() => api('/sos', { method: 'POST', body: '{}' }).then(() => showToast('SOS alert sent', 'success')).catch(() => {})}
          >
            <Ionicons name="warning" size={20} color="#fff" />
          </Pressable>
        </View>
      </SafeAreaView>

      <ScrollView
        style={styles.sheet}
        contentContainerStyle={{ paddingBottom: spacing.md, gap: spacing.md }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brandPrimary} />}
      >
        <View style={styles.handle} />
        {activeRide ? (
          <Pressable style={styles.activeCard} onPress={() => router.push(`/ride/${activeRide.id}`)} testID="active-ride">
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
                <Text style={styles.emptyDesc}>You&apos;re online. New rides will appear here automatically.</Text>
              </View>
            ) : (
              pending.map((p) => (
                <View key={p.id} style={styles.reqCard} testID={`req-${p.id}`}>
                  <View style={styles.reqIcon}><Ionicons name="location" size={20} color={colors.brandPrimary} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.reqCust}>{p.customer_name}</Text>
                    <Text style={styles.reqRoute} numberOfLines={1}>{p.pickup?.label || 'Pickup'} → {p.drop?.label || 'Drop'}</Text>
                  </View>
                  <Text style={styles.reqFare}>₹{p.fare?.toFixed(0)}</Text>
                </View>
              ))
            )}
          </>
        ) : (
          <View style={styles.offlineCard}>
            <Text style={styles.offlineTitle}>You&apos;re offline</Text>
            <Text style={styles.offlineDesc}>Go online to start receiving ride requests from women customers near you.</Text>
            <Button testID="go-online-btn" title="Go Online" onPress={toggleOnline} />
          </View>
        )}
      </ScrollView>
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
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -20, paddingHorizontal: spacing.lg, paddingTop: spacing.md, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: -4 } },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, alignSelf: 'center' },
  statsRow: { flexDirection: 'row', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary },
  stat: { flex: 1, alignItems: 'center' },
  statDiv: { width: 1, backgroundColor: colors.borderStrong },
  statVal: { fontSize: 18, fontWeight: '800', color: colors.onSurface },
  statLbl: { fontSize: 11, color: colors.onSurfaceSecondary, marginTop: 2 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.onSurfaceSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  emptyCard: { alignItems: 'center', gap: 6, padding: spacing.xl, borderRadius: radius.md, backgroundColor: colors.brandTertiary },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  emptyDesc: { fontSize: 12, color: colors.onSurfaceSecondary, textAlign: 'center' },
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
});
