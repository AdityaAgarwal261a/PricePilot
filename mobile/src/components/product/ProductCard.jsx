import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { calculateDiscountPercent, formatPaiseToINR } from '../../utils/formatters';
import { Badge } from '../common/Badge';
import { ProductThumbnail } from './ProductThumbnail';

export function ProductCard({ product, onPress, horizontal = false }) {
  const discount = calculateDiscountPercent(product.lowestPricePaise, product.originalPricePaise);

  return (
    <Pressable
      onPress={onPress}
      className={`rounded-2xl border border-slate-200 bg-white p-3.5 active:opacity-90 dark:border-slate-800 dark:bg-slate-900 ${
        horizontal ? 'w-56' : 'w-full'
      }`}
    >
      <View className="relative">
        <ProductThumbnail
          imageUrl={product.imageUrl}
          categorySlug={product.categorySlug}
          className="h-28 w-full"
        />
        <View className="absolute left-2 top-2">
          <Badge
            label={product.dataSource === 'verified_api' ? 'Verified' : 'Sample'}
            tone={product.dataSource === 'verified_api' ? 'emerald' : 'amber'}
          />
        </View>
        {discount > 0 ? (
          <View className="absolute right-2 top-2">
            <Badge label={`${discount}% OFF`} tone="emerald" />
          </View>
        ) : null}
      </View>

      <Text className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
        {product.brand} • {product.modelNumber}
      </Text>

      <Text
        numberOfLines={2}
        className="mt-0.5 text-sm font-bold leading-5 text-slate-900 dark:text-slate-100"
      >
        {product.name}
      </Text>

      <Text numberOfLines={1} className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
        {product.variantLabel}
      </Text>

      <View className="mt-2.5 flex-row items-baseline gap-2">
        <Text className="text-base font-extrabold text-slate-900 dark:text-white">
          {formatPaiseToINR(product.lowestPricePaise)}
        </Text>
        {product.originalPricePaise > product.lowestPricePaise ? (
          <Text className="text-xs text-slate-400 line-through">
            {formatPaiseToINR(product.originalPricePaise)}
          </Text>
        ) : null}
      </View>

      {product.lowestRetailerName ? (
        <Text className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          Lowest on{' '}
          <Text className="font-semibold text-slate-700 dark:text-slate-200">
            {product.lowestRetailerName}
          </Text>
        </Text>
      ) : null}
    </Pressable>
  );
}
