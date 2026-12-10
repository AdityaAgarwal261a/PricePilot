import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';

/**
 * Screen A: Splash Screen — restores local session and routes to Home or Login.
 */
export default function SplashRoute() {
  const router = useRouter();
  const { isAuthenticated, isInitializing } = useAuth();

  useEffect(() => {
    if (isInitializing) return;
    const timer = setTimeout(() => {
      router.replace(isAuthenticated ? '/(tabs)/home' : '/(auth)/login');
    }, 500);
    return () => clearTimeout(timer);
  }, [isAuthenticated, isInitializing, router]);

  return (
    <SafeAreaView className="flex-1 items-center justify-center bg-blue-600 px-6">
      <View className="h-24 w-24 items-center justify-center rounded-3xl bg-white/15">
        <Ionicons name="pricetag" size={48} color="#FFFFFF" />
      </View>

      <Text className="mt-5 text-3xl font-extrabold tracking-tight text-white">PricePilot</Text>
      <Text className="mt-2 text-center text-sm text-blue-100">
        Smart local-first price comparison & drop alerts
      </Text>

      <ActivityIndicator color="#FFFFFF" className="mt-8" />
    </SafeAreaView>
  );
}
