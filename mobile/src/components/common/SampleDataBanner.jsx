import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, View } from 'react-native';

/**
 * Persistent provenance banner ensuring demonstration/sample prices are never
 * mistaken for verified live retailer feeds.
 */
export function SampleDataBanner({ compact = false }) {
  if (compact) {
    return (
      <View className="flex-row items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 dark:border-amber-900 dark:bg-amber-950/60">
        <Ionicons name="flask-outline" size={14} color="#D97706" />
        <Text className="text-xs font-medium text-amber-800 dark:text-amber-200">
          Sample Prices • Local Demo Dataset
        </Text>
      </View>
    );
  }

  return (
    <View className="flex-row items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 dark:border-amber-900 dark:bg-amber-950/50">
      <Ionicons name="flask-outline" size={18} color="#D97706" />
      <View className="flex-1">
        <Text className="text-xs font-bold uppercase tracking-wide text-amber-900 dark:text-amber-200">
          Demo / Sample Dataset
        </Text>
        <Text className="mt-0.5 text-xs leading-4 text-amber-800 dark:text-amber-300">
          Prices and historical points shown right now are local demonstration records, not verified
          live retailer API prices.
        </Text>
      </View>
    </View>
  );
}
