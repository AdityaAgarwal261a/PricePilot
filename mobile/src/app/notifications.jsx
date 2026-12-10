import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { useAuth } from '../context/AuthContext';
import { notificationsApi } from '../services/api';
import { ApiClientError } from '../services/apiClient';
import { formatPaiseToINR, formatUtcToLocal } from '../utils/formatters';

/**
 * Screen H: Notifications Screen (connected to SQLite notifications API)
 */
export default function NotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const notifQuery = useQuery({
    queryKey: ['notifications', 'all'],
    queryFn: () => notificationsApi.list(false),
    enabled: isAuthenticated,
  });

  const markReadMutation = useMutation({
    mutationFn: notificationsApi.markRead,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMutation = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const items = notifQuery.data?.data ?? [];

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950" edges={['top']}>
      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => router.back()}
            className="h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800"
          >
            <Ionicons name="arrow-back" size={18} color="#2563EB" />
          </Pressable>
          <Text className="text-base font-bold text-slate-900 dark:text-white">Notifications</Text>
        </View>

        {items.some((n) => !n.isRead) ? (
          <Pressable onPress={() => markAllMutation.mutate()}>
            <Text className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              Mark all read
            </Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        contentContainerClassName="p-4 pb-8 gap-3"
        refreshControl={
          <RefreshControl
            refreshing={notifQuery.isRefetching}
            onRefresh={() => void notifQuery.refetch()}
          />
        }
      >
        {!isAuthenticated ? (
          <EmptyState
            icon="lock-closed-outline"
            title="Sign in required"
            message="Log in to see your price-drop notifications."
            actionLabel="Go to Login"
            onAction={() => router.push('/(auth)/login')}
          />
        ) : notifQuery.isLoading ? (
          <LoadingState message="Loading notifications..." />
        ) : notifQuery.isError ? (
          <ErrorState
            message={
              notifQuery.error instanceof Error
                ? notifQuery.error.message
                : 'Failed to load notifications.'
            }
            attemptedUrl={
              notifQuery.error instanceof ApiClientError
                ? notifQuery.error.attemptedUrl
                : undefined
            }
            onRetry={() => void notifQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon="notifications-outline"
            title="No notifications yet"
            message="When a tracked product drops to your target price, the alert appears here."
          />
        ) : (
          items.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => {
                if (!item.isRead) {
                  markReadMutation.mutate(item.id);
                }
                router.push(`/product/${item.productId}`);
              }}
              className={`rounded-2xl border p-4 ${
                item.isRead
                  ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  : 'border-blue-300 bg-blue-50/70 dark:border-blue-800 dark:bg-blue-950/30'
              }`}
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-sm font-bold text-slate-900 dark:text-white">
                  {item.title}
                </Text>
                <Badge label={item.isRead ? 'Read' : 'New'} tone={item.isRead ? 'slate' : 'blue'} />
              </View>

              <Text className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                {item.message}
              </Text>

              <View className="mt-2.5 flex-row items-center justify-between">
                <Text className="text-xs text-slate-500 dark:text-slate-400">
                  {item.retailerName}:{' '}
                  <Text className="line-through">
                    {formatPaiseToINR(item.previousPricePaise)}
                  </Text>{' '}
                  →{' '}
                  <Text className="font-bold text-emerald-700 dark:text-emerald-300">
                    {formatPaiseToINR(item.currentPricePaise)}
                  </Text>
                </Text>
                <Text className="text-[11px] text-slate-400">
                  {formatUtcToLocal(item.createdAt)}
                </Text>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
