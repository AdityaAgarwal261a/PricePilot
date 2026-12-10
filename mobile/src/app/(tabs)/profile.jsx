import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ErrorState } from '../../components/common/ErrorState';
import { LoadingState } from '../../components/common/LoadingState';
import { getDefaultApiBaseUrl, normalizeBaseUrl, resolveApiBaseUrl } from '../../config/api';
import { useAuth } from '../../context/AuthContext';
import { ApiClientError, fetchHealth } from '../../services/apiClient';
import { sendTestLocalNotification } from '../../services/localNotifications';
import { setStoredApiBaseUrl } from '../../services/storage';
import { useAppTheme } from '../../theme/ThemeContext';
import { formatUtcToLocal } from '../../utils/formatters';

const THEME_MODES = ['system', 'light', 'dark'];

/**
 * Screen I: Profile & Settings Screen
 */
export default function ProfileScreen() {
  const router = useRouter();
  const { user, isAuthenticated, logout, updatePreferences } = useAuth();
  const { themeMode, setThemeMode } = useAppTheme();

  const [activeBaseUrl, setActiveBaseUrl] = useState(getDefaultApiBaseUrl());
  const [urlInput, setUrlInput] = useState('');
  const [savedNotice, setSavedNotice] = useState(null);

  const healthQuery = useQuery({
    queryKey: ['backend-health', activeBaseUrl],
    queryFn: fetchHealth,
  });

  useEffect(() => {
    resolveApiBaseUrl().then((resolved) => {
      setActiveBaseUrl(resolved);
      setUrlInput(resolved);
    });
  }, []);

  async function applyBaseUrl(nextUrl) {
    await setStoredApiBaseUrl(nextUrl);
    const resolved = await resolveApiBaseUrl();
    setActiveBaseUrl(resolved);
    setUrlInput(resolved);
    setSavedNotice(nextUrl ? `Saved URL: ${resolved}` : `Reset to default: ${resolved}`);
    await healthQuery.refetch();
  }

  async function handleSignOut() {
    await logout();
    router.replace('/(auth)/login');
  }

  const errorObj = healthQuery.error;
  const attemptedUrl =
    errorObj instanceof ApiClientError ? errorObj.attemptedUrl : `${activeBaseUrl}/api/health`;

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950" edges={['top']}>
      <ScrollView contentContainerClassName="p-4 pb-10 gap-4">
        <Text className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Profile & Settings
        </Text>

        {/* User Account Card */}
        <View className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          {isAuthenticated && user ? (
            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-1">
                <Text className="text-base font-bold text-slate-900 dark:text-white">
                  {user.name}
                </Text>
                <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {user.email}
                </Text>
              </View>
              <Pressable
                onPress={() => void handleSignOut()}
                className="rounded-xl bg-rose-50 px-3.5 py-2 dark:bg-rose-950/60"
              >
                <Text className="text-xs font-bold text-rose-700 dark:text-rose-200">
                  Sign Out
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-1">
                <Text className="text-base font-bold text-slate-900 dark:text-white">
                  Not Signed In
                </Text>
                <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Sign in to save alerts, wishlist, and activity logs
                </Text>
              </View>
              <Pressable
                onPress={() => router.push('/(auth)/login')}
                className="rounded-xl bg-blue-600 px-3.5 py-2"
              >
                <Text className="text-xs font-bold text-white">Log In</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Appearance & Notifications */}
        <View className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <Text className="text-sm font-bold text-slate-900 dark:text-white">Appearance</Text>
          <View className="mt-2.5 flex-row gap-2">
            {THEME_MODES.map((mode) => (
              <Pressable
                key={mode}
                onPress={() => void setThemeMode(mode)}
                className={`flex-1 items-center rounded-xl border py-2 ${
                  themeMode === mode
                    ? 'border-blue-600 bg-blue-600'
                    : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
                }`}
              >
                <Text
                  className={`text-xs font-semibold capitalize ${
                    themeMode === mode ? 'text-white' : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {mode}
                </Text>
              </Pressable>
            ))}
          </View>

          {isAuthenticated && user ? (
            <View className="mt-4 gap-3 border-t border-slate-100 pt-3.5 dark:border-slate-800">
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-3">
                  <Text className="text-sm font-semibold text-slate-900 dark:text-white">
                    Price Drop Notifications
                  </Text>
                  <Text className="text-xs text-slate-500 dark:text-slate-400">
                    Saved to your local MySQL account preferences
                  </Text>
                </View>
                <Switch
                  value={user.notificationsEnabled}
                  onValueChange={(val) => void updatePreferences({ notificationsEnabled: val })}
                />
              </View>

              {Platform.OS !== 'web' ? (
                <Pressable
                  onPress={async () => {
                    const sent = await sendTestLocalNotification();
                    if (!sent) {
                      Alert.alert(
                        'Permission Required',
                        'Allow notifications for Expo Go / PricePilot in Android settings.',
                      );
                    }
                  }}
                  className="items-center rounded-xl border border-blue-200 bg-blue-50 py-2.5 dark:border-blue-800 dark:bg-blue-950/50"
                >
                  <Text className="text-xs font-bold text-blue-700 dark:text-blue-200">
                    Send Test Local Notification
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Local Backend Connection Diagnostics */}
        <View className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <Text className="text-sm font-bold text-slate-900 dark:text-white">
            Local Backend Connection
          </Text>
          <Text className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400" selectable>
            {activeBaseUrl}
          </Text>

          <View className="mt-3">
            {healthQuery.isLoading || healthQuery.isFetching ? (
              <LoadingState message={`Checking ${activeBaseUrl}/api/health ...`} />
            ) : healthQuery.isError ? (
              <ErrorState
                message={
                  errorObj instanceof Error
                    ? errorObj.message
                    : 'Unable to reach local Node.js backend.'
                }
                attemptedUrl={attemptedUrl}
                onRetry={() => {
                  void healthQuery.refetch();
                }}
              />
            ) : healthQuery.data ? (
              <View className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 dark:border-emerald-900 dark:bg-emerald-950/50">
                <Text className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                  Connected • {healthQuery.data.health.engine?.toUpperCase() || 'DB'}{' '}
                  {healthQuery.data.health.database} ({healthQuery.data.health.searchProviderMode})
                </Text>
                <Text className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                  Checked: {formatUtcToLocal(healthQuery.data.health.timestamp)}
                </Text>
              </View>
            ) : null}
          </View>

          <TextInput
            value={urlInput}
            onChangeText={setUrlInput}
            placeholder="http://192.168.1.50:4000"
            placeholderTextColor="#94A3B8"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            className="mt-3 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />

          <View className="mt-2.5 flex-row flex-wrap gap-2">
            <Pressable
              onPress={() => void applyBaseUrl('http://10.0.2.2:4000')}
              className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800"
            >
              <Text className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Emulator (10.0.2.2)
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void applyBaseUrl('http://localhost:4000')}
              className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800"
            >
              <Text className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                USB (adb reverse)
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void applyBaseUrl(null)}
              className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800"
            >
              <Text className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Reset Default
              </Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => {
              const normalized = normalizeBaseUrl(urlInput);
              if (normalized) {
                void applyBaseUrl(normalized);
              }
            }}
            className="mt-3 items-center rounded-xl bg-blue-600 py-2.5 active:opacity-80"
          >
            <Text className="text-xs font-bold text-white">Save & Test Backend URL</Text>
          </Pressable>

          {savedNotice ? (
            <Text className="mt-2 text-xs text-slate-500 dark:text-slate-400">{savedNotice}</Text>
          ) : null}
        </View>

        <View className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <Text className="text-sm font-bold text-slate-900 dark:text-white">About PricePilot</Text>
          <Text className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
            PricePilot v0.2.0. Self-hosted authentication, ephemeral web search,
            save-on-track monitoring timers, and MySQL activity logs.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
