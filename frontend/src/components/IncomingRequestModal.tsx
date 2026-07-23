import React from 'react';
import { View, Text, StyleSheet, Pressable, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, spacing, radius } from '../theme';
import { useRiderRealtime } from '../context/RiderRealtimeContext';
import { showToast } from './Toast';

export default function IncomingRequestModal() {
  const { showRequestModal, currentRequest, accept, reject, dismissRequestModal } = useRiderRealtime();
  const router = useRouter();

  const onAccept = async () => {
    if (!currentRequest) return;
    try {
      const ride = await accept(currentRequest.id);
      if (ride) router.push(`/ride/${ride.id}`);
    } catch (e: any) {
      showToast(e?.message || 'Ride is no longer available', 'error');
    }
  };
  const onReject = () => currentRequest && reject(currentRequest.id);

  return (
    <Modal transparent visible={showRequestModal && !!currentRequest} animationType="slide" onRequestClose={dismissRequestModal}>
      <View style={styles.overlay}>
        <View style={styles.card} testID="request-modal">
          <View style={styles.badge}>
            <Ionicons name="flash" size={14} color="#fff" />
            <Text style={styles.badgeText}>NEW RIDE REQUEST</Text>
          </View>
          <Text style={styles.fareBig}>₹{currentRequest?.fare?.toFixed(0)}</Text>
          <Text style={styles.meta}>{currentRequest?.distance_km} km • ~{Math.round(currentRequest?.duration_min || 0)} min</Text>
          <View style={styles.locs}>
            <View style={styles.locRow}>
              <View style={[styles.locDot, { backgroundColor: colors.success }]} />
              <Text style={styles.locText} numberOfLines={1}>{currentRequest?.pickup?.label || 'Pickup'}</Text>
            </View>
            <View style={styles.dashLine} />
            <View style={styles.locRow}>
              <View style={[styles.locDot, { backgroundColor: colors.brandPrimary }]} />
              <Text style={styles.locText} numberOfLines={1}>{currentRequest?.drop?.label || 'Drop'}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable style={styles.rejectBtn} onPress={onReject} testID="reject-btn"><Text style={styles.rejectText}>Reject</Text></Pressable>
            <Pressable style={styles.acceptBtn} onPress={onAccept} testID="accept-btn"><Text style={styles.acceptText}>Accept</Text></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  card: { backgroundColor: '#fff', padding: spacing.xl, borderTopLeftRadius: 28, borderTopRightRadius: 28, gap: spacing.md, alignItems: 'stretch' },
  badge: { flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-start', backgroundColor: colors.brandPrimary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  fareBig: { fontSize: 44, fontWeight: '800', color: colors.onSurface, letterSpacing: -1 },
  meta: { fontSize: 13, color: colors.onSurfaceSecondary, marginTop: -8 },
  locs: { padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, gap: 4 },
  locRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  locDot: { width: 10, height: 10, borderRadius: 5 },
  locText: { flex: 1, fontSize: 14, color: colors.onSurface, fontWeight: '500' },
  dashLine: { width: 1, height: 12, borderLeftWidth: 1, borderColor: colors.borderStrong, borderStyle: 'dashed', marginLeft: 4 },
  rejectBtn: { flex: 1, height: 52, borderRadius: radius.pill, backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
  rejectText: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  acceptBtn: { flex: 2, height: 52, borderRadius: radius.pill, backgroundColor: colors.brandPrimary, alignItems: 'center', justifyContent: 'center' },
  acceptText: { fontSize: 15, fontWeight: '800', color: '#fff' },
});
