import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { colors, spacing, radius } from '@/src/theme';
import { api } from '@/src/api/client';

export default function Earnings() {
  const [data, setData] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try { const r = await api('/riders/earnings'); setData(r); } catch {}
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor="#fff" />}
      >
        <LinearGradient colors={[colors.brandPrimary, colors.brandSecondary]} style={styles.hero}>
          <Text style={styles.heroLabel}>Today's Earnings</Text>
          <Text style={styles.heroBalance} testID="earnings-today">₹{data?.today?.toFixed(2) || '0.00'}</Text>
          <Text style={styles.heroSub}>{data?.rides_completed || 0} trips completed</Text>
        </LinearGradient>
        <View style={styles.cardsRow}>
          <View style={styles.card}>
            <Ionicons name="calendar" size={20} color={colors.brandPrimary} />
            <Text style={styles.cardLbl}>This Week</Text>
            <Text style={styles.cardVal}>₹{data?.week?.toFixed(2) || '0.00'}</Text>
          </View>
          <View style={styles.card}>
            <Ionicons name="trending-up" size={20} color={colors.brandPrimary} />
            <Text style={styles.cardLbl}>Lifetime</Text>
            <Text style={styles.cardVal}>₹{data?.total?.toFixed(2) || '0.00'}</Text>
          </View>
        </View>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Trip Earnings</Text>
          {(!data?.recent || data.recent.length === 0) ? (
            <Text style={styles.empty}>No earnings yet. Go online to start!</Text>
          ) : (
            data.recent.map((t: any) => (
              <View key={t.id} style={styles.txn}>
                <View style={styles.txnIcon}><Ionicons name="bicycle" size={18} color={colors.brandPrimary} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.txnTitle}>Trip completed</Text>
                  <Text style={styles.txnDate}>{new Date(t.created_at).toLocaleString()}</Text>
                </View>
                <Text style={styles.txnAmt}>+₹{t.amount.toFixed(2)}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  hero: { margin: spacing.lg, padding: spacing.lg, borderRadius: radius.lg },
  heroLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
  heroBalance: { color: '#fff', fontSize: 44, fontWeight: '800', marginTop: 4, letterSpacing: -1 },
  heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '600' },
  cardsRow: { flexDirection: 'row', paddingHorizontal: spacing.lg, gap: spacing.md },
  card: { flex: 1, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, gap: 6 },
  cardLbl: { fontSize: 12, color: colors.onSurfaceSecondary, fontWeight: '600' },
  cardVal: { fontSize: 20, fontWeight: '800', color: colors.onSurface },
  section: { paddingHorizontal: spacing.lg, marginTop: spacing.lg, gap: spacing.md },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.onSurface, textTransform: 'uppercase', letterSpacing: 0.5 },
  txn: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderColor: colors.divider },
  txnIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brandTertiary, alignItems: 'center', justifyContent: 'center' },
  txnTitle: { fontSize: 14, fontWeight: '700', color: colors.onSurface },
  txnDate: { fontSize: 11, color: colors.onSurfaceSecondary, marginTop: 2 },
  txnAmt: { fontSize: 15, fontWeight: '800', color: colors.success },
  empty: { fontSize: 14, color: colors.onSurfaceSecondary, textAlign: 'center', paddingVertical: spacing.xl },
});
