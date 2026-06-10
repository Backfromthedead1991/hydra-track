import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../constants';
import bleService, { BLEServiceState, ConnectionState } from '../services/ble';
import sensorProcessor, { HydrationScore } from '../services/sensorProcessor';

export default function DeviceScreen() {
  const [bleState, setBleState] = useState<BLEServiceState>(bleService.getState());
  const [hydrationScore, setHydrationScore] = useState<HydrationScore | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Initialize sensor processor
    sensorProcessor.initialize();

    // Subscribe to BLE state changes
    const unsubscribe = bleService.subscribe((state) => {
      setBleState(state);
      // Process readings when available
      if (state.lastReading) {
        const score = sensorProcessor.processReading(state.lastReading);
        setHydrationScore(score);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Pulse animation for scanning/connecting states
  useEffect(() => {
    if (bleState.connectionState === 'scanning' || bleState.connectionState === 'connecting') {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.2, duration: 800, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [bleState.connectionState]);

  const getStatusIcon = (): string => {
    switch (bleState.connectionState) {
      case 'connected': return 'bluetooth';
      case 'scanning': return 'search';
      case 'connecting': return 'sync';
      case 'reconnecting': return 'refresh';
      case 'disconnected': return 'bluetooth-outline';
    }
  };

  const getStatusColor = (): string => {
    switch (bleState.connectionState) {
      case 'connected': return COLORS.good;
      case 'scanning': return COLORS.water;
      case 'connecting': return COLORS.warning;
      case 'reconnecting': return COLORS.warning;
      case 'disconnected': return COLORS.textMuted;
    }
  };

  const getStatusLabel = (): string => {
    if (bleState.isSimulating) return 'Simulating';
    switch (bleState.connectionState) {
      case 'connected': return 'Connected';
      case 'scanning': return 'Searching...';
      case 'connecting': return 'Connecting...';
      case 'reconnecting': return 'Reconnecting...';
      case 'disconnected': return 'Disconnected';
    }
  };

  const getSignalColor = (quality: number): string => {
    if (quality >= 70) return COLORS.good;
    if (quality >= 40) return COLORS.warning;
    return COLORS.danger;
  };

  const handleConnect = () => {
    if (bleState.connectionState === 'disconnected') {
      bleService.startScan();
    }
  };

  const handleSimulateToggle = () => {
    if (bleState.isSimulating) {
      bleService.stopSimulation();
    } else {
      bleService.startSimulation();
    }
  };

  const handleForgetDevice = () => {
    Alert.alert(
      'Forget Device',
      'This will disconnect and remove the saved device. You will need to pair again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Forget',
          style: 'destructive',
          onPress: () => bleService.forgetDevice(),
        },
      ]
    );
  };

  const formatTimestamp = (ts: number): string => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const isConnected = bleState.connectionState === 'connected';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Connection Status Header */}
      <View style={styles.statusSection}>
        <Animated.View style={[styles.statusIconContainer, { transform: [{ scale: pulseAnim }] }]}>
          <Ionicons
            name={getStatusIcon() as any}
            size={48}
            color={getStatusColor()}
          />
        </Animated.View>
        <Text style={[styles.statusLabel, { color: getStatusColor() }]}>
          {getStatusLabel()}
        </Text>
        {bleState.isSimulating && (
          <View style={styles.simBadge}>
            <Text style={styles.simBadgeText}>MOCK DATA</Text>
          </View>
        )}
        {bleState.error && (
          <Text style={styles.errorText}>{bleState.error}</Text>
        )}
      </View>

      {/* Battery & Signal */}
      {isConnected && bleState.lastReading && (
        <View style={styles.infoRow}>
          {/* Battery */}
          <View style={styles.infoCard}>
            <Ionicons
              name={bleState.lastReading.batteryLevel > 20 ? 'battery-half' : 'battery-dead'}
              size={24}
              color={bleState.lastReading.batteryLevel > 20 ? COLORS.good : COLORS.danger}
            />
            <Text style={styles.infoValue}>{bleState.lastReading.batteryLevel}%</Text>
            <Text style={styles.infoLabel}>Battery</Text>
          </View>

          {/* Signal Quality */}
          <View style={styles.infoCard}>
            <Ionicons
              name="cellular"
              size={24}
              color={getSignalColor(bleState.lastReading.signalQuality)}
            />
            <Text style={styles.infoValue}>{bleState.lastReading.signalQuality}%</Text>
            <Text style={styles.infoLabel}>Signal</Text>
          </View>

          {/* Last Reading */}
          <View style={styles.infoCard}>
            <Ionicons name="time" size={24} color={COLORS.accent} />
            <Text style={styles.infoValue}>
              {formatTimestamp(bleState.lastReading.timestamp)}
            </Text>
            <Text style={styles.infoLabel}>Last Read</Text>
          </View>
        </View>
      )}

      {/* Hydration Score from Sensor */}
      {isConnected && hydrationScore && (
        <View style={[styles.scoreCard, { borderLeftColor: hydrationScore.status === 'good' ? COLORS.good : hydrationScore.status === 'amber' ? COLORS.warning : COLORS.danger }]}>
          <View style={styles.scoreHeader}>
            <Text style={styles.scoreTitle}>Sensor Hydration Score</Text>
            <View style={[styles.confidenceBadge, { backgroundColor: hydrationScore.confidence > 70 ? COLORS.goodDark : COLORS.warningDark }]}>
              <Text style={styles.confidenceText}>{hydrationScore.confidence}% conf</Text>
            </View>
          </View>
          <Text style={[styles.scoreValue, { color: hydrationScore.status === 'good' ? COLORS.good : hydrationScore.status === 'amber' ? COLORS.warning : COLORS.danger }]}>
            {hydrationScore.score}
          </Text>
          <Text style={styles.scoreTrend}>
            {hydrationScore.trend === 'improving' ? '↑ Improving' : hydrationScore.trend === 'declining' ? '↓ Declining' : '→ Stable'}
          </Text>
        </View>
      )}

      {/* Real-time Sensor Values */}
      {isConnected && bleState.lastReading && (
        <View style={styles.sensorSection}>
          <Text style={styles.sectionTitle}>Live Sensor Data</Text>
          <View style={styles.sensorGrid}>
            <View style={styles.sensorCard}>
              <Ionicons name="pulse" size={20} color={COLORS.water} />
              <Text style={styles.sensorValue}>
                {bleState.lastReading.impedanceMagnitude.toFixed(0)}Ω
              </Text>
              <Text style={styles.sensorLabel}>Impedance</Text>
            </View>
            <View style={styles.sensorCard}>
              <Ionicons name="thermometer" size={20} color={COLORS.warning} />
              <Text style={styles.sensorValue}>
                {bleState.lastReading.skinTemperature.toFixed(1)}°C
              </Text>
              <Text style={styles.sensorLabel}>Skin Temp</Text>
            </View>
            <View style={styles.sensorCard}>
              <Ionicons name="heart" size={20} color={COLORS.danger} />
              <Text style={styles.sensorValue}>
                {Math.round(bleState.lastReading.heartRate)} bpm
              </Text>
              <Text style={styles.sensorLabel}>Heart Rate</Text>
            </View>
            <View style={styles.sensorCard}>
              <Ionicons name="walk" size={20} color={COLORS.accent} />
              <Text style={styles.sensorValue}>
                {Math.round(bleState.lastReading.activityLevel)}%
              </Text>
              <Text style={styles.sensorLabel}>Activity</Text>
            </View>
          </View>
        </View>
      )}

      {/* Action Buttons */}
      <View style={styles.actionsSection}>
        {/* Connect / Scan Button */}
        {!isConnected && !bleState.isSimulating && (
          <TouchableOpacity
            style={[styles.actionButton, styles.primaryButton]}
            onPress={handleConnect}
            activeOpacity={0.7}
            disabled={bleState.connectionState === 'scanning' || bleState.connectionState === 'connecting'}
          >
            <Ionicons name="search" size={24} color={COLORS.textPrimary} />
            <Text style={styles.actionButtonText}>
              {bleState.connectionState === 'scanning' ? 'Searching...' : 'Scan for Device'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Simulate Toggle */}
        <TouchableOpacity
          style={[
            styles.actionButton,
            bleState.isSimulating ? styles.dangerButton : styles.secondaryButton,
          ]}
          onPress={handleSimulateToggle}
          activeOpacity={0.7}
        >
          <Ionicons
            name={bleState.isSimulating ? 'stop-circle' : 'flask'}
            size={24}
            color={bleState.isSimulating ? COLORS.danger : COLORS.accent}
          />
          <Text style={[styles.actionButtonText, { color: bleState.isSimulating ? COLORS.danger : COLORS.accent }]}>
            {bleState.isSimulating ? 'Stop Simulation' : 'Simulate Sensor'}
          </Text>
        </TouchableOpacity>

        {/* Forget Device */}
        {(isConnected || bleState.connectionState === 'reconnecting') && !bleState.isSimulating && (
          <TouchableOpacity
            style={[styles.actionButton, styles.dangerButton]}
            onPress={handleForgetDevice}
            activeOpacity={0.7}
          >
            <Ionicons name="trash" size={24} color={COLORS.danger} />
            <Text style={[styles.actionButtonText, { color: COLORS.danger }]}>
              Forget Device
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Info Footer */}
      <View style={styles.infoFooter}>
        <Ionicons name="information-circle-outline" size={16} color={COLORS.textMuted} />
        <Text style={styles.infoFooterText}>
          Sensor measures bioimpedance to estimate hydration state. For best results, wear the armband snugly on your forearm and calibrate when well-hydrated.
        </Text>
      </View>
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
  statusSection: {
    alignItems: 'center',
    marginVertical: SIZES.paddingLarge,
  },
  statusIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SIZES.padding,
  },
  statusLabel: {
    fontSize: SIZES.fontLarge,
    fontWeight: '700',
  },
  simBadge: {
    marginTop: 8,
    backgroundColor: COLORS.warningDark,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
  },
  simBadgeText: {
    color: COLORS.warning,
    fontSize: SIZES.fontTiny,
    fontWeight: '700',
    letterSpacing: 1,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: SIZES.fontSmall,
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: SIZES.padding,
  },
  infoRow: {
    flexDirection: 'row',
    gap: SIZES.paddingSmall,
    marginBottom: SIZES.padding,
  },
  infoCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadiusSmall,
    padding: SIZES.padding,
    alignItems: 'center',
    gap: 4,
  },
  infoValue: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontSmall,
    fontWeight: '700',
  },
  infoLabel: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTiny,
  },
  scoreCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadius,
    padding: SIZES.paddingLarge,
    marginBottom: SIZES.padding,
    borderLeftWidth: 4,
    alignItems: 'center',
  },
  scoreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  scoreTitle: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontSmall,
    fontWeight: '600',
  },
  confidenceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  confidenceText: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontTiny,
    fontWeight: '600',
  },
  scoreValue: {
    fontSize: 56,
    fontWeight: '800',
  },
  scoreTrend: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontSmall,
    marginTop: 4,
  },
  sensorSection: {
    marginBottom: SIZES.padding,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontMedium,
    fontWeight: '700',
    marginBottom: SIZES.paddingSmall,
  },
  sensorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SIZES.paddingSmall,
  },
  sensorCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadiusSmall,
    padding: SIZES.padding,
    alignItems: 'center',
    gap: 4,
    minHeight: 80,
    justifyContent: 'center',
  },
  sensorValue: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontMedium,
    fontWeight: '700',
  },
  sensorLabel: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTiny,
  },
  actionsSection: {
    gap: SIZES.paddingSmall,
    marginTop: SIZES.padding,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    height: SIZES.buttonHeight,
    borderRadius: SIZES.borderRadius,
    paddingHorizontal: SIZES.paddingLarge,
  },
  primaryButton: {
    backgroundColor: COLORS.primaryDark,
  },
  secondaryButton: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.surfaceLight,
  },
  dangerButton: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.dangerDark,
  },
  actionButtonText: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontBody,
    fontWeight: '700',
  },
  infoFooter: {
    flexDirection: 'row',
    gap: 8,
    marginTop: SIZES.paddingLarge,
    paddingHorizontal: SIZES.paddingSmall,
  },
  infoFooterText: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTiny,
    flex: 1,
    lineHeight: 18,
  },
});
