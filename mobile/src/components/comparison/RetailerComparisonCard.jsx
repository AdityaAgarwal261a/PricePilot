import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import {
  calculateDiscountPercent,
  formatPaiseToINR,
  formatUtcToLocal,
} from '../../utils/formatters';
import { Badge } from '../common/Badge';

const AVAILABILITY_BADGE = {
  in_stock: { label: 'In Stock', tone: 'emerald' },
  limited_stock: { label: 'Limited Stock', tone: 'amber' },
  out_of_stock: { label: 'Out of Stock', tone: 'rose' },
};

export function RetailerComparisonCard({ listing, isBestDeal = false }) {
  const discount = calculateDiscountPercent(listing.pricePaise, listing.originalPricePaise);
  const avail = AVAILABILITY_BADGE[listing.availability] ?? AVAILABILITY_BADGE.in_stock;

  function handleOpenLink() {
    Alert.alert(
      'Demo Product Link',
      `In Phase 9 (Live Retailer Integrations), this opens ${listing.retailerName}:\n${listing.productUrl}`,
    );
  }

  return (
    <View
      className={`rounded-2xl border p-4 ${
        isBestDeal
          ? 'border-emerald-400 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/40'
          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1">
          <Text className="text-base font-bold text-slate-900 dark:text-slate-100">
            {listing.retailerName}
          </Text>
          <Text className="text-xs text-slate-500 dark:text-slate-400">{listing.sellerName}</Text>
        </View>

        <View className="flex-row items-center gap-1.5">
          {isBestDeal ? <Badge label="Best Deal" tone="emerald" /> : null}
          <Badge label={avail.label} tone={avail.tone} />
        </View>
      </View>

      <View className="mt-3 flex-row items-baseline justify-between">
        <View className="flex-row items-baseline gap-2">
          <Text className="text-xl font-extrabold text-slate-900 dark:text-white">
            {formatPaiseToINR(listing.pricePaise)}
          </Text>
          {listing.originalPricePaise > listing.pricePaise ? (
            <Text className="text-xs text-slate-400 line-through">
              {formatPaiseToINR(listing.originalPricePaise)}
            </Text>
          ) : null}
          {discount > 0 ? <Badge label={`${discount}% OFF`} tone="blue" /> : null}
        </View>

        <Pressable
          onPress={handleOpenLink}
          className="flex-row items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 active:opacity-80 dark:bg-blue-600"
        >
          <Text className="text-xs font-semibold text-white">Store Link</Text>
          <Ionicons name="open-outline" size={13} color="#FFFFFF" />
        </Pressable>
      </View>

      <View className="mt-2.5 flex-row items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
        <Text className="text-[11px] text-slate-500 dark:text-slate-400">
          Checked: {formatUtcToLocal(listing.lastCheckedAt)}
        </Text>
        <Text className="text-[11px] font-semibold uppercase text-amber-700 dark:text-amber-300">
          {listing.dataSource === 'verified_api' ? 'Verified' : 'Sample Listing'}
        </Text>
      </View>
    </View>
  );
}
