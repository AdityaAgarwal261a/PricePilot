import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

export function LoadingState({ message = 'Loading...' }) {
  return (
    <View className="items-center justify-center rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <ActivityIndicator size="large" color="#2563EB" />
      <Text className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">{message}</Text>
    </View>
  );
}
