import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { colors, spacing, radius } from '@/src/theme';
import { api } from '@/src/api/client';

function statusColor(s: string) {
  if (s === 'completed') return colors.success;
  if (s === 'cancelled') return colors.error;
  if (s === 'in_progress' || s === 'accepted') return colors.brandPrimary;
  return colors.warning;
}

export default function Rides() {
  const [rides, setRides] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  const load = async () => {
    try { const r = await api('/rides/history'); setRides(r || []); } catch {}
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>My Rides</Text>
        <Text style={styles.count}>{rides.length} total</Text>
      </View>
      <FlatList
        data={rides}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={colors.brandPrimary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <View style={styles.emptyIcon}><Ionicons name="bicycle" size={40} color={colors.brandPrimary} /></View>
            <Text style={styles.emptyTitle}>No rides yet</Text>
            <Text style={styles.emptyText}>Book your first HerRide from the Home tab.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => router.push(`/ride/${item.id}`)} testID={`ride-${item.id}`}>
            <View style={styles.rowTop}>
              <View style={[styles.statusPill, { backgroundColor: statusColor(item.status) + '22' }]}>
                <Text style={[styles.statusText, { color: statusColor(item.status) }]}>{item.status.replace('_', ' ')}</Text>
              </View>
              <Text style={styles.fare}>₹{item.fare?.toFixed(0)}</Text>
            </View>
            <View style={{ marginTop: spacing.md, gap: 6 }}>
              <View style={styles.locRow}>
                <View style={[styles.locDot, { backgroundColor: colors.success }]} />
                <Text style={styles.locText} numberOfLines={1}>{item.pickup?.label || 'Pickup'}</Text>
              </View>
              <View style={styles.dashLine} />
              <View style={styles.locRow}>
                <View style={[styles.locDot, { backgroundColor: colors.brandPrimary }]} />
                <Text style={styles.locText} numberOfLines={1}>{item.drop?.label || 'Drop'}</Text>
              </View>
            </View>
            <View style={styles.rowBottom}>
              <Text style={styles.meta}>{new Date(item.created_at).toLocaleDateString()} • {item.distance_km} km</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceTertiary} />
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  title: { fontSize: 28, fontWeight: '800', color: colors.onSurface },
  count: { fontSize: 13, color: colors.onSurfaceSecondary, fontWeight: '600' },
  empty: { alignItems: 'center', marginTop: 60, gap: spacing.md },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.brandTertiary, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.onSurface },
  emptyText: { fontSize: 14, color: colors.onSurfaceSecondary, textAlign: 'center', paddingHorizontal: spacing.xl },
  card: { padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.divider },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  statusText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  fare: { fontSize: 18, fontWeight: '800', color: colors.onSurface },
  locRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  locDot: { width: 10, height: 10, borderRadius: 5 },
  locText: { flex: 1, fontSize: 14, color: colors.onSurface, fontWeight: '500' },
  dashLine: { width: 1, height: 12, borderLeftWidth: 1, borderColor: colors.borderStrong, borderStyle: 'dashed', marginLeft: 4 },
  rowBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderColor: colors.divider },
  meta: { fontSize: 12, color: colors.onSurfaceSecondary, fontWeight: '600' },
});
