import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { LogBox, View, ActivityIndicator } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useIconFonts } from '@/src/hooks/use-icon-fonts';
import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { colors } from '@/src/theme';
import ToastHost from '@/src/components/Toast';

LogBox.ignoreAllLogs(true);
SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const seg0 = segments[0] as string | undefined;
    const inAuth = seg0 === '(auth)' || seg0 === undefined;
    const inCustomer = seg0 === '(customer)';
    const inRider = seg0 === '(rider)';
    const isAdmin = seg0 === 'admin' || seg0 === 'admin-login';
    // Top-level routes accessible to any authenticated user regardless of role
    const shared = new Set(['book', 'ride']);

    if (isAdmin) return;
    if (seg0 && shared.has(seg0)) {
      // Only allow if user is authenticated
      if (!user) router.replace('/(auth)/welcome');
      return;
    }

    if (!user) {
      if (!inAuth) router.replace('/(auth)/welcome');
    } else if (user.role === 'customer' && !inCustomer) {
      router.replace('/(customer)');
    } else if (user.role === 'rider' && !inRider) {
      router.replace('/(rider)');
    }
  }, [user, loading, segments]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.brandPrimary} />
      </View>
    );
  }
  return <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />;
}

export default function RootLayout() {
  const [loaded, error] = useIconFonts();

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <RootNavigator />
          <ToastHost />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
