import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, spacing, radius } from '@/src/theme';
import { api, getAdminToken, setAdminToken } from '@/src/api/client';
import { showToast } from '@/src/components/Toast';

type Tab = 'overview' | 'users' | 'rides' | 'sos';

export default function Admin() {
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [rides, setRides] = useState<any[]>([]);
  const [sos, setSos] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [userFilter, setUserFilter] = useState<'all' | 'customer' | 'rider'>('all');
  const [ready, setReady] = useState(false);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const t = await getAdminToken();
      if (!t) { router.replace('/admin-login'); return; }
      setReady(true);
    })();
  }, []);

  const load = async () => {
    try {
      const [s, u, r, so] = await Promise.all([
        api('/admin/stats', { admin: true }),
        api(`/admin/users${userFilter !== 'all' ? `?role=${userFilter}` : ''}`, { admin: true }),
        api('/admin/rides', { admin: true }),
        api('/admin/sos', { admin: true }),
      ]);
      setStats(s); setUsers(u); setRides(r); setSos(so);
    } catch (e: any) {
      if (/401|403|Invalid admin token|Admin only/i.test(e.message || '')) {
        await setAdminToken(null);
        router.replace('/admin-login');
      } else {
        showToast(e.message || 'Failed to load', 'error');
      }
    }
  };
  useEffect(() => { if (ready) load(); }, [userFilter, ready]);

  const logout = async () => { await setAdminToken(null); router.replace('/admin-login'); };

  if (!ready) {
    return <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}><ActivityIndicator color={colors.brandPrimary} /></View>;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} testID="admin-back"><Ionicons name="chevron-back" size={26} color={colors.onSurface} /></Pressable>
        <Text style={styles.title}>Admin Dashboard</Text>
        <Pressable onPress={logout} testID="admin-logout"><Ionicons name="log-out-outline" size={22} color={colors.error} /></Pressable>
      </View>
      <View style={styles.tabs} testID="admin-tabs">
        {(['overview', 'users', 'rides', 'sos'] as Tab[]).map(t => (
          <Pressable key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && styles.tabActive]} testID={`tab-${t}`}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>{t.toUpperCase()}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40, gap: spacing.md }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={colors.brandPrimary} />}
      >
        {tab === 'overview' && stats && (
          <>
            <View style={styles.grid}>
              <StatCard icon="people" label="Customers" value={stats.customers} testID="stat-customers" />
              <StatCard icon="bicycle" label="Riders" value={stats.riders} testID="stat-riders" />
              <StatCard icon="shield-checkmark" label="Verified Riders" value={stats.verified_riders} />
              <StatCard icon="radio" label="Online Riders" value={stats.online_riders} accent={colors.success} />
              <StatCard icon="car" label="Total Rides" value={stats.total_rides} />
              <StatCard icon="checkmark-done" label="Completed" value={stats.completed_rides} />
              <StatCard icon="flash" label="Active Rides" value={stats.active_rides} accent={colors.brandPrimary} />
              <StatCard icon="warning" label="Active SOS" value={stats.active_sos} accent={colors.error} />
            </View>
            <View style={styles.revenueCard}>
              <Text style={styles.revenueLabel}>Total Revenue</Text>
              <Text style={styles.revenueVal}>₹{stats.revenue?.toFixed(2)}</Text>
            </View>
          </>
        )}
        {tab === 'users' && (
          <>
            <View style={styles.filterRow}>
              {(['all', 'customer', 'rider'] as const).map(f => (
                <Pressable key={f} onPress={() => setUserFilter(f)} style={[styles.chip, userFilter === f && styles.chipActive]} testID={`filter-${f}`}>
                  <Text style={[styles.chipText, userFilter === f && styles.chipTextActive]}>{f.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>
            {users.length === 0 ? <Text style={styles.empty}>No users</Text> : users.map(u => (
              <View key={u.id} style={styles.rowCard}>
                <View style={styles.avatar}><Text style={styles.avatarText}>{u.name?.[0]?.toUpperCase()}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{u.name}</Text>
                  <Text style={styles.rowSub}>{u.phone} • {u.role} • {u.role === 'rider' ? u.rider?.verification_status : 'active'}</Text>
                </View>
                <Text style={styles.roleTag}>{u.role === 'rider' ? '🏍️' : '👤'}</Text>
              </View>
            ))}
          </>
        )}
        {tab === 'rides' && (
          <>
            {rides.length === 0 ? <Text style={styles.empty}>No rides</Text> : rides.map(r => (
              <View key={r.id} style={styles.rowCard}>
                <View style={[styles.avatar, { backgroundColor: colors.surfaceSecondary }]}>
                  <Ionicons name="bicycle" size={20} color={colors.brandPrimary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{r.customer_name} → {r.rider_name || 'Unassigned'}</Text>
                  <Text style={styles.rowSub}>{r.pickup?.label} → {r.drop?.label}</Text>
                  <Text style={styles.rowSub}>{new Date(r.created_at).toLocaleString()}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.rowFare}>₹{r.fare?.toFixed(0)}</Text>
                  <Text style={[styles.statusChip, { color: r.status === 'completed' ? colors.success : r.status === 'cancelled' ? colors.error : colors.brandPrimary }]}>{r.status}</Text>
                </View>
              </View>
            ))}
          </>
        )}
        {tab === 'sos' && (
          <>
            {sos.length === 0 ? <Text style={styles.empty}>No SOS events 🎉</Text> : sos.map(s => (
              <View key={s.id} style={[styles.rowCard, { backgroundColor: colors.error + '10' }]}>
                <View style={[styles.avatar, { backgroundColor: colors.error }]}>
                  <Ionicons name="warning" size={20} color="#fff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{s.user_name} ({s.role})</Text>
                  <Text style={styles.rowSub}>{s.message || 'SOS triggered'}</Text>
                  <Text style={styles.rowSub}>{new Date(s.created_at).toLocaleString()}</Text>
                </View>
                <Text style={[styles.statusChip, { color: colors.error }]}>ACTIVE</Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const StatCard = ({ icon, label, value, accent, testID }: any) => (
  <View style={styles.statCard} testID={testID}>
    <View style={[styles.statIcon, { backgroundColor: (accent || colors.brandPrimary) + '22' }]}>
      <Ionicons name={icon} size={20} color={accent || colors.brandPrimary} />
    </View>
    <Text style={styles.statVal}>{value}</Text>
    <Text style={styles.statLbl}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, justifyContent: 'space-between' },
  title: { fontSize: 20, fontWeight: '800', color: colors.onSurface },
  tabs: { flexDirection: 'row', paddingHorizontal: spacing.lg, gap: 6, marginBottom: spacing.sm },
  tab: { flex: 1, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.surfaceSecondary, alignItems: 'center' },
  tabActive: { backgroundColor: colors.brandPrimary },
  tabText: { fontSize: 11, fontWeight: '800', color: colors.onSurfaceSecondary, letterSpacing: 0.5 },
  tabTextActive: { color: '#fff' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  statCard: { width: '47%', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, gap: 6 },
  statIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  statVal: { fontSize: 22, fontWeight: '800', color: colors.onSurface },
  statLbl: { fontSize: 12, color: colors.onSurfaceSecondary, fontWeight: '600' },
  revenueCard: { padding: spacing.lg, borderRadius: radius.md, backgroundColor: colors.brandPrimary },
  revenueLabel: { fontSize: 13, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },
  revenueVal: { fontSize: 30, fontWeight: '800', color: '#fff', marginTop: 4 },
  filterRow: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceSecondary },
  chipActive: { backgroundColor: colors.brandPrimary },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.onSurfaceSecondary },
  chipTextActive: { color: '#fff' },
  rowCard: { flexDirection: 'row', gap: spacing.md, alignItems: 'center', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandPrimary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 18 },
  rowName: { fontSize: 14, fontWeight: '700', color: colors.onSurface },
  rowSub: { fontSize: 12, color: colors.onSurfaceSecondary, marginTop: 2 },
  rowFare: { fontSize: 15, fontWeight: '800', color: colors.onSurface },
  statusChip: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 4 },
  roleTag: { fontSize: 20 },
  empty: { textAlign: 'center', color: colors.onSurfaceSecondary, marginTop: 40 },
});
