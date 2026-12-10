import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text } from 'react-native';

const CATEGORY_ICONS = {
  laptop: 'laptop-outline',
  smartphone: 'phone-portrait-outline',
  headphones: 'headset-outline',
  tv: 'tv-outline',
  watch: 'watch-outline',
};

export function CategoryChip({ name, iconName, selected = false, onPress }) {
  const ionIcon = CATEGORY_ICONS[iconName] ?? 'pricetag-outline';

  return (
    <Pressable
      onPress={onPress}
      className={`flex-row items-center gap-2 rounded-full border px-3.5 py-2 ${
        selected
          ? 'border-blue-600 bg-blue-600'
          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <Ionicons name={ionIcon} size={15} color={selected ? '#FFFFFF' : '#475569'} />
      <Text
        className={`text-xs font-semibold ${
          selected ? 'text-white' : 'text-slate-700 dark:text-slate-200'
        }`}
      >
        {name}
      </Text>
    </Pressable>
  );
}
