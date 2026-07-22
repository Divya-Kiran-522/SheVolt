import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius } from '../theme';
import { useAuth } from '../context/AuthContext';
import { showToast } from './Toast';

const ROWS: { icon: keyof typeof Ionicons.glyphMap; label: string; role?: 'customer' | 'rider' }[] = [
  { icon: 'people', label: 'Emergency Contacts' },
  { icon: 'shield-checkmark', label: 'Safety Center' },
  { icon: 'car-sport', label: 'My Bike', role: 'rider' },
  { icon: 'star', label: 'Ratings & Reviews' },
  { icon: 'card', label: 'Payment Methods', role: 'customer' },
  { icon: 'notifications', label: 'Notifications' },
  { icon: 'help-circle', label: 'Help & Support' },
  { icon: 'document-text', label: 'Terms & Privacy' },
];

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.hero}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{user?.name?.[0]?.toUpperCase() || '?'}</Text>
          </View>
          <Text style={styles.name} testID="profile-name">{user?.name}</Text>
          <Text style={styles.phone}>{user?.phone}</Text>
          <View style={styles.badges}>
            <View style={styles.badge}>
              <Ionicons name="shield-checkmark" size={12} color={colors.success} />
              <Text style={styles.badgeText}>Face Verified</Text>
            </View>
            <View style={[styles.badge, { backgroundColor: colors.brandTertiary }]}>
              <Text style={[styles.badgeText, { color: colors.brandPrimary }]}>{user?.role === 'rider' ? 'Captain' : 'Rider'}</Text>
            </View>
          </View>
        </View>
        {user?.role === 'rider' && user?.rider && (
          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statVal}>{user.rider.rating_avg?.toFixed(1) || '5.0'}★</Text>
              <Text style={styles.statLabel}>Rating</Text>
            </View>
            <View style={styles.statDiv} />
            <View style={styles.stat}>
              <Text style={styles.statVal}>{user.rider.total_rides || 0}</Text>
              <Text style={styles.statLabel}>Rides</Text>
            </View>
            <View style={styles.statDiv} />
            <View style={styles.stat}>
              <Text style={styles.statVal}>{user.rider.verification_status === 'verified' ? '✓' : '⏳'}</Text>
              <Text style={styles.statLabel}>KYC</Text>
            </View>
          </View>
        )}
        <View style={styles.list}>
          {ROWS.filter(r => !r.role || r.role === user?.role).map(r => (
            <Pressable key={r.label} style={styles.row} onPress={() => showToast('Coming soon', 'info')} testID={`row-${r.label}`}>
              <View style={styles.rowIcon}><Ionicons name={r.icon} size={20} color={colors.brandPrimary} /></View>
              <Text style={styles.rowLabel}>{r.label}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceTertiary} />
            </Pressable>
          ))}
        </View>
        <Pressable style={styles.logout} onPress={logout} testID="logout-btn">
          <Ionicons name="log-out-outline" size={18} color={colors.error} />
          <Text style={styles.logoutText}>Sign out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  hero: { alignItems: 'center', paddingTop: spacing.lg, paddingHorizontal: spacing.lg, gap: 8 },
  avatar: { width: 90, height: 90, borderRadius: 45, backgroundColor: colors.brandPrimary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 40, fontWeight: '800' },
  name: { fontSize: 22, fontWeight: '800', color: colors.onSurface, marginTop: spacing.sm },
  phone: { fontSize: 14, color: colors.onSurfaceSecondary },
  badges: { flexDirection: 'row', gap: 8, marginTop: 4 },
  badge: { flexDirection: 'row', gap: 4, alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.success + '22' },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.success },
  stats: { flexDirection: 'row', margin: spacing.lg, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary },
  stat: { flex: 1, alignItems: 'center' },
  statDiv: { width: 1, backgroundColor: colors.borderStrong },
  statVal: { fontSize: 18, fontWeight: '800', color: colors.onSurface },
  statLabel: { fontSize: 11, color: colors.onSurfaceSecondary, marginTop: 2 },
  list: { paddingHorizontal: spacing.lg, marginTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderColor: colors.divider },
  rowIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brandTertiary, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.onSurface },
  logout: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xl, paddingVertical: 12 },
  logoutText: { fontSize: 15, fontWeight: '700', color: colors.error },
});
