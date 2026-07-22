import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius } from '@/src/theme';
import Button from '@/src/components/Button';
import { api, setAdminToken } from '@/src/api/client';
import { showToast } from '@/src/components/Toast';

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) { showToast('Enter admin credentials', 'error'); return; }
    setLoading(true);
    try {
      const res = await api('/admin/login', { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase(), password }) });
      await setAdminToken(res.token);
      showToast('Welcome, admin', 'success');
      router.replace('/admin');
    } catch (e: any) {
      showToast(e.message || 'Login failed', 'error');
    } finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <Pressable style={styles.back} onPress={() => router.back()} testID="admin-login-back">
          <Ionicons name="chevron-back" size={26} color={colors.onSurface} />
        </Pressable>
        <View style={styles.body}>
          <View style={styles.logo}><Ionicons name="shield" size={30} color="#fff" /></View>
          <Text style={styles.title}>Admin Dashboard</Text>
          <Text style={styles.subtitle}>Sign in with your ops credentials.</Text>

          <Text style={styles.label}>Email</Text>
          <TextInput
            testID="admin-email-input"
            value={email}
            onChangeText={setEmail}
            placeholder="admin@herride.app"
            placeholderTextColor={colors.onSurfaceTertiary}
            style={styles.input}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Text style={styles.label}>Password</Text>
          <View style={styles.pwRow}>
            <TextInput
              testID="admin-password-input"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={colors.onSurfaceTertiary}
              style={[styles.input, { flex: 1 }]}
              secureTextEntry={!showPw}
            />
            <Pressable style={styles.eye} onPress={() => setShowPw(v => !v)}>
              <Ionicons name={showPw ? 'eye-off' : 'eye'} size={20} color={colors.onSurfaceSecondary} />
            </Pressable>
          </View>
          <View style={styles.hint}>
            <Ionicons name="information-circle" size={16} color={colors.brandPrimary} />
            <Text style={styles.hintText}>Default seeded admin: admin@herride.app / HerRide@2026!</Text>
          </View>
        </View>
        <View style={styles.footer}>
          <Button testID="admin-login-btn" title="Sign in" onPress={submit} loading={loading} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  back: { padding: spacing.md, marginLeft: spacing.sm },
  body: { flex: 1, paddingHorizontal: spacing.lg, gap: 8 },
  logo: { width: 60, height: 60, borderRadius: 16, backgroundColor: colors.brandPrimary, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  title: { fontSize: 30, fontWeight: '800', color: colors.onSurface, marginTop: spacing.md, letterSpacing: -0.5 },
  subtitle: { fontSize: 15, color: colors.onSurfaceSecondary, marginBottom: spacing.lg },
  label: { fontSize: 13, fontWeight: '700', color: colors.onSurfaceSecondary, marginTop: spacing.md, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { paddingHorizontal: spacing.md, paddingVertical: 14, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, fontSize: 16, color: colors.onSurface, fontWeight: '500' },
  pwRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eye: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.surfaceSecondary },
  hint: { flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: spacing.md, padding: 10, borderRadius: radius.md, backgroundColor: colors.brandTertiary },
  hintText: { flex: 1, fontSize: 12, color: colors.onSurface, fontWeight: '600' },
  footer: { padding: spacing.lg },
});
