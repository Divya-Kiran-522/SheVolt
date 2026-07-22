import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Animated, Easing, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { colors, spacing, radius } from '@/src/theme';
import Button from '@/src/components/Button';
import { api } from '@/src/api/client';
import { useAuth } from '@/src/context/AuthContext';
import { showToast } from '@/src/components/Toast';

// On web there is no camera. To keep the demo honest (backend now REJECTS non-female / unreadable images),
// we fetch a real portrait photo and convert it to base64 so the GPT-4o vision path runs on a real image.
const WEB_DEMO_SELFIE_URL = 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&q=60';

async function fetchAsBase64(url: string): Promise<string> {
  const res = await fetch(url);
  const blob = await res.blob();
  return await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(new Error('Could not read demo image'));
    r.readAsDataURL(blob);
  });
}

type Phase = 'idle' | 'scanning' | 'verified' | 'failed';

export default function FaceVerify() {
  const router = useRouter();
  const { role, phone, otp, name, email } = useLocalSearchParams<{
    role: string; phone: string; otp: string; name: string; email: string;
  }>();
  const [phase, setPhase] = useState<Phase>('idle');
  const [loading, setLoading] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [selfie, setSelfie] = useState<string | null>(null);
  const [failReason, setFailReason] = useState<string>('');
  const [verifyMeta, setVerifyMeta] = useState<any>(null);
  const cameraRef = useRef<CameraView | null>(null);
  const scanY = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const { login } = useAuth();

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

  const requestCam = async () => {
    if (Platform.OS === 'web') { showToast('Camera unavailable in web preview — using demo selfie', 'info'); return true; }
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        showToast('Camera permission required for face verification', 'error');
        return false;
      }
    }
    return true;
  };

  const runVerification = async (b64: string) => {
    setLoading(true);
    setPhase('scanning');
    try {
      const dataUrl = b64.startsWith('data:') ? b64 : `data:image/jpeg;base64,${b64}`;
      if (role === 'rider') {
        // Rider: preflight AI verification now, then continue to docs upload.
        const verdict = await api('/verify/face', { method: 'POST', body: JSON.stringify({ selfie_base64: dataUrl }) });
        setSelfie(dataUrl);
        setVerifyMeta(verdict);
        setPhase('verified');
        setLoading(false);
        return;
      }
      const res = await api('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ phone, otp, name, email: email || null, role, selfie_base64: dataUrl }),
      });
      setVerifyMeta(res.user?.face_verification);
      await login(res.token, res.user);
      setPhase('verified');
      showToast('Verified! Welcome to HerRide', 'success');
    } catch (e: any) {
      let reason = e.message || 'Verification failed';
      try {
        const parsed = JSON.parse(reason);
        if (parsed?.message) reason = parsed.message;
      } catch {}
      setFailReason(reason);
      setPhase('failed');
    } finally {
      setLoading(false);
    }
  };

  const startScan = async () => {
    // Web preview / no camera → fetch a real portrait photo and send it to the real AI verifier.
    if (Platform.OS === 'web' || !permission?.granted) {
      if (Platform.OS !== 'web') {
        const ok = await requestCam();
        if (!ok) return;
      }
      setPhase('scanning');
      try {
        const dataUrl = await fetchAsBase64(WEB_DEMO_SELFIE_URL);
        await runVerification(dataUrl);
      } catch (e: any) {
        setFailReason(e.message || 'Could not fetch demo image');
        setPhase('failed');
      }
      return;
    }
    setPhase('scanning');
    try {
      const photo = await cameraRef.current!.takePictureAsync({ base64: true, quality: 0.5, skipProcessing: true });
      if (!photo?.base64) throw new Error('Could not capture selfie');
      await runVerification(photo.base64);
    } catch (e: any) {
      setFailReason(e.message || 'Could not capture selfie');
      setPhase('failed');
    }
  };

  const finish = async () => {
    if (role !== 'rider') {
      // Customer already logged in when register succeeded
      return;
    }
    router.push({ pathname: '/(auth)/rider-docs', params: { role, phone, otp, name, email, selfie: selfie || '' } });
  };

  const translateY = scanY.interpolate({ inputRange: [0, 1], outputRange: [-100, 100] });

  const showCameraPreview = Platform.OS !== 'web' && permission?.granted;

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
            {showCameraPreview && phase !== 'verified' ? (
              <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="front"
              />
            ) : phase === 'verified' ? (
              <View style={{ alignItems: 'center', gap: 8 }}>
                <View style={styles.checkCircle}><Ionicons name="checkmark" size={44} color="#fff" /></View>
                <Text style={styles.verifiedText}>Verified{verifyMeta?.gender ? ` • ${verifyMeta.gender}` : ''}</Text>
              </View>
            ) : phase === 'failed' ? (
              <View style={{ alignItems: 'center', gap: 8, paddingHorizontal: 20 }}>
                <View style={styles.failCircle}><Ionicons name="close" size={44} color="#fff" /></View>
                <Text style={styles.failText}>Verification failed</Text>
              </View>
            ) : (
              <Ionicons name="person-outline" size={100} color={colors.brandPrimary} />
            )}
            {phase === 'scanning' && (
              <Animated.View style={[styles.scanline, { transform: [{ translateY }] }]} />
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
          {phase === 'verified' && verifyMeta && (
            <View style={styles.pillOk}>
              <Ionicons name="shield-checkmark" size={14} color="#fff" />
              <Text style={styles.pillOkText}>
                {verifyMeta.provider === 'openai/gpt-4o' ? 'GPT-4o vision • ' : ''}
                Liveness {(Number(verifyMeta.liveness_score || 0.9) * 100).toFixed(0)}% • {(Number(verifyMeta.confidence || 0.9) * 100).toFixed(0)}% confidence
              </Text>
            </View>
          )}
          {phase === 'failed' && (
            <Text style={styles.failReason} numberOfLines={4}>{failReason}</Text>
          )}
        </View>
      </View>
      <View style={styles.footer}>
        {phase === 'idle' && <Button testID="start-scan-btn" title={Platform.OS === 'web' ? 'Verify (demo mode)' : 'Start Verification'} onPress={startScan} />}
        {phase === 'scanning' && <Button title="Scanning..." disabled loading />}
        {phase === 'verified' && (
          role === 'rider'
            ? <Button testID="finish-verify-btn" title="Next: Upload Documents" onPress={finish} />
            : <Button testID="finish-verify-btn" title="Enter HerRide" onPress={() => {}} disabled />
        )}
        {phase === 'failed' && (
          <View style={{ gap: 8 }}>
            <Button testID="retry-scan-btn" title="Try again" onPress={() => { setPhase('idle'); setFailReason(''); }} />
            <Button title="Back" variant="ghost" onPress={() => router.back()} />
          </View>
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
  verifiedText: { fontSize: 15, fontWeight: '700', color: colors.success },
  failCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center' },
  failText: { fontSize: 15, fontWeight: '700', color: colors.error },
  failReason: { fontSize: 13, color: colors.error, textAlign: 'center', paddingHorizontal: spacing.lg, fontWeight: '600' },
  status: { marginTop: spacing.xl, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  statusText: { fontSize: 15, color: colors.onSurfaceSecondary, fontWeight: '600' },
  pillOk: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: colors.success, paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.pill },
  pillOkText: { color: '#fff', fontWeight: '700', fontSize: 11 },
  footer: { padding: spacing.lg },
});
