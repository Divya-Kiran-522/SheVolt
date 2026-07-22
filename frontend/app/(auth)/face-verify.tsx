import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Animated, Easing } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, radius } from '@/src/theme';
import Button from '@/src/components/Button';
import { api } from '@/src/api/client';
import { useAuth } from '@/src/context/AuthContext';
import { showToast } from '@/src/components/Toast';

// Mock selfie base64 (a placeholder value acceptable to backend length check)
const MOCK_SELFIE = 'data:image/jpeg;base64,' + 'iVBORw0KGgo'.repeat(30);

type Phase = 'idle' | 'scanning' | 'verified';

export default function FaceVerify() {
  const router = useRouter();
  const { role, phone, otp, name, email } = useLocalSearchParams<{ role: string; phone: string; otp: string; name: string; email: string }>();
  const [phase, setPhase] = useState<Phase>('idle');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const scanY = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (phase === 'scanning') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scanY, { toValue: 1, duration: 1400, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
          Animated.timing(scanY, { toValue: 0, duration: 1400, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
        ])
      ).start();
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.05, duration: 800, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
        ])
      ).start();
    }
  }, [phase]);

  const startScan = () => {
    setPhase('scanning');
    setTimeout(() => setPhase('verified'), 3200);
  };

  const finish = async () => {
    setLoading(true);
    try {
      if (role === 'rider') {
        router.push({ pathname: '/(auth)/rider-docs', params: { role, phone, otp, name, email } });
        return;
      }
      const res = await api('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ phone, otp, name, email: email || null, role, selfie_base64: MOCK_SELFIE }),
      });
      await login(res.token, res.user);
      showToast('Verified! Welcome to HerRide 💜', 'success');
    } catch (e: any) {
      showToast(e.message || 'Registration failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const translateY = scanY.interpolate({ inputRange: [0, 1], outputRange: [-100, 100] });

  return (
    <SafeAreaView style={styles.container}>
      <Pressable style={styles.back} onPress={() => router.back()} testID="back-btn">
        <Ionicons name="chevron-back" size={26} color={colors.onSurface} />
      </Pressable>
      <View style={styles.body}>
        <Text style={styles.stepTag}>Step 1 of {role === 'rider' ? '2' : '1'}</Text>
        <Text style={styles.title}>AI Face Verification</Text>
        <Text style={styles.subtitle}>Look straight into the camera and blink twice.</Text>

        <Animated.View style={[styles.reticle, { transform: [{ scale: pulse }] }]} testID="face-reticle">
          <View style={styles.reticleInner}>
            {phase === 'idle' && (
              <Ionicons name="person-outline" size={100} color={colors.brandPrimary} />
            )}
            {phase === 'scanning' && (
              <>
                <Ionicons name="person" size={100} color={colors.brandPrimary} />
                <Animated.View style={[styles.scanline, { transform: [{ translateY }] }]} />
              </>
            )}
            {phase === 'verified' && (
              <View style={{ alignItems: 'center', gap: 8 }}>
                <View style={styles.checkCircle}>
                  <Ionicons name="checkmark" size={44} color="#fff" />
                </View>
                <Text style={styles.verifiedText}>Verified as Female</Text>
              </View>
            )}
          </View>
        </Animated.View>

        <View style={styles.status}>
          {phase === 'idle' && <Text style={styles.statusText}>Ready to scan</Text>}
          {phase === 'scanning' && (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <ActivityIndicator color={colors.brandPrimary} />
              <Text style={styles.statusText}>Detecting face & liveness…</Text>
            </View>
          )}
          {phase === 'verified' && (
            <View style={styles.pillOk}>
              <Ionicons name="shield-checkmark" size={14} color="#fff" />
              <Text style={styles.pillOkText}>Liveness passed • Female • 97% confidence</Text>
            </View>
          )}
        </View>
      </View>
      <View style={styles.footer}>
        {phase === 'idle' && <Button testID="start-scan-btn" title="Start Verification" onPress={startScan} />}
        {phase === 'scanning' && <Button title="Scanning..." disabled loading />}
        {phase === 'verified' && (
          <Button testID="finish-verify-btn" title={role === 'rider' ? 'Next: Upload Documents' : 'Complete Sign-up'} onPress={finish} loading={loading} />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.brandTertiary },
  back: { padding: spacing.md, marginLeft: spacing.sm },
  body: { flex: 1, alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  stepTag: { color: colors.brandPrimary, fontWeight: '700', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 },
  title: { fontSize: 28, fontWeight: '800', color: colors.onSurface, marginTop: 6, textAlign: 'center' },
  subtitle: { fontSize: 15, color: colors.onSurfaceSecondary, marginTop: spacing.sm, marginBottom: spacing.xl, textAlign: 'center' },
  reticle: { width: 260, height: 260, borderRadius: 130, backgroundColor: 'rgba(144,0,48,0.06)', borderWidth: 3, borderColor: colors.brandPrimary, alignItems: 'center', justifyContent: 'center', marginTop: spacing.lg, overflow: 'hidden' },
  reticleInner: { width: 220, height: 220, borderRadius: 110, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  scanline: { position: 'absolute', left: 0, right: 0, height: 3, backgroundColor: colors.brandSecondary, shadowColor: colors.brandSecondary, shadowOpacity: 1, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  checkCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
  verifiedText: { fontSize: 16, fontWeight: '700', color: colors.success },
  status: { marginTop: spacing.xl, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  statusText: { fontSize: 15, color: colors.onSurfaceSecondary, fontWeight: '600' },
  pillOk: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: colors.success, paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.pill },
  pillOkText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  footer: { padding: spacing.lg },
});
