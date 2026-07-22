import React, { useRef, useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, radius } from '@/src/theme';
import Button from '@/src/components/Button';
import { api } from '@/src/api/client';
import { useAuth } from '@/src/context/AuthContext';
import { showToast } from '@/src/components/Toast';

export default function OtpScreen() {
  const router = useRouter();
  const { role, phone } = useLocalSearchParams<{ role: string; phone: string }>();
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const inputRef = useRef<TextInput>(null);

  const handleVerify = async () => {
    if (otp.length !== 6) return;
    setLoading(true);
    try {
      const res = await api('/auth/verify-otp', { method: 'POST', body: JSON.stringify({ phone, otp }) });
      if (res.exists) {
        // Existing user - check role match
        if (res.user.role !== role) {
          showToast(`This number is registered as ${res.user.role}`, 'error');
          setLoading(false);
          return;
        }
        await login(res.token, res.user);
        showToast('Welcome back!', 'success');
      } else {
        router.push({ pathname: '/(auth)/register', params: { role, phone, otp } });
      }
    } catch (e: any) {
      showToast(e.message || 'Invalid OTP', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <Pressable style={styles.back} onPress={() => router.back()} testID="back-btn">
          <Ionicons name="chevron-back" size={26} color={colors.onSurface} />
        </Pressable>
        <View style={styles.content}>
          <Text style={styles.title}>Enter OTP</Text>
          <Text style={styles.subtitle}>Sent to {phone} • Use <Text style={styles.hint}>123456</Text> for demo</Text>
          <Pressable onPress={() => inputRef.current?.focus()} style={styles.boxRow} testID="otp-boxes">
            {Array.from({ length: 6 }).map((_, i) => (
              <View key={i} style={[styles.box, otp.length === i && styles.boxActive]}>
                <Text style={styles.boxText}>{otp[i] || ''}</Text>
              </View>
            ))}
          </Pressable>
          <TextInput
            ref={inputRef}
            testID="otp-input"
            value={otp}
            onChangeText={(v) => setOtp(v.replace(/[^0-9]/g, '').slice(0, 6))}
            keyboardType="number-pad"
            style={styles.hiddenInput}
            autoFocus
            maxLength={6}
          />
        </View>
        <View style={styles.footer}>
          <Button testID="verify-otp-btn" title="Verify" onPress={handleVerify} loading={loading} disabled={otp.length !== 6} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  back: { padding: spacing.md, marginLeft: spacing.sm },
  content: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  title: { fontSize: 32, fontWeight: '800', color: colors.onSurface, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: colors.onSurfaceSecondary, marginTop: spacing.sm, marginBottom: spacing.xl },
  hint: { fontWeight: '700', color: colors.brandPrimary },
  boxRow: { flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  box: { flex: 1, aspectRatio: 1, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'transparent' },
  boxActive: { borderColor: colors.brandPrimary, backgroundColor: colors.brandTertiary },
  boxText: { fontSize: 24, fontWeight: '800', color: colors.onSurface },
  hiddenInput: { position: 'absolute', opacity: 0, height: 1, width: 1 },
  footer: { padding: spacing.lg },
});
