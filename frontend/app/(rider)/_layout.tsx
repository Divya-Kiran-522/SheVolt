import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/src/theme';
import { RiderRealtimeProvider } from '@/src/context/RiderRealtimeContext';
import IncomingRequestModal from '@/src/components/IncomingRequestModal';

export default function RiderLayout() {
  return (
    <RiderRealtimeProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.brandPrimary,
          tabBarInactiveTintColor: colors.onSurfaceTertiary,
          tabBarStyle: { borderTopColor: colors.divider, height: 68, paddingTop: 6, paddingBottom: 12 },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Drive', tabBarIcon: ({ color, size }) => <Ionicons name="navigate" size={size} color={color} /> }} />
        <Tabs.Screen name="earnings" options={{ title: 'Earnings', tabBarIcon: ({ color, size }) => <Ionicons name="cash" size={size} color={color} /> }} />
        <Tabs.Screen name="wallet" options={{ title: 'Wallet', tabBarIcon: ({ color, size }) => <Ionicons name="wallet" size={size} color={color} /> }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color, size }) => <Ionicons name="person-circle" size={size} color={color} /> }} />
      </Tabs>
      <IncomingRequestModal />
    </RiderRealtimeProvider>
  );
}
