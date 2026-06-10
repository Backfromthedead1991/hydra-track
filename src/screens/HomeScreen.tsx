import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS, SIZES, QUICK_AMOUNTS } from '../constants';
import { HydrationCalculation, WeatherData, RosterDay, GamificationData } from '../types';
import { getSettings, getWaterLogs, getTotalIntake, addWaterLog } from '../services/storage';
import { calculateHydrationStatus, getHydrationMessage } from '../services/hydration';
import { getCurrentWeather, getHeatRiskLevel } from '../services/weather';
import { getCurrentRosterDay, getRosterMessage } from '../services/roster';
import { getGamificationData, getStreakMessage } from '../services/gamification';
import { calculateSweatLoss, getHydrationBalance, getSweatRateCategory } from '../services/sweatEstimator';
import bleService, { BLEServiceState } from '../services/ble';
import sensorProcessor, { HydrationScore } from '../services/sensorProcessor';

export default function HomeScreen() {
  const [hydration, setHydration] = useState<HydrationCalculation | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [rosterDay, setRosterDay] = useState<RosterDay | null>(null);
  const [gamification, setGamification] = useState<GamificationData | null>(null);
  const [sweatBalance, setSweatBalance] = useState<{
    balanceMl: number;
    status: 'surplus' | 'deficit' | 'balanced';
    message: string;
  } | null>(null);
  const [sweatRate, setSweatRate] = useState<number>(0);
  const [refreshing, setRefreshing] = useState(false);
  const [lastLogTime, setLastLogTime] = useState<string>('');
  const [sensorConnected, setSensorConnected] = useState(false);
  const [sensorScore, setSensorScore] = useState<HydrationScore | null>(null);

  // Subscribe to BLE sensor state
  useEffect(() => {
    sensorProcessor.initialize();
    const unsubscribe = bleService.subscribe((state: BLEServiceState) => {
      setSensorConnected(state.connectionState === 'connected');
      if (state.lastReading) {
        const score = sensorProcessor.processReading(state.lastReading);
        setSensorScore(score);
      } else {
        setSensorScore(null);
      }
    });
    return () => { unsubscribe(); };
  }, []);

  const loadData = useCallback(async () => {
    try {
      const settings = await getSettings();
      const totalIntake = await getTotalIntake();
      const logs = await getWaterLogs();

      // Weather
      let temp: number | undefined;
      let humidity = 40;
      try {
        const w = await getCurrentWeather();
        if (w) {
          setWeather(w);
          temp = w.temperature;
          humidity = w.humidity;
        }
      } catch (e) {
        // Weather is optional
      }

      // Hydration calc
      const calc = calculateHydrationStatus(
        totalIntake,
        0,
        settings.weightKg,
        settings.defaultWorkIntensity,
        temp
      );
      setHydration(calc);

      // Roster
      try {
        const roster = await getCurrentRosterDay();
        setRosterDay(roster);
      } catch (e) {}

      // Gamification
      try {
        const gam = await getGamificationData();
        setGamification(gam);
      } catch (e) {}

      // Sweat estimate - hours since first log or start of day
      const currentTemp = temp ?? 38; // Default hot for Pilbara
      const now = new Date();
      const startOfDay = new Date(now);
      startOfDay.setHours(6, 0, 0, 0); // Assume 6am start
      const hoursElapsed = Math.max(0.5, (now.getTime() - startOfDay.getTime()) / (1000 * 60 * 60));

      const sweatEstimate = calculateSweatLoss(
        currentTemp,
        humidity,
        settings.defaultWorkIntensity,
        Math.min(hoursElapsed, 12)
      );
      setSweatRate(sweatEstimate.sweatRateMlPerHour);
      const balance = getHydrationBalance(totalIntake, sweatEstimate);
      setSweatBalance(balance);

      // Last log time
      if (logs.length > 0) {
        const last = logs[logs.length - 1];
        const d = new Date(last.timestamp);
        setLastLogTime(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      } else {
        setLastLogTime('No logs yet');
      }
    } catch (e) {
      console.warn('Failed to load home data:', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const quickAdd = async (ml: number) => {
    await addWaterLog(ml);
    await loadData();
  };

  const getStatusColor = () => {
    if (!hydration) return COLORS.textMuted;
    switch (hydration.status) {
      case 'good': return COLORS.good;
      case 'warning': return COLORS.warning;
      case 'danger': return COLORS.danger;
    }
  };

  const getBalanceColor = () => {
    if (!sweatBalance) return COLORS.textMuted;
    switch (sweatBalance.status) {
      case 'surplus': return COLORS.good;
      case 'balanced': return COLORS.water;
      case 'deficit': return COLORS.danger;
    }
  };

  const getScoreEmoji = () => {
    if (!hydration) return '💧';
    if (hydration.score >= 80) return '✅';
    if (hydration.score >= 50) return '⚠️';
    return '🚨';
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.water} />
      }
    >
      {/* Roster Badge */}
      {rosterDay && (
        <View style={styles.rosterBadge}>
          <Ionicons
            name={rosterDay.isWorkDay ? 'construct' : 'bed'}
            size={18}
            color={rosterDay.isWorkDay ? COLORS.warning : COLORS.good}
          />
          <Text style={styles.rosterText}>
            {getRosterMessage(rosterDay, {
              daysOn: rosterDay.isWorkDay ? rosterDay.dayNumber + (8 - rosterDay.dayNumber) : 8,
              daysOff: 6,
            })}
          </Text>
        </View>
      )}

      {/* Score Circle */}
      <View style={styles.scoreContainer}>
        <View style={[styles.scoreCircle, { borderColor: getStatusColor() }]}>
          <Text style={styles.scoreEmoji}>{getScoreEmoji()}</Text>
          <Text style={[styles.scoreNumber, { color: getStatusColor() }]}>
            {hydration?.score ?? 0}
          </Text>
          <Text style={styles.scoreLabel}>Hydration Score</Text>
        </View>
        {/* Live Sensor Badge */}
        {sensorConnected && (
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>LIVE</Text>
          </View>
        )}
      </View>

      {/* Sensor vs Intake Dual Display */}
      {sensorConnected && sensorScore && hydration && (
        <View style={styles.dualScoreRow}>
          <View style={[styles.dualScoreCard, { borderLeftColor: sensorScore.status === 'good' ? COLORS.good : sensorScore.status === 'amber' ? COLORS.warning : COLORS.danger }]}>
            <Text style={styles.dualScoreLabel}>Sensor</Text>
            <Text style={[styles.dualScoreValue, { color: sensorScore.status === 'good' ? COLORS.good : sensorScore.status === 'amber' ? COLORS.warning : COLORS.danger }]}>
              {sensorScore.score}
            </Text>
            <Text style={styles.dualScoreHint}>hydration state</Text>
          </View>
          <View style={[styles.dualScoreCard, { borderLeftColor: COLORS.water }]}>
            <Text style={styles.dualScoreLabel}>Intake</Text>
            <Text style={[styles.dualScoreValue, { color: COLORS.water }]}>
              {Math.round(hydration.currentIntakeMl / 100) / 10}L / {Math.round(hydration.totalTargetMl / 100) / 10}L
            </Text>
            <Text style={styles.dualScoreHint}>target</Text>
          </View>
        </View>
      )}

      {/* Progress Bar */}
      {hydration && (
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.min(100, hydration.percentComplete)}%`,
                  backgroundColor: getStatusColor(),
                },
              ]}
            />
          </View>
          <Text style={styles.progressText}>
            {Math.round(hydration.currentIntakeMl / 100) / 10}L / {Math.round(hydration.totalTargetMl / 100) / 10}L
          </Text>
        </View>
      )}

      {/* Widget Row: Balance + Streak */}
      <View style={styles.widgetRow}>
        {/* Hydration Balance Widget */}
        <View style={[styles.widget, { borderLeftColor: getBalanceColor() }]}>
          <Text style={styles.widgetLabel}>Balance</Text>
          <Text style={[styles.widgetValue, { color: getBalanceColor() }]}>
            {sweatBalance
              ? `${sweatBalance.balanceMl >= 0 ? '+' : ''}${Math.round(sweatBalance.balanceMl / 100) / 10}L`
              : '—'}
          </Text>
          <Text style={styles.widgetHint}>intake vs sweat</Text>
        </View>

        {/* Streak Widget */}
        <View style={[styles.widget, { borderLeftColor: COLORS.streak }]}>
          <Text style={styles.widgetLabel}>Streak</Text>
          <Text style={[styles.widgetValue, { color: COLORS.streak }]}>
            {gamification ? `${gamification.currentStreak}🔥` : '0🔥'}
          </Text>
          <Text style={styles.widgetHint}>days on target</Text>
        </View>
      </View>

      {/* Sweat Rate Info */}
      {sweatRate > 0 && (
        <View style={styles.sweatCard}>
          <View style={styles.sweatRow}>
            <Ionicons name="fitness" size={20} color={getSweatRateCategory(sweatRate).color} />
            <Text style={[styles.sweatLabel, { color: getSweatRateCategory(sweatRate).color }]}>
              {getSweatRateCategory(sweatRate).label} sweat rate
            </Text>
            <Text style={styles.sweatValue}>~{Math.round(sweatRate / 100) / 10}L/hr</Text>
          </View>
          {sweatBalance && (
            <Text style={styles.sweatMessage}>{sweatBalance.message}</Text>
          )}
        </View>
      )}

      {/* Status Message */}
      {hydration && (
        <View style={[styles.card, { borderLeftColor: getStatusColor() }]}>
          <Text style={styles.statusMessage}>{getHydrationMessage(hydration)}</Text>
          <Text style={styles.lastLog}>Last drink: {lastLogTime}</Text>
        </View>
      )}

      {/* Weather Card */}
      {weather && (
        <View style={styles.weatherCard}>
          <View style={styles.weatherRow}>
            <Ionicons name="thermometer" size={24} color={COLORS.warning} />
            <Text style={styles.weatherTemp}>{weather.temperature}°C</Text>
            <Text style={styles.weatherDesc}>{weather.description}</Text>
          </View>
          <View style={styles.weatherRow}>
            <Ionicons name="water-outline" size={20} color={COLORS.accent} />
            <Text style={styles.weatherHumidity}>{weather.humidity}% humidity</Text>
          </View>
          {weather.temperature >= 35 && (
            <Text style={[styles.heatWarning, { color: getHeatRiskLevel(weather.temperature).color }]}>
              {getHeatRiskLevel(weather.temperature).message}
            </Text>
          )}
        </View>
      )}

      {/* Quick Add Buttons */}
      <Text style={styles.sectionTitle}>Quick Add</Text>
      <View style={styles.quickAddGrid}>
        {QUICK_AMOUNTS.map((ml) => (
          <TouchableOpacity
            key={ml}
            style={styles.quickAddButton}
            onPress={() => quickAdd(ml)}
            activeOpacity={0.7}
          >
            <Ionicons name="water" size={24} color={COLORS.water} />
            <Text style={styles.quickAddAmount}>
              {ml >= 1000 ? `${ml / 1000}L` : `${ml}ml`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Gamification Badges */}
      {gamification && gamification.badges.filter((b) => b.earnedDate).length > 0 && (
        <View style={styles.badgesSection}>
          <Text style={styles.sectionTitle}>Recent Badges</Text>
          <View style={styles.badgesRow}>
            {gamification.badges
              .filter((b) => b.earnedDate)
              .slice(-4)
              .map((badge) => (
                <View key={badge.id} style={styles.badgeItem}>
                  <Text style={styles.badgeIcon}>{badge.icon}</Text>
                  <Text style={styles.badgeName} numberOfLines={1}>{badge.name}</Text>
                </View>
              ))}
          </View>
        </View>
      )}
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
  rosterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadiusSmall,
    paddingVertical: 10,
    paddingHorizontal: SIZES.padding,
    marginBottom: SIZES.padding,
    alignSelf: 'center',
  },
  rosterText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontSmall,
    fontWeight: '600',
  },
  scoreContainer: {
    alignItems: 'center',
    marginVertical: SIZES.padding,
  },
  scoreCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  scoreEmoji: {
    fontSize: 28,
  },
  scoreNumber: {
    fontSize: 44,
    fontWeight: '800',
  },
  scoreLabel: {
    fontSize: SIZES.fontSmall,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  progressContainer: {
    marginBottom: SIZES.padding,
  },
  progressBar: {
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.surfaceLight,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 6,
  },
  progressText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontSmall,
    textAlign: 'center',
    marginTop: 8,
  },
  widgetRow: {
    flexDirection: 'row',
    gap: SIZES.paddingSmall,
    marginBottom: SIZES.padding,
  },
  widget: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadiusSmall,
    padding: SIZES.padding,
    borderLeftWidth: 4,
  },
  widgetLabel: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTiny,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  widgetValue: {
    fontSize: SIZES.fontLarge,
    fontWeight: '800',
    marginTop: 4,
  },
  widgetHint: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTiny,
    marginTop: 2,
  },
  sweatCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadiusSmall,
    padding: SIZES.padding,
    marginBottom: SIZES.padding,
  },
  sweatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sweatLabel: {
    fontSize: SIZES.fontSmall,
    fontWeight: '700',
    flex: 1,
  },
  sweatValue: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontSmall,
    fontWeight: '600',
  },
  sweatMessage: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontTiny,
    marginTop: 6,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadius,
    padding: SIZES.padding,
    marginBottom: SIZES.padding,
    borderLeftWidth: 4,
  },
  statusMessage: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontMedium,
    fontWeight: '600',
  },
  lastLog: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontSmall,
    marginTop: 6,
  },
  weatherCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadius,
    padding: SIZES.padding,
    marginBottom: SIZES.paddingLarge,
  },
  weatherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  weatherTemp: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontLarge,
    fontWeight: '700',
  },
  weatherDesc: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontBody,
  },
  weatherHumidity: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontSmall,
  },
  heatWarning: {
    fontSize: SIZES.fontSmall,
    fontWeight: '600',
    marginTop: 8,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontLarge,
    fontWeight: '700',
    marginBottom: SIZES.padding,
  },
  quickAddGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SIZES.padding,
    marginBottom: SIZES.paddingLarge,
  },
  quickAddButton: {
    width: SIZES.quickAddButton,
    height: SIZES.quickAddButton,
    borderRadius: SIZES.borderRadius,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    minWidth: 70,
    borderWidth: 1,
    borderColor: COLORS.surfaceLight,
  },
  quickAddAmount: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontSmall,
    fontWeight: '700',
    marginTop: 4,
  },
  badgesSection: {
    marginTop: SIZES.paddingSmall,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: SIZES.paddingSmall,
  },
  badgeItem: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadiusSmall,
    padding: SIZES.paddingSmall,
    alignItems: 'center',
  },
  badgeIcon: {
    fontSize: 28,
  },
  badgeName: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTiny,
    marginTop: 4,
    textAlign: 'center',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: COLORS.goodDark,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.good,
  },
  liveText: {
    color: COLORS.good,
    fontSize: SIZES.fontTiny,
    fontWeight: '700',
    letterSpacing: 1,
  },
  dualScoreRow: {
    flexDirection: 'row',
    gap: SIZES.paddingSmall,
    marginBottom: SIZES.padding,
  },
  dualScoreCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadiusSmall,
    padding: SIZES.padding,
    borderLeftWidth: 4,
    alignItems: 'center',
  },
  dualScoreLabel: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTiny,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dualScoreValue: {
    fontSize: SIZES.fontLarge,
    fontWeight: '800',
    marginTop: 4,
  },
  dualScoreHint: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTiny,
    marginTop: 2,
  },
});
