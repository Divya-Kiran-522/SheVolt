import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, TextInput, Animated, Easing } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { colors, spacing, radius } from '@/src/theme';
import MockMap from '@/src/components/RealMap';
import Button from '@/src/components/Button';
import { api } from '@/src/api/client';
import { showToast } from '@/src/components/Toast';
import { useAuth } from '@/src/context/AuthContext';

const HOLD_MS = 1600;

// Auto-simulate rider assignment for demo
async function simulateProgress(rideId: string) {
  await api(`/rides/${rideId}`).catch(() => {});
}

export default function RideDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [ride, setRide] = useState<any>(null);
  const [showSos, setShowSos] = useState(false);
  const [showRate, setShowRate] = useState(false);
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState('');
  const holdAnim = useRef(new Animated.Value(0)).current;
  const holdTimer = useRef<any>(null);

  const load = async () => {
    try { const r = await api(`/rides/${id}`); setRide(r); } catch {}
  };
  useFocusEffect(useCallback(() => { load(); }, [id]));

  // Poll for status changes (customer sees rider assignment in real-time)
  useEffect(() => {
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [id]);

  // Show rate modal when completed
  useEffect(() => {
    if (ride?.status === 'completed' && !ride?.rating && user?.role === 'customer') {
      setShowRate(true);
    }
  }, [ride?.status]);

  const cancel = async () => {
    try {
      await api(`/rides/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason: 'user_cancelled' }) });
      showToast('Ride cancelled', 'info');
      router.back();
    } catch (e: any) { showToast(e.message, 'error'); }
  };

  const startHold = () => {
    Animated.timing(holdAnim, { toValue: 1, duration: HOLD_MS, useNativeDriver: false, easing: Easing.linear }).start();
    holdTimer.current = setTimeout(async () => {
      try {
        await api('/sos', { method: 'POST', body: JSON.stringify({ ride_id: id, message: 'Emergency triggered' }) });
        showToast('SOS sent to emergency contacts & control room', 'success');
        setShowSos(false);
      } catch (e: any) { showToast(e.message, 'error'); }
      holdAnim.setValue(0);
    }, HOLD_MS);
  };
  const cancelHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    Animated.timing(holdAnim, { toValue: 0, duration: 200, useNativeDriver: false }).start();
  };

  const share = () => showToast('Trip link copied — share with family', 'success');

  const submitRating = async () => {
    try {
      await api(`/rides/${id}/rate`, { method: 'POST', body: JSON.stringify({ stars, comment }) });
      showToast('Thanks for your feedback!', 'success');
      setShowRate(false);
      if (router.canGoBack()) router.back();
      else router.replace('/(customer)');
    } catch (e: any) { showToast(e.message, 'error'); }
  };

  if (!ride) {
    return (
      <View style={styles.container}><Text style={{ padding: 20 }}>Loading…</Text></View>
    );
  }

  const isCustomer = user?.role === 'customer';
  const isRider = user?.role === 'rider';

  return (
    <View style={styles.container} testID="ride-detail">
      <View style={styles.mapWrap}>
        <MockMap
          pickup={ride.pickup ? { lat: ride.pickup.lat, lng: ride.pickup.lng } : undefined}
          drop={ride.drop ? { lat: ride.drop.lat, lng: ride.drop.lng } : undefined}
          pins={[
            { top: '30%', left: '35%', color: colors.success, icon: 'radio-button-on' },
            { top: '60%', left: '60%', color: colors.brandPrimary, icon: 'location' },
          ]}
          showRoute
        />
      </View>

      <SafeAreaView style={styles.headerAbs} edges={['top']} pointerEvents="box-none">
        <View style={styles.header}>
          <Pressable style={styles.headerBtn} onPress={() => router.back()} testID="ride-back">
            <Ionicons name="chevron-back" size={22} color={colors.onSurface} />
          </Pressable>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>
              {ride.status === 'searching' ? 'Finding a Captain…' :
               ride.status === 'accepted' ? 'Captain on the way' :
               ride.status === 'in_progress' ? 'On the trip' :
               ride.status === 'completed' ? 'Completed' :
               ride.status === 'cancelled' ? 'Cancelled' : ride.status}
            </Text>
          </View>
          {isCustomer && ['searching', 'accepted', 'in_progress'].includes(ride.status) && (
            <Pressable style={[styles.headerBtn, { backgroundColor: colors.error }]} onPress={() => setShowSos(true)} testID="sos-btn">
              <Ionicons name="warning" size={20} color="#fff" />
            </Pressable>
          )}
          {!(isCustomer && ['searching', 'accepted', 'in_progress'].includes(ride.status)) && <View style={styles.headerBtn} />}
        </View>
      </SafeAreaView>

      <View style={styles.sheet}>
        <View style={styles.handle} />
        {ride.rider_id ? (
          <View style={styles.riderCard}>
            <View style={styles.riderAvatar}><Ionicons name="person" size={26} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.riderName}>{ride.rider_name || 'Your Captain'}</Text>
              <Text style={styles.riderMeta}>★ 4.9 • Honda Activa • DL 8S AB 1234</Text>
            </View>
            <View style={styles.otpBox}>
              <Text style={styles.otpLabel}>OTP</Text>
              <Text style={styles.otpVal}>{ride.otp}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.searchingCard}>
            <Text style={styles.searchTitle}>Looking for nearby captains…</Text>
            <Text style={styles.searchDesc}>Only verified women riders</Text>
          </View>
        )}

        <View style={styles.trip}>
          <View style={styles.locRow}>
            <View style={[styles.locDot, { backgroundColor: colors.success }]} />
            <Text style={styles.locText} numberOfLines={1}>{ride.pickup?.label || 'Pickup'}</Text>
          </View>
          <View style={styles.dashLine} />
          <View style={styles.locRow}>
            <View style={[styles.locDot, { backgroundColor: colors.brandPrimary }]} />
            <Text style={styles.locText} numberOfLines={1}>{ride.drop?.label || 'Drop'}</Text>
          </View>
        </View>

        <View style={styles.fareRow}>
          <Text style={styles.fareLabel}>Total fare</Text>
          <Text style={styles.fareVal}>₹{ride.fare?.toFixed(0)} • {ride.distance_km}km</Text>
        </View>

        {isCustomer && ['searching', 'accepted'].includes(ride.status) && (
          <View style={styles.actionRow}>
            <Pressable style={styles.smallBtn} onPress={share} testID="share-trip"><Ionicons name="share-social" size={18} color={colors.brandPrimary} /><Text style={styles.smallBtnText}>Share Trip</Text></Pressable>
            <Pressable style={[styles.smallBtn, { backgroundColor: colors.error + '15' }]} onPress={cancel} testID="cancel-ride"><Ionicons name="close" size={18} color={colors.error} /><Text style={[styles.smallBtnText, { color: colors.error }]}>Cancel</Text></Pressable>
          </View>
        )}

        {isRider && ride.status === 'accepted' && (
          <Button testID="rider-start-btn" title="Start Trip" onPress={async () => { await api(`/rides/${id}/start`, { method: 'POST' }); load(); }} />
        )}
        {isRider && ride.status === 'in_progress' && (
          <Button testID="rider-complete-btn" title="Complete Trip" onPress={async () => { await api(`/rides/${id}/complete`, { method: 'POST' }); load(); }} />
        )}
      </View>

      {/* SOS Modal */}
      <Modal transparent visible={showSos} animationType="fade" onRequestClose={() => setShowSos(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.sosCard} testID="sos-modal">
            <View style={styles.sosIcon}><Ionicons name="warning" size={42} color="#fff" /></View>
            <Text style={styles.sosTitle}>Emergency SOS</Text>
            <Text style={styles.sosDesc}>Hold the button for 1.5s to alert emergency contacts & the control room. Your live location will be shared.</Text>
            <Pressable
              testID="sos-hold-btn"
              style={styles.sosHold}
              onPressIn={startHold}
              onPressOut={cancelHold}
            >
              <Animated.View style={[styles.sosHoldFill, { width: holdAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
              <View style={styles.sosHoldContent}>
                <Ionicons name="warning" size={20} color="#fff" />
                <Text style={styles.sosHoldText}>HOLD TO ALERT</Text>
              </View>
            </Pressable>
            <Pressable onPress={() => setShowSos(false)}><Text style={styles.sosCancel}>Cancel</Text></Pressable>
          </View>
        </View>
      </Modal>

      {/* Rate Modal */}
      <Modal transparent visible={showRate} animationType="slide" onRequestClose={() => setShowRate(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.rateCard} testID="rate-modal">
            <Text style={styles.rateTitle}>Rate your ride</Text>
            <Text style={styles.rateSub}>How was your trip with {ride.rider_name || 'your captain'}?</Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map(n => (
                <Pressable key={n} onPress={() => setStars(n)} testID={`star-${n}`}>
                  <Ionicons name={n <= stars ? 'star' : 'star-outline'} size={38} color={colors.brandPrimary} />
                </Pressable>
              ))}
            </View>
            <TextInput
              testID="rate-comment"
              value={comment}
              onChangeText={setComment}
              placeholder="Share your experience (optional)"
              placeholderTextColor={colors.onSurfaceTertiary}
              multiline
              style={styles.commentInput}
            />
            <Button testID="submit-rating-btn" title="Submit" onPress={submitRating} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  mapWrap: { flex: 1 },
  headerAbs: { position: 'absolute', top: 0, left: 0, right: 0 },
  header: { flexDirection: 'row', paddingHorizontal: spacing.lg, paddingTop: spacing.sm, alignItems: 'center', gap: spacing.sm },
  headerBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  statusPill: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.95)', paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  statusText: { fontSize: 13, fontWeight: '700', color: colors.onSurface },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, paddingBottom: spacing.xl, marginTop: -20, gap: spacing.md, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: -4 } },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, alignSelf: 'center' },
  riderCard: { flexDirection: 'row', gap: spacing.md, alignItems: 'center', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary },
  riderAvatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.brandPrimary, alignItems: 'center', justifyContent: 'center' },
  riderName: { fontSize: 16, fontWeight: '800', color: colors.onSurface },
  riderMeta: { fontSize: 12, color: colors.onSurfaceSecondary, marginTop: 2 },
  otpBox: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, backgroundColor: colors.brandPrimary, alignItems: 'center' },
  otpLabel: { fontSize: 10, color: '#fff', fontWeight: '600' },
  otpVal: { fontSize: 18, color: '#fff', fontWeight: '800' },
  searchingCard: { padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.brandTertiary, alignItems: 'center' },
  searchTitle: { fontSize: 15, fontWeight: '700', color: colors.brandPrimary },
  searchDesc: { fontSize: 12, color: colors.onSurfaceSecondary, marginTop: 4 },
  trip: { gap: 4 },
  locRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  locDot: { width: 10, height: 10, borderRadius: 5 },
  locText: { flex: 1, fontSize: 14, color: colors.onSurface, fontWeight: '500' },
  dashLine: { width: 1, height: 12, borderLeftWidth: 1, borderColor: colors.borderStrong, borderStyle: 'dashed', marginLeft: 4 },
  fareRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary },
  fareLabel: { fontSize: 13, color: colors.onSurfaceSecondary, fontWeight: '600' },
  fareVal: { fontSize: 16, fontWeight: '800', color: colors.onSurface },
  actionRow: { flexDirection: 'row', gap: spacing.sm },
  smallBtn: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', height: 46, borderRadius: radius.pill, backgroundColor: colors.brandTertiary },
  smallBtnText: { color: colors.brandPrimary, fontWeight: '700', fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sosCard: { backgroundColor: '#fff', padding: spacing.xl, borderTopLeftRadius: 28, borderTopRightRadius: 28, alignItems: 'center', gap: spacing.md },
  sosIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center' },
  sosTitle: { fontSize: 24, fontWeight: '800', color: colors.error },
  sosDesc: { fontSize: 14, color: colors.onSurfaceSecondary, textAlign: 'center', paddingHorizontal: spacing.md },
  sosHold: { width: '100%', height: 60, borderRadius: radius.pill, backgroundColor: colors.error, overflow: 'hidden', justifyContent: 'center' },
  sosHoldFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#7A0000' },
  sosHoldContent: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  sosHoldText: { color: '#fff', fontWeight: '800', fontSize: 16, letterSpacing: 1 },
  sosCancel: { color: colors.onSurfaceSecondary, fontWeight: '700', fontSize: 14, marginTop: 4 },
  rateCard: { backgroundColor: '#fff', padding: spacing.xl, borderTopLeftRadius: 28, borderTopRightRadius: 28, gap: spacing.md },
  rateTitle: { fontSize: 22, fontWeight: '800', color: colors.onSurface },
  rateSub: { fontSize: 14, color: colors.onSurfaceSecondary },
  starsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.md, marginVertical: spacing.sm },
  commentInput: { minHeight: 80, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, fontSize: 14, color: colors.onSurface, textAlignVertical: 'top' },
});
