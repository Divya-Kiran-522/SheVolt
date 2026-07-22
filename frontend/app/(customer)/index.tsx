import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, radius } from '@/src/theme';
import MockMap from '@/src/components/RealMap';
import { useAuth } from '@/src/context/AuthContext';
import { api } from '@/src/api/client';
import { showToast } from '@/src/components/Toast';
import { useDeviceLocation } from '@/src/hooks/useDeviceLocation';

const QUICK = [
  { icon: 'home' as const, label: 'Home', addr: '221B Baker Street' },
  { icon: 'briefcase' as const, label: 'Work', addr: 'Cyber Hub, Gurugram' },
  { icon: 'heart' as const, label: 'Mom\'s', addr: 'DLF Phase 3' },
];

export default function CustomerHome() {
  const { user } = useAuth();
  const router = useRouter();
  const [active, setActive] = useState<any>(null);
  const { coords, loading: locLoading } = useDeviceLocation();

  const load = async () => {
    try { const r = await api('/rides/active'); setActive(r); } catch {}
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  return (
    <View style={styles.container} testID="customer-home">
      <View style={styles.mapWrap}>
        <MockMap
          pickup={coords || undefined}
          currentLocation={coords || undefined}
          pins={[{ top: '35%', left: '30%', icon: 'flag' }, { top: '60%', left: '65%', icon: 'location', color: colors.brandSecondary }]}
          showRoute
        />
      </View>

      <SafeAreaView style={styles.headerAbs} edges={['top']} pointerEvents="box-none">
        <View style={styles.header}>
          <Pressable style={styles.headerBtn} onPress={() => router.push('/(customer)/profile')} testID="menu-btn">
            <Ionicons name="menu" size={22} color={colors.onSurface} />
          </Pressable>
          <View style={styles.helloPill}>
            <Text style={styles.helloText}>Hi {user?.name?.split(' ')[0] || 'there'} 👋</Text>
          </View>
          <Pressable style={[styles.headerBtn, { backgroundColor: colors.error }]} onPress={async () => { try { await api('/sos', { method: 'POST', body: '{}' }); showToast('SOS alert sent to control room', 'success'); } catch (e: any) { showToast(e.message, 'error'); } }} testID="sos-quick">
            <Ionicons name="warning" size={20} color="#fff" />
          </Pressable>
        </View>
      </SafeAreaView>

      <View style={styles.sheet} testID="home-sheet">
        <View style={styles.handle} />
        {active ? (
          <Pressable style={styles.activeCard} onPress={() => router.push(`/ride/${active.id}`)} testID="active-ride-card">
            <View style={styles.activeDot} />
            <View style={{ flex: 1 }}>
              <Text style={styles.activeTitle}>Ride in progress</Text>
              <Text style={styles.activeSub}>Tap to view live tracking</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.brandPrimary} />
          </Pressable>
        ) : (
          <>
            <Pressable style={styles.searchBar} onPress={() => router.push({ pathname: '/book', params: coords ? { plat: String(coords.lat), plng: String(coords.lng), plabel: coords.label || 'Current Location' } : {} })} testID="where-to-btn">
              <Ionicons name="search" size={20} color={colors.brandPrimary} />
              <Text style={styles.searchText}>Where to?</Text>
              <View style={styles.nowPill}><Text style={styles.nowPillText}>{locLoading ? '…' : 'Now'}</Text></View>
            </Pressable>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
              {QUICK.map((q, i) => (
                <Pressable key={i} style={styles.quickCard} onPress={() => router.push('/book')} testID={`quick-${q.label}`}>
                  <View style={styles.quickIcon}><Ionicons name={q.icon} size={18} color={colors.brandPrimary} /></View>
                  <View>
                    <Text style={styles.quickLabel}>{q.label}</Text>
                    <Text style={styles.quickAddr} numberOfLines={1}>{q.addr}</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.actionsRow}>
              <Pressable style={styles.action} onPress={() => router.push({ pathname: '/book', params: coords ? { plat: String(coords.lat), plng: String(coords.lng), plabel: coords.label || 'Current Location' } : {} })} testID="book-now-btn">
                <Ionicons name="flash" size={20} color="#fff" />
                <Text style={styles.actionText}>Book Now</Text>
              </Pressable>
              <Pressable style={[styles.action, { backgroundColor: colors.surfaceSecondary }]} onPress={() => router.push({ pathname: '/book', params: { schedule: '1', ...(coords ? { plat: String(coords.lat), plng: String(coords.lng), plabel: coords.label || 'Current Location' } : {}) } })} testID="schedule-btn">
                <Ionicons name="calendar" size={20} color={colors.brandPrimary} />
                <Text style={[styles.actionText, { color: colors.brandPrimary }]}>Schedule</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  mapWrap: { flex: 1 },
  headerAbs: { position: 'absolute', top: 0, left: 0, right: 0 },
  header: { flexDirection: 'row', paddingHorizontal: spacing.lg, paddingTop: spacing.sm, alignItems: 'center', gap: spacing.sm },
  headerBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  helloPill: { flex: 1, alignItems: 'center' },
  helloText: { fontSize: 14, fontWeight: '700', color: colors.onSurface, backgroundColor: 'rgba(255,255,255,0.95)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, paddingBottom: spacing.md, marginTop: -20, gap: spacing.md, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: -4 } },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, alignSelf: 'center', marginBottom: 4 },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.md, height: 56, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md },
  searchText: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.onSurfaceSecondary },
  nowPill: { backgroundColor: colors.brandPrimary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  nowPillText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  quickRow: { gap: spacing.sm, paddingRight: spacing.lg },
  quickCard: { flexDirection: 'row', gap: 8, alignItems: 'center', padding: 10, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, minWidth: 180, maxWidth: 220 },
  quickIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.brandTertiary, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { fontSize: 13, fontWeight: '700', color: colors.onSurface },
  quickAddr: { fontSize: 11, color: colors.onSurfaceSecondary, maxWidth: 140 },
  actionsRow: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1, height: 52, backgroundColor: colors.brandPrimary, borderRadius: radius.pill, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  activeCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.brandTertiary, padding: spacing.lg, borderRadius: radius.md },
  activeDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.success },
  activeTitle: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  activeSub: { fontSize: 13, color: colors.onSurfaceSecondary },
});
