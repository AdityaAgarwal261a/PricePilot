import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import { catalogApi } from '../../services/api';
import { useAppTheme } from '../../theme/ThemeContext';
import { formatPaiseToINR, formatShortDate, formatUtcToLocal } from '../../utils/formatters';
import { Badge } from '../common/Badge';
import { EmptyState } from '../common/EmptyState';
import { LoadingState } from '../common/LoadingState';

const PERIODS = [
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '90d', label: '90D' },
  { key: 'all', label: 'All' },
];

export function InteractivePriceChart({ productId }) {
  const { resolvedScheme } = useAppTheme();
  const isDark = resolvedScheme === 'dark';

  const [period, setPeriod] = useState('30d');

  const historyQuery = useQuery({
    queryKey: ['product-history', productId, period],
    queryFn: () => catalogApi.getProductHistory(productId, period),
  });

  const history = historyQuery.data?.data;
  const points = history?.points ?? [];
  const stats = history?.stats;

  // Convert paise -> rupees for readable chart Y-axis while keeping raw metadata for tooltips
  const chartData = points.map((pt) => ({
    value: Math.round(pt.pricePaise / 100),
    label: formatShortDate(pt.recordedAt),
    pricePaise: pt.pricePaise,
    retailerName: pt.retailerName,
    recordedAt: pt.recordedAt,
  }));

  const minVal = chartData.length > 0 ? Math.min(...chartData.map((d) => d.value)) : 0;
  const maxVal = chartData.length > 0 ? Math.max(...chartData.map((d) => d.value)) : 100;
  const yAxisOffset = Math.max(0, Math.floor(minVal * 0.9));
  const maxValue = Math.max(10, Math.ceil((maxVal - yAxisOffset) * 1.15));

  return (
    <View className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <View className="flex-row items-center justify-between gap-2">
        <View>
          <Text className="text-base font-bold text-slate-900 dark:text-white">
            Price History
          </Text>
          <Text className="text-[11px] text-slate-500 dark:text-slate-400">
            {points.length} observation(s) • Touch chart to inspect
          </Text>
        </View>
        {history ? (
          <Badge
            label={history.containsSampleData ? 'Sample Demo Data' : 'Verified History'}
            tone={history.containsSampleData ? 'amber' : 'emerald'}
          />
        ) : null}
      </View>

      {/* Period Selector */}
      <View className="mt-3 flex-row gap-2">
        {PERIODS.map((p) => (
          <Pressable
            key={p.key}
            onPress={() => setPeriod(p.key)}
            className={`flex-1 items-center rounded-xl border py-1.5 ${
              period === p.key
                ? 'border-blue-600 bg-blue-600'
                : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                period === p.key ? 'text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {p.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View className="mt-4">
        {historyQuery.isLoading ? (
          <LoadingState message="Loading price curve..." />
        ) : chartData.length < 2 ? (
          <EmptyState
            icon="analytics-outline"
            title="Not enough history yet"
            message="At least 2 timestamped price observations are needed to plot a trend line. Run checks or wait for your timer."
          />
        ) : (
          <View className="overflow-hidden py-2">
            <LineChart
              data={chartData}
              height={180}
              width={260}
              curved
              areaChart
              color="#2563EB"
              thickness={2.5}
              startFillColor="#3B82F6"
              endFillColor="#3B82F6"
              startOpacity={0.22}
              endOpacity={0.02}
              dataPointsColor="#1D4ED8"
              dataPointsRadius={3.5}
              yAxisOffset={yAxisOffset}
              maxValue={maxValue}
              noOfSections={4}
              yAxisTextStyle={{
                color: isDark ? '#94A3B8' : '#64748B',
                fontSize: 10,
              }}
              xAxisLabelTextStyle={{
                color: isDark ? '#94A3B8' : '#64748B',
                fontSize: 9,
              }}
              rulesColor={isDark ? '#1E293B' : '#E2E8F0'}
              yAxisColor={isDark ? '#334155' : '#CBD5E1'}
              xAxisColor={isDark ? '#334155' : '#CBD5E1'}
              initialSpacing={14}
              spacing={chartData.length > 8 ? 38 : 56}
              pointerConfig={{
                pointerStripHeight: 160,
                pointerStripColor: '#94A3B8',
                pointerStripWidth: 1,
                pointerColor: '#2563EB',
                radius: 5,
                pointerLabelWidth: 160,
                pointerLabelHeight: 72,
                activatePointersOnLongPress: false,
                autoAdjustPointerLabelPosition: true,
                pointerLabelComponent: (items) => {
                  const pt = items?.[0];
                  if (!pt) return null;
                  return (
                    <View className="rounded-xl border border-slate-200 bg-slate-900 px-3 py-2 shadow-md">
                      <Text className="text-xs font-extrabold text-white">
                        {formatPaiseToINR(pt.pricePaise)}
                      </Text>
                      <Text className="text-[10px] font-medium text-blue-300">
                        {pt.retailerName}
                      </Text>
                      <Text className="text-[10px] text-slate-300">
                        {formatUtcToLocal(pt.recordedAt)}
                      </Text>
                    </View>
                  );
                },
              }}
            />
          </View>
        )}
      </View>

      {stats ? (
        <View className="mt-3 flex-row flex-wrap gap-2.5">
          <View className="min-w-[46%] flex-1 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
            <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Lowest Recorded
            </Text>
            <Text className="mt-0.5 text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
              {formatPaiseToINR(stats.lowestPricePaise)}
            </Text>
          </View>
          <View className="min-w-[46%] flex-1 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
            <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Highest Recorded
            </Text>
            <Text className="mt-0.5 text-sm font-extrabold text-rose-700 dark:text-rose-300">
              {formatPaiseToINR(stats.highestPricePaise)}
            </Text>
          </View>
          <View className="min-w-[46%] flex-1 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
            <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Previous Price
            </Text>
            <Text className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
              {formatPaiseToINR(stats.previousPricePaise)}
            </Text>
          </View>
          <View className="min-w-[46%] flex-1 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
            <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Average Price
            </Text>
            <Text className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
              {formatPaiseToINR(stats.averagePricePaise)}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
