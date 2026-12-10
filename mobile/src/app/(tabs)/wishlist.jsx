import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { LoadingState } from '../../components/common/LoadingState';
import { SampleDataBanner } from '../../components/common/SampleDataBanner';
import { useAuth } from '../../context/AuthContext';
import { wishlistApi } from '../../services/api';
import { ApiClientError } from '../../services/apiClient';
import { formatPaiseToINR } from '../../utils/formatters';

/**
 * Screen F: Wishlist Screen (connected to GET/DELETE /api/wishlist)
 */
export default function WishlistScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const wishlistQuery = useQuery({
    queryKey: ['wishlist'],
    queryFn: wishlistApi.list,
    enabled: isAuthenticated,
  });

  const removeMutation = useMutation({
    mutationFn: wishlistApi.remove,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      void queryClient.invalidateQueries({ queryKey: ['product'] });
    },
  });

  if (!isAuthenticated) {
    return (
      <SafeAreaView className="flex-1 bg-slate-50 p-4 dark:bg-slate-950">
        <EmptyState
          icon="lock-closed-outline"
          title="Sign in to view your Wishlist"
          message="Your tracked wishlist items are saved per account in MySQL."
          actionLabel="Go to Login"
          onAction={() => router.push('/(auth)/login')}
        />
      </SafeAreaView>
    );
  }

  const items = wishlistQuery.data?.data ?? [];

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950" edges={['top']}>
      <ScrollView
        contentContainerClassName="p-4 pb-8 gap-4"
        refreshControl={
          <RefreshControl
            refreshing={wishlistQuery.isRefetching}
            onRefresh={() => void wishlistQuery.refetch()}
          />
        }
      >
        <View className="flex-row items-center justify-between">
          <Text className="text-2xl font-extrabold text-slate-900 dark:text-white">Wishlist</Text>
          <Badge label={`${items.length} saved`} tone="blue" />
        </View>

        <SampleDataBanner compact />

        {wishlistQuery.isLoading ? (
          <LoadingState message="Loading wishlist..." />
        ) : wishlistQuery.isError ? (
          <ErrorState
            message={
              wishlistQuery.error instanceof Error
                ? wishlistQuery.error.message
                : 'Failed to load wishlist.'
            }
            attemptedUrl={
              wishlistQuery.error instanceof ApiClientError
                ? wishlistQuery.error.attemptedUrl
                : undefined
            }
            onRetry={() => void wishlistQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon="heart-outline"
            title="Your wishlist is empty"
            message="Search for a product and tap 'Notify Me When Price Goes Down' to track it here."
            actionLabel="Search Products"
            onAction={() => router.push('/(tabs)/search')}
          />
        ) : (
          <View className="gap-3">
            {items.map((item) => (
              <Pressable
                key={item.wishlistItemId}
                onPress={() => router.push(`/product/${item.productId}`)}
                className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <View className="flex-row items-start justify-between gap-3">
                  <View className="flex-1">
                    <Text className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      {item.brand} • {item.modelNumber}
                    </Text>
                    <Text className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                      {item.name}
                    </Text>
                    <Text className="text-xs text-slate-500 dark:text-slate-400">
                      {item.variantLabel}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => removeMutation.mutate(item.wishlistItemId)}
                    className="rounded-lg bg-slate-100 p-2 active:bg-rose-100 dark:bg-slate-800"
                  >
                    <Ionicons name="trash-outline" size={16} color="#E11D48" />
                  </Pressable>
                </View>

                <View className="mt-3 flex-row items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <View>
                    <Text className="text-xs text-slate-500 dark:text-slate-400">
                      Current ({item.lowestRetailerName ?? 'Unavailable'})
                    </Text>
                    <Text className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {formatPaiseToINR(item.lowestPricePaise)}
                    </Text>
                  </View>

                  {item.activeAlert ? (
                    <View className="items-end gap-1">
                      <Badge
                        label={item.activeAlert.status}
                        tone={item.activeAlert.status === 'triggered' ? 'emerald' : 'blue'}
                      />
                      <Text className="text-xs font-medium text-blue-600 dark:text-blue-400">
                        Target: {formatPaiseToINR(item.activeAlert.targetPricePaise)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
