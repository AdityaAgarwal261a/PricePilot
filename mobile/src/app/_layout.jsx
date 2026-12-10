import '../global.css';

import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { syncAndTriggerLocalNotifications } from '../services/localNotifications';
import { ThemeProvider, useAppTheme } from '../theme/ThemeContext';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 20_000,
    },
  },
});

function NotificationSyncBridge() {
  const { isAuthenticated, user } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();

  useEffect(() => {
    if (!isAuthenticated || !user?.notificationsEnabled) {
      return;
    }

    const runSync = async () => {
      try {
        const count = await syncAndTriggerLocalNotifications();
        if (count > 0) {
          void qc.invalidateQueries({ queryKey: ['notifications'] });
          void qc.invalidateQueries({ queryKey: ['alerts'] });
        }
      } catch {
        // Ignore transient offline sync errors
      }
    };

    void runSync();
    const intervalId = setInterval(() => {
      void runSync();
    }, 60_000);

    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void runSync();
      }
    });

    return () => {
      clearInterval(intervalId);
      appSub.remove();
    };
  }, [isAuthenticated, user?.notificationsEnabled, qc]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const productId = response.notification.request.content.data?.productId;
      if (productId) {
        router.push(`/product/${productId}`);
      } else {
        router.push('/notifications');
      }
    });
    return () => sub.remove();
  }, [router]);

  return null;
}

function RootNavigator() {
  const { resolvedScheme } = useAppTheme();

  return (
    <>
      <StatusBar style={resolvedScheme === 'dark' ? 'light' : 'dark'} />
      <NotificationSyncBridge />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)/login" />
        <Stack.Screen name="(auth)/signup" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="search/report" />
        <Stack.Screen name="product/[id]" />
        <Stack.Screen name="product/compare/[id]" />
        <Stack.Screen name="notifications" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
