import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Rect, Text as SvgText, Line } from 'react-native-svg';
import { COLORS, SIZES } from '../constants';
import { DailyRecord } from '../types';
import { getRecordsForRange, getSettings } from '../services/storage';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CHART_PADDING = 16;
const CHART_WIDTH = SCREEN_WIDTH - SIZES.padding * 2 - CHART_PADDING * 2;

type ViewMode = '7d' | '14d' | '30d';

export default function HistoryScreen() {
  const [viewMode, setViewMode] = useState<ViewMode>('7d');
  const [records, setRecords] = useState<DailyRecord[]>([]);
  const [dailyTarget, setDailyTarget] = useState(3000);

  const getDaysCount = (mode: ViewMode) => {
    switch (mode) {
      case '7d': return 7;
      case '14d': return 14;
      case '30d': return 30;
    }
  };

  const loadData = useCallback(async () => {
    const days = getDaysCount(viewMode);
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days + 1);

    const startStr = start.toISOString().split('T')[0];
    const endStr = end.toISOString().split('T')[0];

    const data = await getRecordsForRange(startStr, endStr);
    setRecords(data);

    const settings = await getSettings();
    // Calculate a rough daily target for the chart reference line
    const base = settings.weightKg * 35;
    setDailyTarget(Math.round(base * 1.3)); // moderate activity default
  }, [viewMode]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // Build date array for full range
  const days = getDaysCount(viewMode);
  const dateArray: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dateArray.push(d.toISOString().split('T')[0]);
  }

  // Map records by date
  const recordMap = new Map<string, DailyRecord>();
  records.forEach((r) => recordMap.set(r.date, r));

  // Chart data
  const chartData = dateArray.map((date) => {
    const record = recordMap.get(date);
    return {
      date,
      intake: record?.totalIntakeMl || 0,
      target: record?.targetMl || dailyTarget,
      score: record?.hydrationScore || 0,
    };
  });

  const maxIntake = Math.max(dailyTarget, ...chartData.map((d) => d.intake), 1000);
  const chartHeight = 200;
  const barWidth = Math.max(8, Math.min(30, (CHART_WIDTH - 20) / days - 4));

  // Stats
  const totalDays = chartData.filter((d) => d.intake > 0).length;
  const avgIntake = totalDays > 0
    ? Math.round(chartData.reduce((s, d) => s + d.intake, 0) / totalDays)
    : 0;
  const bestDay = chartData.reduce((best, d) => d.intake > best.intake ? d : best, chartData[0]);
  const daysOnTarget = chartData.filter((d) => d.intake >= d.target * 0.7).length;

  const getBarColor = (intake: number, target: number) => {
    const pct = target > 0 ? intake / target : 0;
    if (pct >= 0.7) return COLORS.good;
    if (pct >= 0.4) return COLORS.warning;
    return COLORS.danger;
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* View Mode Tabs */}
      <View style={styles.tabRow}>
        {(['7d', '14d', '30d'] as ViewMode[]).map((mode) => (
          <TouchableOpacity
            key={mode}
            style={[styles.tab, viewMode === mode && styles.tabActive]}
            onPress={() => setViewMode(mode)}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabText, viewMode === mode && styles.tabTextActive]}>
              {mode === '7d' ? '7 Days' : mode === '14d' ? '2 Weeks' : '30 Days'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Stats Cards */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Ionicons name="water" size={20} color={COLORS.water} />
          <Text style={styles.statValue}>{Math.round(avgIntake / 100) / 10}L</Text>
          <Text style={styles.statLabel}>Avg Daily</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="trophy" size={20} color={COLORS.warning} />
          <Text style={styles.statValue}>
            {bestDay ? Math.round(bestDay.intake / 100) / 10 : 0}L
          </Text>
          <Text style={styles.statLabel}>Best Day</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="checkmark-circle" size={20} color={COLORS.good} />
          <Text style={styles.statValue}>{daysOnTarget}/{totalDays}</Text>
          <Text style={styles.statLabel}>On Target</Text>
        </View>
      </View>

      {/* Bar Chart */}
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>Daily Intake</Text>
        {chartData.length > 0 ? (
          <Svg width={CHART_WIDTH + CHART_PADDING * 2} height={chartHeight + 40}>
            {/* Target line */}
            <Line
              x1={CHART_PADDING}
              y1={chartHeight - (dailyTarget / maxIntake) * chartHeight + 10}
              x2={CHART_WIDTH + CHART_PADDING}
              y2={chartHeight - (dailyTarget / maxIntake) * chartHeight + 10}
              stroke={COLORS.textMuted}
              strokeDasharray="4,4"
              strokeWidth={1}
            />
            <SvgText
              x={CHART_WIDTH + CHART_PADDING - 2}
              y={chartHeight - (dailyTarget / maxIntake) * chartHeight + 6}
              fill={COLORS.textMuted}
              fontSize={10}
              textAnchor="end"
            >
              Target
            </SvgText>

            {/* Bars */}
            {chartData.map((d, i) => {
              const barHeight = Math.max(2, (d.intake / maxIntake) * chartHeight);
              const x = CHART_PADDING + (i * (CHART_WIDTH - 20)) / Math.max(1, days - 1) + 10 - barWidth / 2;
              const y = chartHeight - barHeight + 10;

              return (
                <React.Fragment key={d.date}>
                  <Rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={barWidth / 4}
                    fill={d.intake > 0 ? getBarColor(d.intake, d.target) : COLORS.surfaceLight}
                  />
                  {/* Date labels for first, mid, last */}
                  {(i === 0 || i === days - 1 || (days <= 14 && i % 2 === 0)) && (
                    <SvgText
                      x={x + barWidth / 2}
                      y={chartHeight + 28}
                      fill={COLORS.textMuted}
                      fontSize={9}
                      textAnchor="middle"
                    >
                      {d.date.slice(5)}
                    </SvgText>
                  )}
                </React.Fragment>
              );
            })}
          </Svg>
        ) : (
          <View style={styles.emptyChart}>
            <Ionicons name="bar-chart-outline" size={48} color={COLORS.textMuted} />
            <Text style={styles.emptyText}>No data yet</Text>
          </View>
        )}
      </View>

      {/* Daily Breakdown */}
      <Text style={styles.sectionTitle}>Daily Breakdown</Text>
      {[...chartData].reverse().map((d) => (
        <View key={d.date} style={styles.dayRow}>
          <View style={styles.dayLeft}>
            <Text style={styles.dayDate}>
              {new Date(d.date + 'T00:00:00').toLocaleDateString('en-AU', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
              })}
            </Text>
            <View style={styles.dayBar}>
              <View
                style={[
                  styles.dayBarFill,
                  {
                    width: `${Math.min(100, d.target > 0 ? (d.intake / d.target) * 100 : 0)}%`,
                    backgroundColor: d.intake > 0 ? getBarColor(d.intake, d.target) : COLORS.surfaceLight,
                  },
                ]}
              />
            </View>
          </View>
          <Text style={[styles.dayIntake, { color: d.intake > 0 ? COLORS.textPrimary : COLORS.textMuted }]}>
            {d.intake > 0 ? `${Math.round(d.intake / 100) / 10}L` : '—'}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SIZES.padding,
    paddingBottom: 40,
  },
  tabRow: {
    flexDirection: 'row',
    gap: SIZES.paddingSmall,
    marginBottom: SIZES.paddingLarge,
  },
  tab: {
    flex: 1,
    height: 48,
    borderRadius: SIZES.borderRadiusSmall,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: COLORS.primary,
  },
  tabText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontBody,
    fontWeight: '600',
  },
  tabTextActive: {
    color: COLORS.textPrimary,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: SIZES.paddingSmall,
    marginBottom: SIZES.paddingLarge,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadiusSmall,
    padding: SIZES.padding,
    alignItems: 'center',
  },
  statValue: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontMedium,
    fontWeight: '800',
    marginTop: 6,
  },
  statLabel: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTiny,
    marginTop: 2,
  },
  chartContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadius,
    padding: SIZES.padding,
    marginBottom: SIZES.paddingLarge,
  },
  chartTitle: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontMedium,
    fontWeight: '700',
    marginBottom: SIZES.padding,
  },
  emptyChart: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontBody,
    marginTop: 8,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontLarge,
    fontWeight: '700',
    marginBottom: SIZES.padding,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadiusSmall,
    padding: SIZES.padding,
    marginBottom: SIZES.paddingSmall,
  },
  dayLeft: {
    flex: 1,
    marginRight: SIZES.padding,
  },
  dayDate: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontSmall,
    marginBottom: 6,
  },
  dayBar: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.surfaceLight,
    overflow: 'hidden',
  },
  dayBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  dayIntake: {
    fontSize: SIZES.fontBody,
    fontWeight: '700',
    minWidth: 50,
    textAlign: 'right',
  },
});
