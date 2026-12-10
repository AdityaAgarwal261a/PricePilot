import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export function EmptyState({
  icon = 'cube-outline',
  title,
  message,
  actionLabel,
  onAction,
}) {
  return (
    <View className="items-center rounded-2xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
      <View className="h-12 w-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
        <Ionicons name={icon} size={24} color="#64748B" />
      </View>
      <Text className="mt-3 text-center text-base font-bold text-slate-900 dark:text-slate-100">
        {title}
      </Text>
      <Text className="mt-1 text-center text-sm leading-5 text-slate-500 dark:text-slate-400">
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          className="mt-4 rounded-xl bg-blue-600 px-4 py-2.5 active:opacity-80"
        >
          <Text className="text-sm font-semibold text-white">{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
