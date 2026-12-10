import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ErrorState } from '../../../components/common/ErrorState';
import { LoadingState } from '../../../components/common/LoadingState';
import { SampleDataBanner } from '../../../components/common/SampleDataBanner';
import { RetailerComparisonCard } from '../../../components/comparison/RetailerComparisonCard';
import { catalogApi } from '../../../services/api';

/**
 * Screen E: Price Comparison Screen (connected to GET /api/products/:id/prices)
 */
export default function PriceComparisonScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();

  const productQuery = useQuery({
    queryKey: ['product', id],
    queryFn: () => catalogApi.getProduct(id),
  });

  const pricesQuery = useQuery({
    queryKey: ['product-prices', id],
    queryFn: () => catalogApi.getProductPrices(id),
  });

  const product = productQuery.data?.data;
  const priceData = pricesQuery.data?.data;
  const listings = priceData?.listings ?? [];
  const bestDealId = priceData?.bestDealListingId ?? null;

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950" edges={['top']}>
      <View className="flex-row items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <Pressable
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800"
        >
          <Ionicons name="arrow-back" size={18} color="#2563EB" />
        </Pressable>
        <View className="flex-1">
          <Text className="text-sm font-bold text-slate-900 dark:text-white" numberOfLines={1}>
            Price Comparison
          </Text>
          {product ? (
            <Text className="text-xs text-slate-500 dark:text-slate-400" numberOfLines={1}>
              {product.name} • {product.variantLabel}
            </Text>
          ) : null}
        </View>
      </View>

      <ScrollView contentContainerClassName="p-4 pb-10 gap-3.5">
        <SampleDataBanner compact />

        {pricesQuery.isLoading ? (
          <LoadingState message="Comparing retailer prices..." />
        ) : pricesQuery.isError ? (
          <ErrorState
            title="Unable to load prices"
            message={pricesQuery.error instanceof Error ? pricesQuery.error.message : 'Error'}
            onRetry={() => void pricesQuery.refetch()}
          />
        ) : (
          listings.map((listing) => (
            <RetailerComparisonCard
              key={listing.id}
              listing={listing}
              isBestDeal={listing.id === bestDealId}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
