import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { LoadingState } from '../../components/common/LoadingState';
import { useAuth } from '../../context/AuthContext';
import { alertsApi, logsApi } from '../../services/api';
import { ApiClientError } from '../../services/apiClient';
import { formatPaiseToINR, formatUtcToLocal } from '../../utils/formatters';

const STATUS_FILTERS = ['all', 'active', 'triggered', 'paused'];

const LOG_TONE = {
  TRACKING_STARTED: 'blue',
  PRICE_CHECKED: 'slate',
  PRICE_DROPPED: 'emerald',
  PRICE_INCREASED: 'amber',
  ALERT_TRIGGERED: 'emerald',
  ALERT_REARMED: 'blue',
  CHECK_BLOCKED: 'rose',
  ERROR: 'rose',
};

/**
 * Screen G: Price Alerts + Monitoring Activity Log Screen
 */
export default function AlertsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const [tab, setTab] = useState('alerts'); // 'alerts' | 'logs'
  const [filter, setFilter] = useState('all');

  const alertsQuery = useQuery({
    queryKey: ['alerts', filter],
    queryFn: () => alertsApi.list(filter),
    enabled: isAuthenticated && tab === 'alerts',
  });

  const logsQuery = useQuery({
    queryKey: ['logs'],
    queryFn: () => logsApi.list({ limit: 40 }),
    enabled: isAuthenticated && tab === 'logs',
  });

  function refreshBoth() {
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['logs'] });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  }

  const updateAlertMutation = useMutation({
    mutationFn: ({ id, patch }) => alertsApi.update(id, patch),
    onSuccess: refreshBoth,
  });

  const deleteAlertMutation = useMutation({
    mutationFn: alertsApi.remove,
    onSuccess: refreshBoth,
  });

  const checkNowMutation = useMutation({
    mutationFn: alertsApi.checkNow,
    onSuccess: (res) => {
      refreshBoth();
      Alert.alert(
        'Check Complete',
        `Checked ${res.data.productsChecked} product(s). Alerts triggered: ${res.data.alertsTriggered}. Check Activity Log for details.`,
      );
    },
    onError: (err) => {
      Alert.alert('Check Failed', err instanceof Error ? err.message : 'Failed.');
    },
  });

  if (!isAuthenticated) {
    return (
      <SafeAreaView className="flex-1 bg-slate-50 p-4 dark:bg-slate-950">
        <EmptyState
          icon="lock-closed-outline"
          title="Sign in to view Alerts & Activity Logs"
          message="Price alerts, monitoring timers, and update logs belong to your account."
          actionLabel="Go to Login"
          onAction={() => router.push('/(auth)/login')}
        />
      </SafeAreaView>
    );
  }

  const alerts = alertsQuery.data?.data ?? [];
  const logs = logsQuery.data?.data ?? [];

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950" edges={['top']}>
      <ScrollView
        contentContainerClassName="p-4 pb-8 gap-4"
        refreshControl={
          <RefreshControl
            refreshing={alertsQuery.isRefetching || logsQuery.isRefetching}
            onRefresh={refreshBoth}
          />
        }
      >
        <View className="flex-row items-center justify-between">
          <Text className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Alerts & Logs
          </Text>
          <Pressable
            onPress={() => router.push('/(tabs)/search')}
            className="rounded-xl bg-blue-600 px-3.5 py-2 active:opacity-80"
          >
            <Text className="text-xs font-bold text-white">+ Track New</Text>
          </Pressable>
        </View>

        {/* Segmented Switch */}
        <View className="flex-row rounded-2xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <Pressable
            onPress={() => setTab('alerts')}
            className={`flex-1 items-center rounded-xl py-2 ${
              tab === 'alerts' ? 'bg-blue-600' : ''
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                tab === 'alerts' ? 'text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Price Alerts
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('logs')}
            className={`flex-1 items-center rounded-xl py-2 ${
              tab === 'logs' ? 'bg-blue-600' : ''
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                tab === 'logs' ? 'text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Activity Log
            </Text>
          </Pressable>
        </View>

        {tab === 'alerts' ? (
          <>
            <View className="flex-row gap-2">
              {STATUS_FILTERS.map((st) => (
                <Pressable
                  key={st}
                  onPress={() => setFilter(st)}
                  className={`rounded-xl border px-3 py-1.5 ${
                    filter === st
                      ? 'border-slate-900 bg-slate-900 dark:border-blue-600 dark:bg-blue-600'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold capitalize ${
                      filter === st ? 'text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {st}
                  </Text>
                </Pressable>
              ))}
            </View>

            {alertsQuery.isLoading ? (
              <LoadingState message="Loading alerts..." />
            ) : alertsQuery.isError ? (
              <ErrorState
                message={
                  alertsQuery.error instanceof Error
                    ? alertsQuery.error.message
                    : 'Failed to load alerts.'
                }
                attemptedUrl={
                  alertsQuery.error instanceof ApiClientError
                    ? alertsQuery.error.attemptedUrl
                    : undefined
                }
                onRetry={() => void alertsQuery.refetch()}
              />
            ) : alerts.length === 0 ? (
              <EmptyState
                icon="notifications-off-outline"
                title="No alerts yet"
                message="Search for a product and tap 'Notify Me When Price Goes Down' to create an alert."
                actionLabel="Search Products"
                onAction={() => router.push('/(tabs)/search')}
              />
            ) : (
              <View className="gap-3">
                {alerts.map((alert) => {
                  const statusTone =
                    alert.status === 'triggered'
                      ? 'emerald'
                      : alert.status === 'paused'
                        ? 'slate'
                        : 'blue';

                  return (
                    <View
                      key={alert.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <View className="flex-row items-start justify-between gap-2">
                        <Pressable
                          onPress={() => router.push(`/product/${alert.productId}`)}
                          className="flex-1"
                        >
                          <Text className="text-sm font-bold text-slate-900 dark:text-white">
                            {alert.productName}
                          </Text>
                          <Text className="text-xs text-slate-500 dark:text-slate-400">
                            {alert.variantLabel} • Timer: every {alert.checkIntervalMinutes}m
                          </Text>
                        </Pressable>
                        <Badge label={alert.status} tone={statusTone} />
                      </View>

                      <View className="mt-3 flex-row items-center justify-between">
                        <View>
                          <Text className="text-[11px] text-slate-500 dark:text-slate-400">
                            Target Price
                          </Text>
                          <Text className="text-base font-extrabold text-blue-600 dark:text-blue-400">
                            {formatPaiseToINR(alert.targetPricePaise)}
                          </Text>
                        </View>
                        <View className="items-end">
                          <Text className="text-[11px] text-slate-500 dark:text-slate-400">
                            Current Lowest
                          </Text>
                          <Text className="text-base font-bold text-slate-900 dark:text-white">
                            {formatPaiseToINR(alert.currentLowestPricePaise)}
                          </Text>
                        </View>
                      </View>

                      <View className="mt-3 flex-row justify-end gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                        <Pressable
                          onPress={() => checkNowMutation.mutate(alert.id)}
                          className="rounded-lg bg-blue-50 px-3 py-1.5 dark:bg-blue-950/60"
                        >
                          <Text className="text-xs font-semibold text-blue-700 dark:text-blue-200">
                            Check Now
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            updateAlertMutation.mutate({
                              id: alert.id,
                              patch: {
                                status: alert.status === 'paused' ? 'active' : 'paused',
                              },
                            })
                          }
                          className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800"
                        >
                          <Text className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {alert.status === 'paused' ? 'Resume' : 'Pause'}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => deleteAlertMutation.mutate(alert.id)}
                          className="rounded-lg bg-rose-50 px-3 py-1.5 dark:bg-rose-950/60"
                        >
                          <Text className="text-xs font-semibold text-rose-700 dark:text-rose-200">
                            Delete
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        ) : logsQuery.isLoading ? (
          <LoadingState message="Loading monitoring logs..." />
        ) : logsQuery.isError ? (
          <ErrorState
            message={
              logsQuery.error instanceof Error
                ? logsQuery.error.message
                : 'Failed to load logs.'
            }
            attemptedUrl={
              logsQuery.error instanceof ApiClientError
                ? logsQuery.error.attemptedUrl
                : undefined
            }
            onRetry={() => void logsQuery.refetch()}
          />
        ) : logs.length === 0 ? (
          <EmptyState
            icon="list-outline"
            title="No monitoring logs yet"
            message="Every price check, drop, alert trigger, and timer run appears here."
          />
        ) : (
          <View className="gap-2.5">
            {logs.map((entry) => (
              <View
                key={entry.id}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <View className="flex-row items-center justify-between gap-2">
                  <Badge
                    label={entry.eventType}
                    tone={LOG_TONE[entry.eventType] ?? 'slate'}
                  />
                  <Text className="text-[11px] text-slate-400">
                    {formatUtcToLocal(entry.createdAt)}
                  </Text>
                </View>

                <Text className="mt-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  {entry.productName} ({entry.modelNumber})
                </Text>
                <Text className="mt-0.5 text-xs leading-4 text-slate-600 dark:text-slate-300">
                  {entry.message}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
