import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import { ImageBackground } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';

const MAP_IMG = 'https://images.unsplash.com/photo-1619468129361-605ebea04b44?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxODF8MHwxfHNlYXJjaHwxfHxtYXAlMjBuYXZpZ2F0aW9uJTIwcGlufGVufDB8fHx8MTc4NDcwMjYwMnww&ixlib=rb-4.1.0&q=85';

type Props = {
  variant?: 'light' | 'dark';
  pins?: { top: string; left: string; color?: string; icon?: keyof typeof Ionicons.glyphMap }[];
  showRoute?: boolean;
};

export default function MockMap({ variant = 'light', pins = [], showRoute = false }: Props) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1800, useNativeDriver: true, easing: Easing.out(Easing.ease) })
    ).start();
  }, []);

  return (
    <View style={[styles.container, variant === 'dark' && { backgroundColor: '#1a1718' }]}>
      <ImageBackground
        source={{ uri: MAP_IMG }}
        style={StyleSheet.absoluteFill}
        imageStyle={{ opacity: variant === 'dark' ? 0.35 : 0.85 }}
        resizeMode="cover"
      />
      {/* User's current location pulse */}
      <View style={styles.centerPulse} testID="map-current-location">
        <Animated.View
          style={[
            styles.pulseRing,
            {
              transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.4, 2] }) }],
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
            },
          ]}
        />
        <View style={styles.dot} />
      </View>

      {showRoute && (
        <View style={styles.routeLine} pointerEvents="none" />
      )}

      {pins.map((p, i) => (
        <View
          key={i}
          style={[styles.pin, { top: p.top as any, left: p.left as any, backgroundColor: p.color || colors.brandPrimary }]}
        >
          <Ionicons name={p.icon || 'location'} size={16} color="#fff" />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#e6e2d9', overflow: 'hidden' },
  centerPulse: { position: 'absolute', top: '50%', left: '50%', marginTop: -8, marginLeft: -8, alignItems: 'center', justifyContent: 'center' },
  pulseRing: { position: 'absolute', width: 32, height: 32, borderRadius: 16, backgroundColor: colors.brandPrimary },
  dot: { width: 16, height: 16, borderRadius: 8, backgroundColor: colors.brandPrimary, borderWidth: 3, borderColor: '#fff' },
  pin: { position: 'absolute', width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  routeLine: { position: 'absolute', top: '30%', left: '25%', width: '50%', height: 3, backgroundColor: colors.brandPrimary, transform: [{ rotate: '25deg' }], borderRadius: 2 },
});
