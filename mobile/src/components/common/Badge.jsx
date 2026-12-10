import React from 'react';
import { Text, View } from 'react-native';

const TONE_CLASSES = {
  blue: 'bg-blue-100 dark:bg-blue-950 border-blue-200 dark:border-blue-800',
  emerald: 'bg-emerald-100 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-800',
  amber: 'bg-amber-100 dark:bg-amber-950 border-amber-200 dark:border-amber-800',
  rose: 'bg-rose-100 dark:bg-rose-950 border-rose-200 dark:border-rose-800',
  slate: 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
};

const TEXT_CLASSES = {
  blue: 'text-blue-800 dark:text-blue-200',
  emerald: 'text-emerald-800 dark:text-emerald-200',
  amber: 'text-amber-800 dark:text-amber-200',
  rose: 'text-rose-800 dark:text-rose-200',
  slate: 'text-slate-700 dark:text-slate-200',
};

export function Badge({ label, tone = 'slate' }) {
  return (
    <View className={`self-start rounded-full border px-2.5 py-0.5 ${TONE_CLASSES[tone]}`}>
      <Text className={`text-[11px] font-semibold ${TEXT_CLASSES[tone]}`}>{label}</Text>
    </View>
  );
}
