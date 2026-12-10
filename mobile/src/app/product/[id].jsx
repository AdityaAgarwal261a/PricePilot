import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '../../components/common/Badge';
import { ErrorState } from '../../components/common/ErrorState';
import { LoadingState } from '../../components/common/LoadingState';
import { InteractivePriceChart } from '../../components/charts/InteractivePriceChart';
import { SampleDataBanner } from '../../components/common/SampleDataBanner';
import { ProductThumbnail } from '../../components/product/ProductThumbnail';
import { SpecTable } from '../../components/product/SpecTable';
import { useAuth } from '../../context/AuthContext';
import { alertsApi, catalogApi, devApi, wishlistApi } from '../../services/api';
import { ApiClientError } from '../../services/apiClient';
import {
  calculateDiscountPercent,
  formatPaiseToINR,
  rupeesToPaise,
} from '../../utils/formatters';

/**
 * Screen D: Product Details Screen (connected to backend SQLite APIs)
 */
export default function ProductDetailsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const [alertInput, setAlertInput] = useState('');
  const [intervalMinutes, setIntervalMinutes] = useState(5);
  const [showAlertBox, setShowAlertBox] = useState(false);

  const productQuery = useQuery({
    queryKey: ['product', id],
    queryFn: () => catalogApi.getProduct(id),
  });

  const pricesQuery = useQuery({
    queryKey: ['product-prices', id],
    queryFn: () => catalogApi.getProductPrices(id),
  });

  function invalidateAll() {
    void queryClient.invalidateQueries({ queryKey: ['product', id] });
    void queryClient.invalidateQueries({ queryKey: ['product-prices', id] });
    void queryClient.invalidateQueries({ queryKey: ['product-history', id] });
    void queryClient.invalidateQueries({ queryKey: ['products'] });
    void queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    void queryClient.invalidateQueries({ queryKey: ['logs'] });
  }

  const wishlistToggleMutation = useMutation({
    mutationFn: async (product) => {
      if (product.wishlistItemId) {
        return wishlistApi.remove(product.wishlistItemId);
      }
      return wishlistApi.add(product.id);
    },
    onSuccess: invalidateAll,
    onError: (err) => {
      Alert.alert('Wishlist Error', err instanceof Error ? err.message : 'Action failed.');
    },
  });

  const createAlertMutation = useMutation({
    mutationFn: alertsApi.create,
    onSuccess: () => {
      setShowAlertBox(false);
      setAlertInput('');
      invalidateAll();
      Alert.alert('Alert Created', 'Monitoring timer started.');
    },
    onError: (err) => {
      Alert.alert('Alert Error', err instanceof Error ? err.message : 'Failed to create alert.');
    },
  });

  const simulateDropMutation = useMutation({
    mutationFn: devApi.simulatePrice,
    onSuccess: (res) => {
      invalidateAll();
      Alert.alert(
        'Simulated Price Drop',
        `Recorded observation #${res.data.priceHistoryId}. Notifications created: ${res.data.notificationsCreated}.`,
      );
    },
    onError: (err) => {
      Alert.alert('Simulation Failed', err instanceof Error ? err.message : 'Failed.');
    },
  });

  if (productQuery.isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-slate-50 p-4 dark:bg-slate-950">
        <LoadingState message="Loading product details..." />
      </SafeAreaView>
    );
  }

  if (productQuery.isError || !productQuery.data?.data) {
    return (
      <SafeAreaView className="flex-1 bg-slate-50 p-4 dark:bg-slate-950">
        <ErrorState
          message={
            productQuery.error instanceof Error
              ? productQuery.error.message
              : 'Product not found.'
          }
          attemptedUrl={
            productQuery.error instanceof ApiClientError
              ? productQuery.error.attemptedUrl
              : undefined
          }
          onRetry={() => void productQuery.refetch()}
        />
      </SafeAreaView>
    );
  }

  const product = productQuery.data.data;
  const listings = pricesQuery.data?.data?.listings ?? [];
  const discount = calculateDiscountPercent(product.lowestPricePaise, product.originalPricePaise);

  function handleSaveAlert() {
    if (!isAuthenticated) {
      router.push('/(auth)/login');
      return;
    }
    const rupees = Number(alertInput);
    if (!Number.isFinite(rupees) || rupees <= 0) {
      Alert.alert('Invalid Target Price', 'Please enter a valid positive amount in ₹.');
      return;
    }
    createAlertMutation.mutate({
      productId: product.id,
      targetPricePaise: rupeesToPaise(rupees),
      checkIntervalMinutes: intervalMinutes,
    });
  }

  function handleSimulateDrop() {
    const base = product.lowestPricePaise ?? 5000000;
    const dropped = Math.max(10000, base - 300000);
    const targetRetailer = listings[0]?.retailerSlug || 'flipkart';
    simulateDropMutation.mutate({
      productId: product.id,
      retailerSlug: targetRetailer,
      pricePaise: dropped,
      availability: 'in_stock',
    });
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950" edges={['top']}>
      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <Pressable
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800"
        >
          <Ionicons name="arrow-back" size={18} color="#2563EB" />
        </Pressable>
        <Text className="text-sm font-bold text-slate-900 dark:text-white" numberOfLines={1}>
          Product Details
        </Text>
        <Pressable
          onPress={() => router.push('/notifications')}
          className="h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800"
        >
          <Ionicons name="notifications-outline" size={18} color="#2563EB" />
        </Pressable>
      </View>

      <ScrollView contentContainerClassName="p-4 pb-10 gap-4">
        <View className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <View className="relative">
            <ProductThumbnail
              imageUrl={product.imageUrl}
              categorySlug={product.categorySlug}
              className="h-44 w-full"
              iconSize={56}
            />
            <View className="absolute left-3 top-3">
              <Badge
                label={product.dataSource === 'verified_api' ? 'Verified API' : 'Sample Data'}
                tone={product.dataSource === 'verified_api' ? 'emerald' : 'amber'}
              />
            </View>
            {discount > 0 ? (
              <View className="absolute right-3 top-3">
                <Badge label={`${discount}% OFF`} tone="emerald" />
              </View>
            ) : null}
          </View>

          <Text className="mt-3 text-xs font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
            {product.brand} • Model {product.modelNumber}
            {product.mpn ? ` • MPN ${product.mpn}` : ''}
          </Text>
          <Text className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
            {product.name}
          </Text>
          <Text className="mt-0.5 text-sm font-medium text-slate-500 dark:text-slate-400">
            {product.variantLabel}
          </Text>
          <Text className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">
            {product.description}
          </Text>

          <View className="mt-4 rounded-xl bg-emerald-50 p-3.5 dark:bg-emerald-950/40">
            <Text className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
              Lowest Available Price • {product.lowestRetailerName ?? 'Checking'}
            </Text>
            <View className="mt-1 flex-row items-baseline gap-2.5">
              <Text className="text-2xl font-extrabold text-emerald-900 dark:text-emerald-100">
                {formatPaiseToINR(product.lowestPricePaise)}
              </Text>
              {product.originalPricePaise > product.lowestPricePaise ? (
                <Text className="text-sm text-slate-400 line-through">
                  {formatPaiseToINR(product.originalPricePaise)}
                </Text>
              ) : null}
            </View>
          </View>

          <View className="mt-4 flex-row gap-2.5">
            <Pressable
              onPress={() => {
                if (!isAuthenticated) {
                  router.push('/(auth)/login');
                  return;
                }
                wishlistToggleMutation.mutate(product);
              }}
              className={`flex-1 flex-row items-center justify-center gap-2 rounded-xl border py-3 ${
                product.wishlistItemId
                  ? 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/50'
                  : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
              }`}
            >
              <Ionicons
                name={product.wishlistItemId ? 'heart' : 'heart-outline'}
                size={18}
                color={product.wishlistItemId ? '#E11D48' : '#475569'}
              />
              <Text
                className={`text-xs font-bold ${
                  product.wishlistItemId
                    ? 'text-rose-700 dark:text-rose-200'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                {product.wishlistItemId ? 'Saved in Wishlist' : 'Add to Wishlist'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setShowAlertBox((prev) => !prev)}
              className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 active:opacity-85"
            >
              <Ionicons name="notifications-outline" size={18} color="#FFFFFF" />
              <Text className="text-xs font-bold text-white">
                {product.activeAlert ? 'Add Alert' : 'Set Price Alert'}
              </Text>
            </Pressable>
          </View>

          {product.activeAlert ? (
            <View className="mt-3 flex-row items-center justify-between rounded-xl bg-blue-50 px-3 py-2 dark:bg-blue-950/40">
              <Text className="text-xs font-medium text-blue-800 dark:text-blue-200">
                Target: {formatPaiseToINR(product.activeAlert.targetPricePaise)} • Every{' '}
                {product.activeAlert.checkIntervalMinutes}m
              </Text>
              <Badge
                label={product.activeAlert.status}
                tone={product.activeAlert.status === 'triggered' ? 'emerald' : 'blue'}
              />
            </View>
          ) : null}

          {showAlertBox ? (
            <View className="mt-3 rounded-xl border border-blue-200 bg-blue-50/70 p-3 dark:border-blue-800 dark:bg-slate-800">
              <Text className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Target Price (₹) & Timer
              </Text>
              <View className="mt-2 flex-row gap-2">
                <TextInput
                  value={alertInput}
                  onChangeText={setAlertInput}
                  keyboardType="numeric"
                  placeholder="e.g. 58000"
                  placeholderTextColor="#94A3B8"
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                />
                <Pressable
                  onPress={handleSaveAlert}
                  className="justify-center rounded-xl bg-blue-600 px-4 py-2"
                >
                  <Text className="text-xs font-bold text-white">Save</Text>
                </Pressable>
              </View>
              <View className="mt-2 flex-row gap-2">
                {[1, 5, 15, 60].map((m) => (
                  <Pressable
                    key={m}
                    onPress={() => setIntervalMinutes(m)}
                    className={`rounded-lg px-2.5 py-1 ${
                      intervalMinutes === m ? 'bg-blue-600' : 'bg-white dark:bg-slate-900'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-semibold ${
                        intervalMinutes === m
                          ? 'text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {m}m
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
        </View>

        {product.dataSource === 'sample' ? <SampleDataBanner /> : null}

        {/* Retailer Prices */}
        <View className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-base font-bold text-slate-900 dark:text-white">
              Retailer Prices ({listings.length})
            </Text>
            <Pressable onPress={() => router.push(`/product/compare/${product.id}`)}>
              <Text className="text-xs font-bold text-blue-600 dark:text-blue-400">
                Compare Side-by-Side →
              </Text>
            </Pressable>
          </View>

          <View className="gap-2">
            {listings.map((listing, idx) => (
              <View
                key={listing.id}
                className="flex-row items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/60"
              >
                <View className="flex-row items-center gap-2">
                  <Text className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {listing.retailerName}
                  </Text>
                  {idx === 0 && listing.availability !== 'out_of_stock' ? (
                    <Badge label="Lowest" tone="emerald" />
                  ) : null}
                </View>
                <Text className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {formatPaiseToINR(listing.pricePaise)}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Interactive Price History Chart */}
        <InteractivePriceChart productId={product.id} />

        {/* Dev Price Drop Tester */}
        <Pressable
          onPress={handleSimulateDrop}
          disabled={simulateDropMutation.isPending}
          className="items-center rounded-xl border border-amber-300 bg-amber-50 py-3 dark:border-amber-800 dark:bg-amber-950/40"
        >
          <Text className="text-xs font-bold text-amber-800 dark:text-amber-200">
            Dev Test: Simulate -₹3,000 Price Drop & Log Event
          </Text>
        </Pressable>

        {/* Specifications */}
        <View>
          <Text className="mb-2 text-base font-bold text-slate-900 dark:text-white">
            Specifications
          </Text>
          <SpecTable specifications={product.specifications} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
