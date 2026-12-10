import React from 'react';
import { Text, View } from 'react-native';

export function SpecTable({ specifications }) {
  const entries = Object.entries(specifications ?? {});
  if (entries.length === 0) {
    return null;
  }

  return (
    <View className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {entries.map(([key, value], idx) => (
        <View
          key={key}
          className={`flex-row justify-between px-4 py-3 ${
            idx > 0 ? 'border-t border-slate-100 dark:border-slate-800' : ''
          }`}
        >
          <Text className="flex-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
            {key}
          </Text>
          <Text className="flex-1 text-right text-xs font-semibold text-slate-900 dark:text-slate-100">
            {String(value)}
          </Text>
        </View>
      ))}
    </View>
  );
}
