import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { getDefaultApiBaseUrl, resolveApiBaseUrl } from '../../config/api';

const CATEGORY_COLORS = {
  laptops: 'bg-blue-100 dark:bg-blue-950',
  smartphones: 'bg-purple-100 dark:bg-purple-950',
  headphones: 'bg-amber-100 dark:bg-amber-950',
  televisions: 'bg-cyan-100 dark:bg-cyan-950',
  smartwatches: 'bg-emerald-100 dark:bg-emerald-950',
};

const CATEGORY_ICON_MAP = {
  laptops: 'laptop-outline',
  smartphones: 'phone-portrait-outline',
  headphones: 'headset-outline',
  televisions: 'tv-outline',
  smartwatches: 'watch-outline',
};

/**
 * Renders product images from either an external HTTPS URL (live web search)
 * or the local Express /images/... static folder, falling back cleanly on error.
 */
export function ProductThumbnail({ imageUrl, categorySlug, className = 'h-28', iconSize = 40 }) {
  const [baseUrl, setBaseUrl] = useState(getDefaultApiBaseUrl());
  const [failedUrl, setFailedUrl] = useState(null);

  useEffect(() => {
    let active = true;
    resolveApiBaseUrl().then((resolved) => {
      if (active) setBaseUrl(resolved);
    });
    return () => {
      active = false;
    };
  }, [imageUrl]);

  const bgTint = CATEGORY_COLORS[categorySlug] ?? 'bg-slate-100 dark:bg-slate-800';
  const iconName = CATEGORY_ICON_MAP[categorySlug] ?? 'pricetag-outline';
  const failed = failedUrl === imageUrl;

  const resolvedUri = (() => {
    if (!imageUrl) return null;
    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
      return imageUrl;
    }
    const cleanPath = imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`;
    return `${baseUrl}${cleanPath}`;
  })();

  return (
    <View className={`items-center justify-center overflow-hidden rounded-xl ${bgTint} ${className}`}>
      {resolvedUri && !failed ? (
        <Image
          source={{ uri: resolvedUri }}
          className="h-full w-full"
          resizeMode="cover"
          onError={() => setFailedUrl(imageUrl)}
        />
      ) : (
        <Ionicons name={iconName} size={iconSize} color="#1E293B" />
      )}
    </View>
  );
}
