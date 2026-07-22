import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { colors, spacing, radius } from '../theme';
import { api } from '../api/client';
import { showToast } from './Toast';
import { useAuth } from '../context/AuthContext';

const TOPUPS = [100, 200, 500, 1000];

export default function WalletScreen() {
  const [wallet, setWallet] = useState<any>(null);
  const [txns, setTxns] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const { user } = useAuth();

  const load = async () => {
    try { const r = await api('/wallet'); setWallet(r.wallet); setTxns(r.transactions || []); } catch {}
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  const topup = async (amt: number) => {
    try {
      await api('/wallet/topup', { method: 'POST', body: JSON.stringify({ amount: amt }) });
      showToast(`Added ₹${amt} to wallet`, 'success');
      load();
    } catch (e: any) { showToast(e.message, 'error'); }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor="#fff" />}
      >
        <LinearGradient colors={[colors.brandPrimary, colors.brandSecondary]} style={styles.hero}>
          <Text style={styles.heroLabel}>{user?.role === 'rider' ? 'Rider Earnings Balance' : 'HerRide Wallet Balance'}</Text>
          <Text style={styles.heroBalance} testID="wallet-balance">₹{wallet?.balance?.toFixed(2) || '0.00'}</Text>
          <Text style={styles.heroSub}>{wallet?.currency || 'INR'}</Text>
        </LinearGradient>
        {user?.role === 'customer' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Top-up</Text>
            <View style={styles.topupRow}>
              {TOPUPS.map(a => (
                <Pressable key={a} style={styles.topupBtn} onPress={() => topup(a)} testID={`topup-${a}`}>
                  <Text style={styles.topupText}>+ ₹{a}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          {txns.length === 0 ? (
            <Text style={styles.empty}>No transactions yet</Text>
          ) : (
            txns.map(t => {
              const isCredit = t.amount > 0;
              return (
                <View key={t.id} style={styles.txn}>
                  <View style={[styles.txnIcon, { backgroundColor: isCredit ? colors.success + '22' : colors.brandTertiary }]}>
                    <Ionicons name={t.type === 'topup' ? 'arrow-down' : t.type === 'earning' ? 'trending-up' : 'bicycle'} size={18} color={isCredit ? colors.success : colors.brandPrimary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.txnTitle}>{t.type === 'topup' ? 'Wallet Top-up' : t.type === 'earning' ? 'Ride earning' : 'Ride payment'}</Text>
                    <Text style={styles.txnDate}>{new Date(t.created_at).toLocaleString()}</Text>
                  </View>
                  <Text style={[styles.txnAmt, { color: isCredit ? colors.success : colors.onSurface }]}>{isCredit ? '+' : ''}₹{Math.abs(t.amount).toFixed(2)}</Text>
                </View>
              );
            })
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
  heroBalance: { color: '#fff', fontSize: 40, fontWeight: '800', marginTop: 4, letterSpacing: -1 },
  heroSub: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600' },
  section: { paddingHorizontal: spacing.lg, marginTop: spacing.md, gap: spacing.md },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.onSurface, textTransform: 'uppercase', letterSpacing: 0.5 },
  topupRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  topupBtn: { paddingHorizontal: spacing.lg, paddingVertical: 12, borderRadius: radius.pill, backgroundColor: colors.brandTertiary },
  topupText: { color: colors.brandPrimary, fontWeight: '700', fontSize: 14 },
  txn: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderColor: colors.divider },
  txnIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  txnTitle: { fontSize: 14, fontWeight: '700', color: colors.onSurface },
  txnDate: { fontSize: 11, color: colors.onSurfaceSecondary, marginTop: 2 },
  txnAmt: { fontSize: 15, fontWeight: '800' },
  empty: { fontSize: 14, color: colors.onSurfaceSecondary, textAlign: 'center', paddingVertical: spacing.xl },
});
