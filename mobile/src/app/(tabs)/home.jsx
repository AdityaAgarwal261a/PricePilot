import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { LoadingState } from '../../components/common/LoadingState';
import { SampleDataBanner } from '../../components/common/SampleDataBanner';
import { CategoryChip } from '../../components/product/CategoryChip';
import { ProductCard } from '../../components/product/ProductCard';
import { useAuth } from '../../context/AuthContext';
import { catalogApi, notificationsApi, wishlistApi } from '../../services/api';
import { ApiClientError } from '../../services/apiClient';

/**
 * Screen B: Home Screen (connected to local SQLite backend)
 */
export default function HomeScreen() {
  const router = useRouter();
  const { isAuthenticated, user } = useAuth();

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
  });

  const productsQuery = useQuery({
    queryKey: ['products', 'home'],
    queryFn: () => catalogApi.getProducts({ sort: 'discount_desc', limit: 20 }),
  });

  const wishlistQuery = useQuery({
    queryKey: ['wishlist'],
    queryFn: wishlistApi.list,
    enabled: isAuthenticated,
  });

  const notificationsQuery = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () => notificationsApi.list(true),
    enabled: isAuthenticated,
  });

  const categories = categoriesQuery.data?.data ?? [];
  const trackedProducts = productsQuery.data?.data ?? [];
  const wishlistItems = wishlistQuery.data?.data ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  const isRefreshing = productsQuery.isRefetching || categoriesQuery.isRefetching;

  function handleRefresh() {
    void categoriesQuery.refetch();
    void productsQuery.refetch();
    if (isAuthenticated) {
      void wishlistQuery.refetch();
      void notificationsQuery.refetch();
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950" edges={['top']}>
      <ScrollView
        contentContainerClassName="p-4 pb-8 gap-5"
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
      >
        {/* Top Header */}
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="text-xs font-semibold uppercase tracking-widest text-blue-600 dark:text-blue-400">
              PricePilot{user ? ` • Hi, ${user.name.split(' ')[0]}` : ''}
            </Text>
            <Text className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Smart Price Radar
            </Text>
          </View>

          <Pressable
            onPress={() => router.push('/notifications')}
            className="relative h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <Ionicons name="notifications-outline" size={20} color="#2563EB" />
            {unreadCount > 0 ? (
              <View className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-rose-500" />
            ) : null}
          </Pressable>
        </View>

        {/* Search Trigger Bar */}
        <Pressable
          onPress={() => router.push('/(tabs)/search')}
          className="flex-row items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900"
        >
          <Ionicons name="search-outline" size={18} color="#64748B" />
          <Text className="flex-1 text-sm text-slate-400">
            Search live web (e.g., Asus TUF A15)...
          </Text>
        </Pressable>

        <SampleDataBanner compact />

        {/* Popular Categories */}
        <View>
          <Text className="mb-2.5 text-base font-bold text-slate-900 dark:text-white">
            Popular Categories
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 px-4">
            <View className="flex-row gap-2.5 pr-6">
              {categories.map((cat) => (
                <CategoryChip
                  key={cat.id}
                  name={cat.name}
                  iconName={cat.iconName}
                  onPress={() =>
                    router.push({
                      pathname: '/(tabs)/search',
                      params: { category: cat.slug },
                    })
                  }
                />
              ))}
            </View>
          </ScrollView>
        </View>

        {/* Backend Error / Loading */}
        {productsQuery.isLoading ? (
          <LoadingState message="Loading tracked products..." />
        ) : productsQuery.isError ? (
          <ErrorState
            message={
              productsQuery.error instanceof Error
                ? productsQuery.error.message
                : 'Unable to fetch tracked products.'
            }
            attemptedUrl={
              productsQuery.error instanceof ApiClientError
                ? productsQuery.error.attemptedUrl
                : undefined
            }
            onRetry={handleRefresh}
          />
        ) : trackedProducts.length === 0 ? (
          <EmptyState
            icon="search-outline"
            title="No tracked products saved yet"
            message="Search any product in the Search tab and tap 'Notify Me on Price Drop' to save it to your database and start monitoring."
            actionLabel="Search Products"
            onAction={() => router.push('/(tabs)/search')}
          />
        ) : (
          <>
            {wishlistItems.length > 0 ? (
              <View>
                <View className="mb-2.5 flex-row items-center justify-between">
                  <Text className="text-base font-bold text-slate-900 dark:text-white">
                    Your Tracked Wishlist
                  </Text>
                  <Pressable onPress={() => router.push('/(tabs)/wishlist')}>
                    <Text className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      See all
                    </Text>
                  </Pressable>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  className="-mx-4 px-4"
                >
                  <View className="flex-row gap-3 pr-6">
                    {wishlistItems.map((item) => (
                      <ProductCard
                        key={item.wishlistItemId}
                        horizontal
                        product={{
                          id: item.productId,
                          name: item.name,
                          brand: item.brand,
                          modelNumber: item.modelNumber,
                          variantLabel: item.variantLabel,
                          imageUrl: item.imageUrl,
                          categorySlug: 'laptops',
                          dataSource: item.dataSource,
                          lowestPricePaise: item.lowestPricePaise,
                          originalPricePaise: item.lowestPricePaise,
                          lowestRetailerName: item.lowestRetailerName,
                        }}
                        onPress={() => router.push(`/product/${item.productId}`)}
                      />
                    ))}
                  </View>
                </ScrollView>
              </View>
            ) : null}

            <View>
              <Text className="mb-2.5 text-base font-bold text-slate-900 dark:text-white">
                Tracked Deals ({trackedProducts.length})
              </Text>
              <View className="gap-3">
                {trackedProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onPress={() => router.push(`/product/${product.id}`)}
                  />
                ))}
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
