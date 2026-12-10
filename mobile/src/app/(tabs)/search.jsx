import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { LoadingState } from '../../components/common/LoadingState';
import { CategoryChip } from '../../components/product/CategoryChip';
import { ProductThumbnail } from '../../components/product/ProductThumbnail';
import { TrackAlertModal } from '../../components/product/TrackAlertModal';
import { useAuth } from '../../context/AuthContext';
import { catalogApi, searchApi, trackApi } from '../../services/api';
import { ApiClientError } from '../../services/apiClient';
import { cacheEphemeralSearchResults } from '../../services/ephemeralSearchCache';
import { formatPaiseToINR } from '../../utils/formatters';

const PROVIDER_LABELS = {
  brightdata: 'Bright Data Live Web',
  serpapi: 'SerpApi Live Web',
  local_ephemeral: 'Offline Demo Fallback',
};

/**
 * Screen C: Ephemeral Web Search Screen (Nothing is saved to MySQL until tracked!)
 */
export default function SearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const [inputQuery, setInputQuery] = useState('Asus TUF A15');
  const [submittedQuery, setSubmittedQuery] = useState('Asus TUF A15');
  const [selectedCandidate, setSelectedCandidate] = useState(null);

  const selectedCategory =
    typeof params.category === 'string' && params.category.trim() ? params.category : null;

  function setSelectedCategory(nextSlug) {
    router.setParams({ category: nextSlug ?? '' });
  }

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
  });

  const suggestQuery = useQuery({
    queryKey: ['search-suggest', inputQuery],
    queryFn: () => searchApi.suggestLive(inputQuery),
    enabled: inputQuery.trim().length >= 2 && inputQuery.trim() !== submittedQuery.trim(),
  });

  const liveSearchQuery = useQuery({
    queryKey: ['live-search', submittedQuery, selectedCategory],
    queryFn: async () => {
      const res = await searchApi.searchLive(submittedQuery, selectedCategory);
      cacheEphemeralSearchResults(res?.data?.items ?? []);
      return res;
    },
    enabled: submittedQuery.trim().length > 0,
  });

  const trackMutation = useMutation({
    mutationFn: trackApi.trackProduct,
    onSuccess: (res) => {
      setSelectedCandidate(null);
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
      void queryClient.invalidateQueries({ queryKey: ['logs'] });

      const productId = res.data.productId;
      Alert.alert(
        'Saved & Monitoring Started',
        `Saved to MySQL with a ${res.data.checkIntervalMinutes}-minute check timer.`,
        [
          { text: 'Stay Here', style: 'cancel' },
          { text: 'View Product', onPress: () => router.push(`/product/${productId}`) },
        ],
      );
    },
    onError: (err) => {
      Alert.alert(
        'Failed to Track',
        err instanceof Error ? err.message : 'Could not save product to database.',
      );
    },
  });

  function handleSearchSubmit() {
    const trimmed = inputQuery.trim();
    if (!trimmed) return;
    setSubmittedQuery(trimmed);
  }

  function openReport(item) {
    cacheEphemeralSearchResults([item]);
    router.push({
      pathname: '/search/report',
      params: { key: item.externalKey },
    });
  }

  function openTrackModal(item) {
    if (!isAuthenticated) {
      Alert.alert('Login Required', 'Sign in first so your alerts and logs are saved to your account.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Go to Login', onPress: () => router.push('/(auth)/login') },
      ]);
      return;
    }
    setSelectedCandidate(item);
  }

  const categories = categoriesQuery.data?.data ?? [];
  const suggestions = suggestQuery.data?.data ?? [];
  const searchData = liveSearchQuery.data?.data;
  const items = searchData?.items ?? [];

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950" edges={['top']}>
      <ScrollView contentContainerClassName="p-4 pb-10 gap-4">
        <View>
          <Text className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Web Search
          </Text>
          <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Searches ephemerally • Stored in MySQL only when you set a price alert
          </Text>
        </View>

        <View className="flex-row gap-2">
          <View className="flex-1 flex-row items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900">
            <Ionicons name="search-outline" size={18} color="#64748B" />
            <TextInput
              value={inputQuery}
              onChangeText={setInputQuery}
              onSubmitEditing={handleSearchSubmit}
              returnKeyType="search"
              placeholder="e.g., Realme, Lenovo laptop, Asus TUF A15..."
              placeholderTextColor="#94A3B8"
              className="flex-1 text-sm text-slate-900 dark:text-white"
            />
            {inputQuery ? (
              <Pressable onPress={() => setInputQuery('')}>
                <Ionicons name="close-circle" size={18} color="#94A3B8" />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            onPress={handleSearchSubmit}
            className="items-center justify-center rounded-2xl bg-blue-600 px-4 active:opacity-85"
          >
            <Text className="text-xs font-bold text-white">Search</Text>
          </Pressable>
        </View>

        {suggestions.length > 0 ? (
          <View className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {suggestions.map((s) => (
              <Pressable
                key={s.externalKey}
                onPress={() => {
                  const clean = s.label.split(' (')[0];
                  setInputQuery(clean);
                  setSubmittedQuery(clean);
                }}
                className="flex-row items-center justify-between border-t border-slate-100 px-3.5 py-2.5 dark:border-slate-800"
              >
                <Text className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {s.label}
                </Text>
                <Ionicons name="arrow-up-outline" size={14} color="#94A3B8" />
              </Pressable>
            ))}
          </View>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 px-4">
          <View className="flex-row gap-2 pr-6">
            <CategoryChip
              name="All"
              iconName="apps"
              selected={!selectedCategory}
              onPress={() => setSelectedCategory(null)}
            />
            {categories.map((cat) => (
              <CategoryChip
                key={cat.id}
                name={cat.name}
                iconName={cat.iconName}
                selected={selectedCategory === cat.slug}
                onPress={() =>
                  setSelectedCategory(selectedCategory === cat.slug ? null : cat.slug)
                }
              />
            ))}
          </View>
        </ScrollView>

        {searchData ? (
          <View className="gap-2">
            <View className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
              <Text className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Source:{' '}
                <Text className="font-bold">
                  {PROVIDER_LABELS[searchData.providerMode] ?? searchData.providerMode}
                </Text>
              </Text>
              <View className="flex-row items-center gap-1.5">
                {searchData.cacheHit ? <Badge label="10m Cache" tone="blue" /> : null}
                <Badge label="Not in DB" tone="slate" />
              </View>
            </View>

            {searchData.providerMode === 'local_ephemeral' ? (
              <View className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-900 dark:bg-amber-950/50">
                <Text className="text-[11px] leading-4 text-amber-800 dark:text-amber-200">
                  Live Web API key not set yet. Add BRIGHTDATA_API_KEY or SERPAPI_API_KEY in
                  backend/.env to search live Indian stores for any brand.
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {liveSearchQuery.isLoading || liveSearchQuery.isFetching ? (
          <LoadingState message={`Searching web for "${submittedQuery}"...`} />
        ) : liveSearchQuery.isError ? (
          <ErrorState
            message={
              liveSearchQuery.error instanceof Error
                ? liveSearchQuery.error.message
                : 'Search failed.'
            }
            attemptedUrl={
              liveSearchQuery.error instanceof ApiClientError
                ? liveSearchQuery.error.attemptedUrl
                : undefined
            }
            onRetry={() => void liveSearchQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon="search-outline"
            title="No matches found"
            message="Try searching for 'Asus TUF A15', 'Lenovo', 'iPhone 15', or clear category filters."
          />
        ) : (
          <View className="gap-3.5">
            {items.map((item) => (
              <Pressable
                key={item.externalKey}
                onPress={() => openReport(item)}
                className="rounded-2xl border border-slate-200 bg-white p-4 active:opacity-95 dark:border-slate-800 dark:bg-slate-900"
              >
                <View className="flex-row gap-3">
                  <ProductThumbnail
                    imageUrl={item.imageUrl}
                    categorySlug={item.categorySlug}
                    className="h-20 w-20"
                    iconSize={28}
                  />

                  <View className="flex-1">
                    <View className="flex-row items-center justify-between gap-2">
                      <Text className="text-[11px] font-bold uppercase text-blue-600 dark:text-blue-400">
                        {item.brand} • {item.modelNumber}
                      </Text>
                      <Badge
                        label={item.dataSource === 'verified_api' ? 'Live API' : 'Sample'}
                        tone={item.dataSource === 'verified_api' ? 'emerald' : 'amber'}
                      />
                    </View>
                    <Text className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                      {item.name}
                    </Text>
                    <Text className="text-xs text-slate-500 dark:text-slate-400">
                      {item.variantLabel}
                    </Text>

                    <View className="mt-2 flex-row items-baseline gap-2">
                      <Text className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {formatPaiseToINR(item.lowestPricePaise)}
                      </Text>
                      <Text className="text-xs text-slate-500 dark:text-slate-400">
                        {item.lowestRetailerName} • {item.listings.length} stores
                      </Text>
                    </View>
                  </View>
                </View>

                <View className="mt-3.5 flex-row gap-2">
                  <Pressable
                    onPress={() => openReport(item)}
                    className="flex-1 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 py-2.5 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <Text className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Price Report
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => openTrackModal(item)}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2.5 active:opacity-85"
                  >
                    <Ionicons name="notifications-outline" size={14} color="#FFFFFF" />
                    <Text className="text-xs font-bold text-white">Notify Me</Text>
                  </Pressable>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      <TrackAlertModal
        key={selectedCandidate?.externalKey ?? 'none'}
        visible={Boolean(selectedCandidate)}
        candidate={selectedCandidate}
        isSubmitting={trackMutation.isPending}
        onClose={() => setSelectedCandidate(null)}
        onConfirm={(payload) => trackMutation.mutate(payload)}
      />
    </SafeAreaView>
  );
}
