import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, radius } from '@/src/theme';
import Button from '@/src/components/Button';
import { showToast } from '@/src/components/Toast';

export default function Register() {
  const router = useRouter();
  const { role, phone, otp } = useLocalSearchParams<{ role: string; phone: string; otp: string }>();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  const proceed = () => {
    if (name.trim().length < 2) { showToast('Please enter your name', 'error'); return; }
    router.push({ pathname: '/(auth)/face-verify', params: { role, phone, otp, name, email } });
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <Pressable style={styles.back} onPress={() => router.back()} testID="back-btn">
          <Ionicons name="chevron-back" size={26} color={colors.onSurface} />
        </Pressable>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>Just a few details to get you started.</Text>

          <Text style={styles.label}>Full Name</Text>
          <TextInput
            testID="name-input"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Priya Sharma"
            placeholderTextColor={colors.onSurfaceTertiary}
            style={styles.input}
          />
          <Text style={styles.label}>Email (optional)</Text>
          <TextInput
            testID="email-input"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={colors.onSurfaceTertiary}
            style={styles.input}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <View style={styles.infoBox}>
            <Ionicons name="shield-checkmark" size={20} color={colors.brandPrimary} />
            <Text style={styles.infoText}>
              Next you'll do a quick <Text style={{ fontWeight: '700' }}>AI face + gender verification</Text> to confirm you're a woman. HerRide is a women-only platform.
            </Text>
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <Button testID="continue-btn" title="Continue to Face Verification" onPress={proceed} disabled={!name.trim()} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  back: { padding: spacing.md, marginLeft: spacing.sm },
  title: { fontSize: 30, fontWeight: '800', color: colors.onSurface, letterSpacing: -0.5 },
  subtitle: { fontSize: 15, color: colors.onSurfaceSecondary, marginTop: spacing.sm, marginBottom: spacing.xl },
  label: { fontSize: 13, fontWeight: '700', color: colors.onSurfaceSecondary, marginTop: spacing.md, marginBottom: spacing.sm, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { paddingHorizontal: spacing.md, paddingVertical: 14, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, fontSize: 16, color: colors.onSurface, fontWeight: '500' },
  infoBox: { flexDirection: 'row', gap: 10, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.brandTertiary, marginTop: spacing.xl },
  infoText: { flex: 1, fontSize: 13, color: colors.onSurface, lineHeight: 18 },
  footer: { padding: spacing.lg, borderTopWidth: 1, borderColor: colors.divider },
});
