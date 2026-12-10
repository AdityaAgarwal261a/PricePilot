import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { SampleDataBanner } from '../../components/common/SampleDataBanner';
import { RetailerComparisonCard } from '../../components/comparison/RetailerComparisonCard';
import { ProductThumbnail } from '../../components/product/ProductThumbnail';
import { SpecTable } from '../../components/product/SpecTable';
import { TrackAlertModal } from '../../components/product/TrackAlertModal';
import { useAuth } from '../../context/AuthContext';
import { searchApi, trackApi } from '../../services/api';
import { getEphemeralSearchResult } from '../../services/ephemeralSearchCache';
import { formatPaiseToINR } from '../../utils/formatters';

/**
 * Ephemeral Detailed Price Report Screen:
 * Displays cross-store comparison & price spread before saving anything to MySQL.
 */
export default function EphemeralPriceReportScreen() {
  const { key } = useLocalSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const [showTrackModal, setShowTrackModal] = useState(false);

  const candidate = getEphemeralSearchResult(key);

  const sellersQuery = useQuery({
    queryKey: ['search-sellers', candidate?.immersiveToken],
    queryFn: () => searchApi.getSellers(candidate.immersiveToken),
    enabled: Boolean(candidate?.immersiveToken),
  });

  const trackMutation = useMutation({
    mutationFn: trackApi.trackProduct,
    onSuccess: (res) => {
      setShowTrackModal(false);
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
      void queryClient.invalidateQueries({ queryKey: ['logs'] });

      Alert.alert(
        'Saved to MySQL & Timer Started',
        `Monitoring ${candidate?.name} every ${res.data.checkIntervalMinutes}m.`,
        [
          { text: 'OK' },
          { text: 'Open Tracked Page', onPress: () => router.replace(`/product/${res.data.productId}`) },
        ],
      );
    },
    onError: (err) => {
      Alert.alert('Save Failed', err instanceof Error ? err.message : 'Unable to track product.');
    },
  });

  if (!candidate) {
    return (
      <SafeAreaView className="flex-1 bg-slate-50 p-4 dark:bg-slate-950">
        <EmptyState
          icon="document-text-outline"
          title="Report Expired"
          message="Search again in the Search tab to inspect a live cross-store price report."
          actionLabel="Back to Search"
          onAction={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  const sellersData = sellersQuery.data?.data;
  const mergedCandidate = sellersData && sellersData.listings?.length > 0
    ? {
        ...candidate,
        listings: sellersData.listings,
        priceReport: sellersData.priceReport,
        lowestPricePaise: sellersData.lowestPricePaise,
        lowestRetailerName: sellersData.lowestRetailerName,
        specifications: {
          ...(candidate.specifications || {}),
          ...(sellersData.specifications || {}),
        },
      }
    : candidate;

  const report = mergedCandidate.priceReport || {};
  const listings = mergedCandidate.listings || [];
  const bestSku = listings.find((l) => l.availability !== 'out_of_stock')?.retailerSku ?? null;

  function handleTrackPress() {
    if (!isAuthenticated) {
      Alert.alert('Login Required', 'Sign in first so alerts and logs are saved to your account.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log In', onPress: () => router.push('/(auth)/login') },
      ]);
      return;
    }
    setShowTrackModal(true);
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
        <Text className="text-sm font-bold text-slate-900 dark:text-white">
          Detailed Price Report
        </Text>
        <Badge label="Not in DB" tone="slate" />
      </View>

      <ScrollView contentContainerClassName="p-4 pb-10 gap-4">
        {/* Product Overview */}
        <View className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <ProductThumbnail
            imageUrl={candidate.imageUrl}
            categorySlug={candidate.categorySlug}
            className="h-40 w-full"
            iconSize={50}
          />

          <View className="mt-3 flex-row items-center justify-between">
            <Text className="text-xs font-bold uppercase text-blue-600 dark:text-blue-400">
              {candidate.brand} • {candidate.modelNumber}
            </Text>
            <Badge
              label={candidate.dataSource === 'verified_api' ? 'Verified Web API' : 'Sample Demo'}
              tone={candidate.dataSource === 'verified_api' ? 'emerald' : 'amber'}
            />
          </View>

          <Text className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
            {candidate.name}
          </Text>
          <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {candidate.variantLabel}
          </Text>

          <Pressable
            onPress={handleTrackPress}
            className="mt-4 flex-row items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 active:opacity-85"
          >
            <Ionicons name="notifications-outline" size={18} color="#FFFFFF" />
            <Text className="text-sm font-bold text-white">Notify Me When Price Goes Down</Text>
          </Pressable>
        </View>

        {candidate.dataSource === 'sample' ? <SampleDataBanner compact /> : null}

        {/* Price Spread Report */}
        <View className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <View className="flex-row items-center justify-between">
            <Text className="text-base font-bold text-slate-900 dark:text-white">
              Cross-Store Price Analysis
            </Text>
            {sellersQuery.isFetching ? <ActivityIndicator size="small" color="#2563EB" /> : null}
          </View>
          <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Comparing {report.storeCount ?? listings.length} store(s) ({report.inStockCount ?? 0} in
            stock)
          </Text>

          <View className="mt-3 flex-row flex-wrap gap-2.5">
            <View className="min-w-[46%] flex-1 rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/40">
              <Text className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Lowest Found ({mergedCandidate.lowestRetailerName})
              </Text>
              <Text className="mt-0.5 text-base font-extrabold text-emerald-900 dark:text-emerald-100">
                {formatPaiseToINR(report.lowestPricePaise)}
              </Text>
            </View>
            <View className="min-w-[46%] flex-1 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Highest Found
              </Text>
              <Text className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                {formatPaiseToINR(report.highestPricePaise)}
              </Text>
            </View>
            <View className="min-w-[46%] flex-1 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Average Market Price
              </Text>
              <Text className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                {formatPaiseToINR(report.averagePricePaise)}
              </Text>
            </View>
            <View className="min-w-[46%] flex-1 rounded-xl bg-blue-50 p-3 dark:bg-blue-950/40">
              <Text className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                Best vs. Highest Spread
              </Text>
              <Text className="mt-0.5 text-sm font-extrabold text-blue-900 dark:text-blue-100">
                Save {formatPaiseToINR(report.maxSavingsPaise ?? 0)}
              </Text>
            </View>
          </View>
        </View>

        {/* Store Listings */}
        <View className="gap-3">
          <Text className="text-base font-bold text-slate-900 dark:text-white">
            Store-by-Store Breakdown
          </Text>
          {listings.map((listing, idx) => (
            <RetailerComparisonCard
              key={`${listing.retailerSlug}-${idx}`}
              listing={listing}
              isBestDeal={Boolean(bestSku && listing.retailerSku === bestSku && idx === 0)}
            />
          ))}
        </View>

        <View>
          <Text className="mb-2 text-base font-bold text-slate-900 dark:text-white">
            Specifications
          </Text>
          <SpecTable specifications={mergedCandidate.specifications} />
        </View>
      </ScrollView>

      <TrackAlertModal
        key={mergedCandidate.externalKey}
        visible={showTrackModal}
        candidate={mergedCandidate}
        isSubmitting={trackMutation.isPending}
        onClose={() => setShowTrackModal(false)}
        onConfirm={(payload) => trackMutation.mutate(payload)}
      />
    </SafeAreaView>
  );
}
