import React from 'react';
import { View, Text, StyleSheet, ImageBackground, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, font } from '@/src/theme';
import Button from '@/src/components/Button';

const HERO = 'https://images.unsplash.com/photo-1621503237436-5e1ec872ab03?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMzJ8MHwxfHNlYXJjaHwyfHx3b21lbiUyMHJpZGluZyUyMHNjb290ZXIlMjBjaXR5fGVufDB8fHx8MTc4NDcwMjU5NHww&ixlib=rb-4.1.0&q=85';

export default function Welcome() {
  const router = useRouter();
  return (
    <View style={styles.container} testID="welcome-screen">
      <ImageBackground source={{ uri: HERO }} style={styles.hero} resizeMode="cover">
        <LinearGradient
          colors={['transparent', 'rgba(38,34,35,0.4)', 'rgba(38,34,35,0.95)']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.top}>
          <View style={styles.badge}>
            <Ionicons name="shield-checkmark" size={14} color={colors.brandPrimary} />
            <Text style={styles.badgeText}>Women only • Verified riders</Text>
          </View>
        </View>
        <View style={styles.bottom}>
          <Text style={styles.title}>HerRide</Text>
          <Text style={styles.subtitle}>
            Safe, empowering bike rides — by women, for women.
          </Text>
          <Pressable
            testID="role-customer-btn"
            style={styles.roleCard}
            onPress={() => router.push({ pathname: '/(auth)/phone', params: { role: 'customer' } })}
          >
            <View style={styles.roleIcon}><Ionicons name="person" size={22} color={colors.brandPrimary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.roleTitle}>I'm a Rider (Customer)</Text>
              <Text style={styles.roleDesc}>Book verified women riders instantly</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.onSurfaceSecondary} />
          </Pressable>
          <Pressable
            testID="role-rider-btn"
            style={styles.roleCard}
            onPress={() => router.push({ pathname: '/(auth)/phone', params: { role: 'rider' } })}
          >
            <View style={styles.roleIcon}><Ionicons name="bicycle" size={22} color={colors.brandPrimary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.roleTitle}>I'm a Captain (Driver)</Text>
              <Text style={styles.roleDesc}>Earn on your terms. Get verified & drive.</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.onSurfaceSecondary} />
          </Pressable>
          <Pressable testID="admin-link" onPress={() => router.push('/admin-login')} style={{ alignSelf: 'center', marginTop: spacing.md }}>
            <Text style={styles.adminLink}>Admin Dashboard →</Text>
          </Pressable>
        </View>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceInverse },
  hero: { flex: 1, justifyContent: 'space-between' },
  top: { paddingTop: 60, paddingHorizontal: spacing.lg, alignItems: 'flex-start' },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 6, paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: radius.pill,
  },
  badgeText: { fontSize: 12, fontWeight: '700', color: colors.brandPrimary },
  bottom: { padding: spacing.lg, paddingBottom: 40, gap: spacing.md },
  title: { color: '#fff', fontSize: 44, fontWeight: '800', letterSpacing: -1 },
  subtitle: { color: 'rgba(255,255,255,0.85)', fontSize: 16, marginBottom: spacing.md },
  roleCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    backgroundColor: '#fff', padding: spacing.lg, borderRadius: radius.lg,
  },
  roleIcon: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandTertiary,
    alignItems: 'center', justifyContent: 'center',
  },
  roleTitle: { fontSize: 16, fontWeight: '700', color: colors.onSurface },
  roleDesc: { fontSize: 13, color: colors.onSurfaceSecondary, marginTop: 2 },
  adminLink: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '600' },
});
