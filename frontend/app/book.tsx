import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, ActivityIndicator, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, spacing, radius } from '@/src/theme';
import MockMap from '@/src/components/RealMap';
import Button from '@/src/components/Button';
import { api } from '@/src/api/client';
import { showToast } from '@/src/components/Toast';
import { useDeviceLocation } from '@/src/hooks/useDeviceLocation';

const SUGGESTIONS = [
  { label: 'Cyber Hub, Gurugram', lat: 28.4949, lng: 77.089 },
  { label: 'Connaught Place, Delhi', lat: 28.6315, lng: 77.2167 },
  { label: 'IGI Airport T3', lat: 28.5562, lng: 77.1000 },
  { label: 'Saket, Delhi', lat: 28.5245, lng: 77.2066 },
  { label: 'Noida Sector 18', lat: 28.5706, lng: 77.3272 },
];

type Step = 'destination' | 'estimate' | 'confirming';

export default function Book() {
  const router = useRouter();
  const { schedule, plat, plng, plabel } = useLocalSearchParams<{ schedule?: string; plat?: string; plng?: string; plabel?: string }>();
  const passed = plat && plng ? { lat: parseFloat(plat), lng: parseFloat(plng), label: plabel || 'Current Location' } : null;
  const { coords, loading: locLoading } = useDeviceLocation(!passed);
  const pickup = useMemo(() => passed || coords || { lat: 28.6139, lng: 77.209, label: 'Current Location' }, [passed, coords]);
  const [step, setStep] = useState<Step>('destination');
  const [query, setQuery] = useState('');
  const [drop, setDrop] = useState<any>(null);
  const [est, setEst] = useState<any>(null);
  const [rideType, setRideType] = useState<'moto' | 'moto_plus'>('moto');
  const [loading, setLoading] = useState(false);

  const filtered = SUGGESTIONS.filter(s => s.label.toLowerCase().includes(query.toLowerCase()));

  const pickDrop = async (s: any) => {
    setDrop(s);
    setLoading(true);
    try {
      const r = await api('/rides/estimate', { method: 'POST', body: JSON.stringify({ pickup, drop: s }) });
      setEst(r);
      setStep('estimate');
    } catch (e: any) { showToast(e.message, 'error'); }
    finally { setLoading(false); }
  };

  const confirmBook = async () => {
    setStep('confirming');
    try {
      const ride = await api('/rides/book', { method: 'POST', body: JSON.stringify({ pickup, drop, ride_type: rideType, scheduled_at: schedule ? new Date(Date.now() + 3600000).toISOString() : null }) });
      showToast('Ride booked! Finding a captain…', 'success');
      router.replace(`/ride/${ride.id}`);
    } catch (e: any) {
      showToast(e.message, 'error');
      setStep('estimate');
    }
  };

  return (
    <View style={styles.container} testID="book-screen">
      <View style={styles.mapWrap}>
        <MockMap
          pickup={pickup}
          drop={drop || undefined}
          currentLocation={pickup}
          pins={[
            { top: '30%', left: '35%', color: colors.success, icon: 'radio-button-on' },
            ...(drop ? [{ top: '60%' as any, left: '60%' as any, color: colors.brandPrimary, icon: 'location' as const }] : []),
          ]}
          showRoute={!!drop}
        />
      </View>
      <SafeAreaView style={styles.headerAbs} edges={['top']} pointerEvents="box-none">
        <View style={styles.header}>
          <Pressable style={styles.headerBtn} onPress={() => step === 'destination' ? router.back() : setStep('destination')} testID="book-back">
            <Ionicons name="chevron-back" size={22} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.headerTitle}>{schedule ? 'Schedule Ride' : 'Book a Ride'}</Text>
          <View style={styles.headerBtn} />
        </View>
      </SafeAreaView>

      <View style={styles.sheet}>
        <View style={styles.handle} />
        {step === 'destination' && (
          <>
            <View style={styles.locStack}>
              <View style={styles.locItem}>
                <View style={[styles.locDot, { backgroundColor: colors.success }]} />
                <Text style={styles.locLabel} numberOfLines={1}>{locLoading ? 'Locating you…' : pickup.label}</Text>
              </View>
              <View style={styles.locItem}>
                <View style={[styles.locDot, { backgroundColor: colors.brandPrimary }]} />
                <TextInput
                  testID="destination-input"
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Enter destination"
                  placeholderTextColor={colors.onSurfaceTertiary}
                  style={styles.locInput}
                  autoFocus
                />
              </View>
            </View>
            <ScrollView style={{ maxHeight: 300 }}>
              {filtered.map(s => (
                <Pressable key={s.label} style={styles.suggestion} onPress={() => pickDrop(s)} testID={`sugg-${s.label}`}>
                  <View style={styles.sugIcon}><Ionicons name="location" size={18} color={colors.brandPrimary} /></View>
                  <Text style={styles.sugText}>{s.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        )}

        {(step === 'estimate' || step === 'confirming') && est && (
          <>
            <Text style={styles.sheetTitle}>Choose your ride</Text>
            <Text style={styles.sheetSub}>{drop?.label} • {est.moto.distance_km} km • {Math.round(est.moto.duration_min)} min</Text>
            {(['moto', 'moto_plus'] as const).map(t => (
              <Pressable key={t} onPress={() => setRideType(t)} style={[styles.rideOpt, rideType === t && styles.rideOptActive]} testID={`ride-opt-${t}`}>
                <View style={styles.rideIcon}><Ionicons name="bicycle" size={26} color={colors.brandPrimary} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rideName}>{t === 'moto' ? 'Moto' : 'Moto Plus'}</Text>
                  <Text style={styles.rideDesc}>{t === 'moto' ? 'Standard bike • ~3 min' : 'Premium ride, top-rated captains'}</Text>
                </View>
                <Text style={styles.ridePrice}>₹{est[t].fare.toFixed(0)}</Text>
              </Pressable>
            ))}
            <View style={styles.payRow}>
              <Ionicons name="wallet" size={18} color={colors.brandPrimary} />
              <Text style={styles.payText}>HerRide Wallet</Text>
              <Text style={styles.payChange}>Change</Text>
            </View>
            <Button testID="confirm-book-btn" title={schedule ? `Schedule for ₹${est[rideType].fare.toFixed(0)}` : `Confirm ₹${est[rideType].fare.toFixed(0)}`} onPress={confirmBook} loading={step === 'confirming'} />
          </>
        )}

        {loading && step === 'destination' && (
          <View style={{ padding: spacing.lg, alignItems: 'center' }}>
            <ActivityIndicator color={colors.brandPrimary} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  mapWrap: { flex: 1 },
  headerAbs: { position: 'absolute', top: 0, left: 0, right: 0 },
  header: { flexDirection: 'row', paddingHorizontal: spacing.lg, paddingTop: spacing.sm, alignItems: 'center', gap: spacing.sm },
  headerBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700', color: colors.onSurface, backgroundColor: 'rgba(255,255,255,0.95)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, paddingBottom: spacing.xl, marginTop: -20, gap: spacing.md, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: -4 } },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, alignSelf: 'center' },
  locStack: { gap: 8 },
  locItem: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, paddingHorizontal: spacing.md, height: 52 },
  locDot: { width: 10, height: 10, borderRadius: 5 },
  locLabel: { flex: 1, fontSize: 14, color: colors.onSurface, fontWeight: '600' },
  locInput: { flex: 1, fontSize: 16, color: colors.onSurface, fontWeight: '600', paddingVertical: 6 },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  sugIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brandTertiary, alignItems: 'center', justifyContent: 'center' },
  sugText: { flex: 1, fontSize: 15, color: colors.onSurface, fontWeight: '500' },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: colors.onSurface },
  sheetSub: { fontSize: 13, color: colors.onSurfaceSecondary, marginTop: -4 },
  rideOpt: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: spacing.md, borderRadius: radius.md, borderWidth: 2, borderColor: colors.divider, backgroundColor: '#fff' },
  rideOptActive: { borderColor: colors.brandPrimary, backgroundColor: colors.brandTertiary },
  rideIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandTertiary, alignItems: 'center', justifyContent: 'center' },
  rideName: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  rideDesc: { fontSize: 12, color: colors.onSurfaceSecondary },
  ridePrice: { fontSize: 18, fontWeight: '800', color: colors.onSurface },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary },
  payText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.onSurface },
  payChange: { fontSize: 13, fontWeight: '700', color: colors.brandPrimary },
});
