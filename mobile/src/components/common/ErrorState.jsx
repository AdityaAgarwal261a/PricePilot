import React from 'react';
import { Pressable, Text, View } from 'react-native';

export function ErrorState({
  title = 'Cannot reach backend',
  message,
  attemptedUrl,
  onRetry,
}) {
  return (
    <View className="rounded-2xl border border-rose-200 bg-rose-50 p-5 dark:border-rose-900 dark:bg-rose-950/60">
      <Text className="text-base font-bold text-rose-800 dark:text-rose-200">{title}</Text>
      <Text className="mt-1.5 text-sm leading-5 text-rose-700 dark:text-rose-300">{message}</Text>

      {attemptedUrl ? (
        <View className="mt-3 rounded-xl bg-rose-100/80 px-3 py-2 dark:bg-rose-900/50">
          <Text className="text-xs font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-300">
            Attempted URL
          </Text>
          <Text className="mt-0.5 font-mono text-xs text-rose-900 dark:text-rose-100" selectable>
            {attemptedUrl}
          </Text>
        </View>
      ) : null}

      {onRetry ? (
        <Pressable
          onPress={onRetry}
          className="mt-4 items-center rounded-xl bg-rose-700 px-4 py-2.5 active:opacity-80"
        >
          <Text className="text-sm font-semibold text-white">Retry Connection</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
