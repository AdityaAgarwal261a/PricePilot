import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { formatPaiseToINR, rupeesToPaise } from '../../utils/formatters';

const TIMER_OPTIONS = [
  { minutes: 1, label: '1 min (Dev)' },
  { minutes: 5, label: '5 min' },
  { minutes: 15, label: '15 min' },
  { minutes: 60, label: '1 hour' },
];

export function TrackAlertModal({
  visible,
  candidate,
  onClose,
  onConfirm,
  isSubmitting = false,
}) {
  const defaultRupees = candidate?.lowestPricePaise
    ? String(Math.max(100, Math.round((candidate.lowestPricePaise * 0.92) / 100)))
    : '';

  const [targetRupees, setTargetRupees] = useState(defaultRupees);
  const [intervalMinutes, setIntervalMinutes] = useState(5);
  const [addToWishlist, setAddToWishlist] = useState(true);
  const [localError, setLocalError] = useState(null);

  if (!candidate) return null;

  function handleSave() {
    const parsed = Number(targetRupees);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setLocalError('Enter a valid positive target price in ₹.');
      return;
    }
    setLocalError(null);
    onConfirm({
      product: candidate,
      listings: candidate.listings,
      targetPricePaise: rupeesToPaise(parsed),
      checkIntervalMinutes: intervalMinutes,
      addToWishlist,
    });
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/50">
        <View className="rounded-t-3xl bg-white p-5 pb-8 dark:bg-slate-900">
          <View className="flex-row items-center justify-between">
            <Text className="text-lg font-extrabold text-slate-900 dark:text-white">
              Notify Me on Price Drop
            </Text>
            <Pressable onPress={onClose} className="p-1">
              <Ionicons name="close" size={22} color="#64748B" />
            </Pressable>
          </View>

          <Text className="mt-1 text-sm font-semibold text-blue-600 dark:text-blue-400">
            {candidate.name}
          </Text>
          <Text className="text-xs text-slate-500 dark:text-slate-400">
            Current lowest: {formatPaiseToINR(candidate.lowestPricePaise)} ({candidate.lowestRetailerName})
          </Text>

          <View className="mt-4">
            <Text className="mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
              Target Price (₹)
            </Text>
            <TextInput
              value={targetRupees}
              onChangeText={setTargetRupees}
              keyboardType="numeric"
              placeholder="e.g. 72000"
              placeholderTextColor="#94A3B8"
              className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 text-base font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </View>

          <View className="mt-4">
            <Text className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              Check Timer Interval
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {TIMER_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.minutes}
                  onPress={() => setIntervalMinutes(opt.minutes)}
                  className={`rounded-xl border px-3 py-2 ${
                    intervalMinutes === opt.minutes
                      ? 'border-blue-600 bg-blue-600'
                      : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      intervalMinutes === opt.minutes
                        ? 'text-white'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className="mt-4 flex-row items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
            <Text className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Also save to Wishlist
            </Text>
            <Switch value={addToWishlist} onValueChange={setAddToWishlist} />
          </View>

          {localError ? (
            <Text className="mt-2.5 text-xs font-medium text-rose-600">{localError}</Text>
          ) : null}

          <Pressable
            onPress={handleSave}
            disabled={isSubmitting}
            className="mt-5 items-center rounded-xl bg-blue-600 py-3.5 active:opacity-85 disabled:opacity-60"
          >
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text className="text-sm font-bold text-white">Save to Database & Start Timer</Text>
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
