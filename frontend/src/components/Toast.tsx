import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { colors, radius, spacing } from '../theme';

type ToastState = { message: string; type?: 'success' | 'error' | 'info' } | null;
let externalSet: ((t: ToastState) => void) | null = null;

export function showToast(message: string, type: 'success' | 'error' | 'info' = 'info') {
  if (externalSet) externalSet({ message, type });
}

export default function ToastHost() {
  const [toast, setToast] = useState<ToastState>(null);
  const [opacity] = useState(new Animated.Value(0));
  useEffect(() => { externalSet = setToast; return () => { externalSet = null; }; }, []);
  useEffect(() => {
    if (!toast) return;
    Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    const t = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setToast(null));
    }, 2600);
    return () => clearTimeout(t);
  }, [toast]);
  if (!toast) return null;
  const bg = toast.type === 'error' ? colors.error : toast.type === 'success' ? colors.success : colors.surfaceInverse;
  return (
    <Animated.View pointerEvents="none" style={[styles.host, { opacity }]} testID="toast">
      <View style={[styles.toast, { backgroundColor: bg }]}>
        <Text style={styles.text}>{toast.message}</Text>
      </View>
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  host: { position: 'absolute', top: 60, left: 0, right: 0, alignItems: 'center', zIndex: 9999 },
  toast: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.pill, maxWidth: '85%' },
  text: { color: '#fff', fontWeight: '600' },
});
