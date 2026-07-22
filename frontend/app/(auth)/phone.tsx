import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, radius, font } from '@/src/theme';
import Button from '@/src/components/Button';
import { api } from '@/src/api/client';
import { showToast } from '@/src/components/Toast';

export default function PhoneScreen() {
  const router = useRouter();
  const { role } = useLocalSearchParams<{ role: string }>();
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    const full = `+91${phone}`;
    if (phone.length !== 10) {
      showToast('Enter a valid 10-digit number', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await api('/auth/send-otp', { method: 'POST', body: JSON.stringify({ phone: full }) });
      showToast(`OTP: ${res.dev_otp} (dev)`, 'success');
      router.push({ pathname: '/(auth)/otp', params: { role, phone: full } });
    } catch (e: any) {
      showToast(e.message || 'Failed', 'error');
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
          <Text style={styles.roleTag}>{role === 'rider' ? 'Captain sign-up' : 'Rider sign-up'}</Text>
          <Text style={styles.title}>Enter your{'\n'}phone number</Text>
          <Text style={styles.subtitle}>We'll send you a verification code (OTP).</Text>
          <View style={styles.inputRow}>
            <View style={styles.cc}><Text style={styles.ccText}>🇮🇳 +91</Text></View>
            <TextInput
              testID="phone-input"
              value={phone}
              onChangeText={(v) => setPhone(v.replace(/[^0-9]/g, '').slice(0, 10))}
              placeholder="98765 43210"
              placeholderTextColor={colors.onSurfaceTertiary}
              keyboardType="number-pad"
              style={styles.input}
              autoFocus
            />
          </View>
          <Text style={styles.note}>By continuing, you agree to HerRide's Terms & Privacy. Women-only platform.</Text>
        </View>
        <View style={styles.footer}>
          <Button testID="send-otp-btn" title="Send OTP" onPress={handleSend} loading={loading} disabled={phone.length !== 10} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  back: { padding: spacing.md, marginLeft: spacing.sm },
  content: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  roleTag: { color: colors.brandPrimary, fontWeight: '700', fontSize: 13, textTransform: 'uppercase', letterSpacing: 1 },
  title: { fontSize: 32, fontWeight: '800', color: colors.onSurface, marginTop: spacing.sm, letterSpacing: -0.5 },
  subtitle: { fontSize: 15, color: colors.onSurfaceSecondary, marginTop: spacing.sm, marginBottom: spacing.xl },
  inputRow: { flexDirection: 'row', gap: spacing.sm },
  cc: { paddingHorizontal: spacing.md, paddingVertical: 14, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, justifyContent: 'center' },
  ccText: { fontSize: 16, fontWeight: '600', color: colors.onSurface },
  input: { flex: 1, paddingHorizontal: spacing.md, paddingVertical: 14, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, fontSize: 18, color: colors.onSurface, fontWeight: '600' },
  note: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: spacing.lg },
  footer: { padding: spacing.lg },
});
