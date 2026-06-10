import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { COLORS, SIZES, DEFAULT_SETTINGS } from '../constants';
import { UserSettings, ShiftType, WorkIntensity, LocationType } from '../types';
import { getSettings, saveSettings, clearAllData, getWaterLogs, getMorningCheckIn, getRecordsForRange } from '../services/storage';
import {
  registerForNotifications,
  scheduleHydrationReminder,
  cancelAllReminders,
  sendTestNotification,
} from '../services/notifications';

export default function SettingsScreen() {
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS as UserSettings);
  const [dirty, setDirty] = useState(false);
  const [crewNotify, setCrewNotify] = useState(false);
  const [exporting, setExporting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const s = await getSettings();
        setSettings(s);
      })();
    }, [])
  );

  const update = (partial: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
    setDirty(true);
  };

  const handleSave = async () => {
    await saveSettings(settings);
    setDirty(false);

    // Update notification schedule
    if (settings.reminderEnabled) {
      await registerForNotifications();
      await scheduleHydrationReminder();
    } else {
      await cancelAllReminders();
    }

    Alert.alert('✅ Saved', 'Settings updated.');
  };

  const handleReset = () => {
    Alert.alert(
      'Reset All Data?',
      'This will clear all water logs, check-ins, and settings. Cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset Everything',
          style: 'destructive',
          onPress: async () => {
            await clearAllData();
            setSettings(DEFAULT_SETTINGS as UserSettings);
            setDirty(false);
            Alert.alert('Done', 'All data has been cleared.');
          },
        },
      ]
    );
  };

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      const now = new Date();
      let csv = 'type,date,time,amount_ml,weight_kg,urine_colour,sleep_quality,energy\n';

      // Iterate last 30 days
      for (let i = 0; i < 30; i++) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        const dateStr = d.toISOString().split('T')[0];

        // Water logs for this day
        const logs = await getWaterLogs(dateStr);
        logs.forEach((log: any) => {
          const t = new Date(log.timestamp);
          csv += `water,${dateStr},${t.toTimeString().slice(0,5)},${log.amountMl},,,,\n`;
        });

        // Morning check-in for this day
        const checkIn = await getMorningCheckIn(dateStr);
        if (checkIn) {
          csv += `checkin,${dateStr},,${checkIn.weight || ''},${checkIn.urineColour || ''},${checkIn.sleepQuality || ''},${checkIn.energy || ''}\n`;
        }
      }

      const filePath = `${FileSystem.documentDirectory}hydratrack-export.csv`;
      await FileSystem.writeAsStringAsync(filePath, csv, { encoding: FileSystem.EncodingType.UTF8 });

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(filePath, { mimeType: 'text/csv', dialogTitle: 'Export HydraTrack Data' });
      } else {
        Alert.alert('Exported', `Saved to: ${filePath}`);
      }
    } catch (e) {
      Alert.alert('Export Failed', 'Could not export data. Try again.');
    } finally {
      setExporting(false);
    }
  };

  const handleTestNotification = async () => {
    const granted = await registerForNotifications();
    if (granted) {
      await sendTestNotification();
    } else {
      Alert.alert('Permission Required', 'Enable notifications in your device settings.');
    }
  };

  const adjustWeight = (delta: number) => {
    update({ weightKg: Math.max(40, Math.min(200, settings.weightKg + delta)) });
  };

  const SHIFT_OPTIONS: { value: ShiftType; label: string; icon: string }[] = [
    { value: 'day', label: 'Day Shift', icon: 'sunny' },
    { value: 'night', label: 'Night Shift', icon: 'moon' },
    { value: 'off', label: 'Day Off', icon: 'bed' },
  ];

  const INTENSITY_OPTIONS: { value: WorkIntensity; label: string; description: string }[] = [
    { value: 'light', label: 'Light', description: 'Office / control room' },
    { value: 'moderate', label: 'Moderate', description: 'Walking / general site work' },
    { value: 'heavy', label: 'Heavy', description: 'Manual labour / shutdown work' },
  ];

  const LOCATION_OPTIONS: { value: LocationType; label: string; icon: string }[] = [
    { value: 'indoor', label: 'Indoor', icon: 'home' },
    { value: 'outdoor', label: 'Outdoor', icon: 'sunny' },
  ];

  const REMINDER_INTERVALS = [30, 45, 60, 90, 120];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Weight */}
      <Text style={styles.sectionTitle}>Body Weight</Text>
      <View style={styles.weightRow}>
        <TouchableOpacity style={styles.adjustButton} onPress={() => adjustWeight(-1)} activeOpacity={0.7}>
          <Ionicons name="remove" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={styles.weightDisplay}>
          <Text style={styles.weightValue}>{settings.weightKg}</Text>
          <Text style={styles.weightUnit}>kg</Text>
        </View>
        <TouchableOpacity style={styles.adjustButton} onPress={() => adjustWeight(1)} activeOpacity={0.7}>
          <Ionicons name="add" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Default Shift */}
      <Text style={styles.sectionTitle}>Default Shift Type</Text>
      <View style={styles.optionRow}>
        {SHIFT_OPTIONS.map((opt) => (
          <TouchableOpacity
            key={opt.value}
            style={[
              styles.optionButton,
              settings.defaultShiftType === opt.value && styles.optionActive,
            ]}
            onPress={() => update({ defaultShiftType: opt.value })}
            activeOpacity={0.7}
          >
            <Ionicons
              name={opt.icon as any}
              size={24}
              color={settings.defaultShiftType === opt.value ? COLORS.water : COLORS.textMuted}
            />
            <Text
              style={[
                styles.optionLabel,
                settings.defaultShiftType === opt.value && styles.optionLabelActive,
              ]}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Work Intensity */}
      <Text style={styles.sectionTitle}>Default Work Intensity</Text>
      {INTENSITY_OPTIONS.map((opt) => (
        <TouchableOpacity
          key={opt.value}
          style={[
            styles.intensityRow,
            settings.defaultWorkIntensity === opt.value && styles.intensityActive,
          ]}
          onPress={() => update({ defaultWorkIntensity: opt.value })}
          activeOpacity={0.7}
        >
          <View style={styles.intensityLeft}>
            <Text
              style={[
                styles.intensityLabel,
                settings.defaultWorkIntensity === opt.value && styles.intensityLabelActive,
              ]}
            >
              {opt.label}
            </Text>
            <Text style={styles.intensityDesc}>{opt.description}</Text>
          </View>
          {settings.defaultWorkIntensity === opt.value && (
            <Ionicons name="checkmark-circle" size={24} color={COLORS.water} />
          )}
        </TouchableOpacity>
      ))}

      {/* Location */}
      <Text style={styles.sectionTitle}>Default Location</Text>
      <View style={styles.optionRow}>
        {LOCATION_OPTIONS.map((opt) => (
          <TouchableOpacity
            key={opt.value}
            style={[
              styles.optionButton,
              settings.defaultLocation === opt.value && styles.optionActive,
            ]}
            onPress={() => update({ defaultLocation: opt.value })}
            activeOpacity={0.7}
          >
            <Ionicons
              name={opt.icon as any}
              size={24}
              color={settings.defaultLocation === opt.value ? COLORS.water : COLORS.textMuted}
            />
            <Text
              style={[
                styles.optionLabel,
                settings.defaultLocation === opt.value && styles.optionLabelActive,
              ]}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Roster Pattern */}
      <Text style={styles.sectionTitle}>Roster Pattern</Text>
      <View style={styles.rosterRow}>
        <View style={styles.rosterItem}>
          <TouchableOpacity
            style={styles.adjustButtonSmall}
            onPress={() => update({
              rosterPattern: {
                ...settings.rosterPattern,
                daysOn: Math.max(1, settings.rosterPattern.daysOn - 1),
              },
            })}
          >
            <Ionicons name="remove" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.rosterValue}>{settings.rosterPattern.daysOn}</Text>
          <TouchableOpacity
            style={styles.adjustButtonSmall}
            onPress={() => update({
              rosterPattern: {
                ...settings.rosterPattern,
                daysOn: Math.min(28, settings.rosterPattern.daysOn + 1),
              },
            })}
          >
            <Ionicons name="add" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.rosterLabel}>days on</Text>
        </View>
        <Text style={styles.rosterDivider}>/</Text>
        <View style={styles.rosterItem}>
          <TouchableOpacity
            style={styles.adjustButtonSmall}
            onPress={() => update({
              rosterPattern: {
                ...settings.rosterPattern,
                daysOff: Math.max(1, settings.rosterPattern.daysOff - 1),
              },
            })}
          >
            <Ionicons name="remove" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.rosterValue}>{settings.rosterPattern.daysOff}</Text>
          <TouchableOpacity
            style={styles.adjustButtonSmall}
            onPress={() => update({
              rosterPattern: {
                ...settings.rosterPattern,
                daysOff: Math.min(28, settings.rosterPattern.daysOff + 1),
              },
            })}
          >
            <Ionicons name="add" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.rosterLabel}>days off</Text>
        </View>
      </View>

      {/* Notifications */}
      <Text style={styles.sectionTitle}>Notifications</Text>
      <View style={styles.notifRow}>
        <View style={styles.notifLeft}>
          <Text style={styles.notifLabel}>Hydration Reminders</Text>
          <Text style={styles.notifDesc}>Nudge when you haven't logged water</Text>
        </View>
        <Switch
          value={settings.reminderEnabled}
          onValueChange={(val) => update({ reminderEnabled: val })}
          trackColor={{ false: COLORS.surfaceLight, true: COLORS.primaryDark }}
          thumbColor={settings.reminderEnabled ? COLORS.water : COLORS.textMuted}
        />
      </View>

      {settings.reminderEnabled && (
        <>
          <Text style={styles.subLabel}>Reminder Interval</Text>
          <View style={styles.intervalRow}>
            {REMINDER_INTERVALS.map((min) => (
              <TouchableOpacity
                key={min}
                style={[
                  styles.intervalButton,
                  settings.reminderIntervalMin === min && styles.intervalActive,
                ]}
                onPress={() => update({ reminderIntervalMin: min })}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.intervalText,
                    settings.reminderIntervalMin === min && styles.intervalTextActive,
                  ]}
                >
                  {min}m
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={styles.testButton}
            onPress={handleTestNotification}
            activeOpacity={0.7}
          >
            <Ionicons name="notifications-outline" size={20} color={COLORS.textPrimary} />
            <Text style={styles.testButtonText}>Test Notification</Text>
          </TouchableOpacity>
        </>
      )}

      {/* Save Button */}
      {dirty && (
        <TouchableOpacity style={styles.saveButton} onPress={handleSave} activeOpacity={0.7}>
          <Ionicons name="save" size={24} color={COLORS.textPrimary} />
          <Text style={styles.saveButtonText}>Save Settings</Text>
        </TouchableOpacity>
      )}

      {/* CSV Export */}
      <View style={styles.sectionSpacer} />
      <Text style={styles.sectionTitle}>📊 Data Export</Text>
      <TouchableOpacity style={styles.exportButton} onPress={handleExportCSV} activeOpacity={0.7}>
        <Ionicons name="download-outline" size={22} color={COLORS.textPrimary} />
        <Text style={styles.exportButtonText}>Export All Data (CSV)</Text>
      </TouchableOpacity>
      <Text style={styles.exportHint}>Water logs + check-ins for correlation with sensor data</Text>

      {/* Crew Mode */}
      <View style={styles.sectionSpacer} />
      <Text style={styles.sectionTitle}>👷 Crew Mode</Text>
      <View style={styles.crewCard}>
        <View style={styles.crewHeader}>
          <Ionicons name="people" size={24} color={COLORS.textMuted} />
          <Text style={styles.crewTitle}>Coming Soon</Text>
        </View>
        <Text style={styles.crewDesc}>
          Share hydration status with your supervisor. Get crew-wide heat alerts when conditions are dangerous.
        </Text>
        <View style={styles.crewToggleRow}>
          <Text style={styles.crewToggleLabel}>Notify me when available</Text>
          <Switch
            value={crewNotify}
            onValueChange={setCrewNotify}
            trackColor={{ false: COLORS.surfaceLight, true: COLORS.primaryDark }}
            thumbColor={crewNotify ? COLORS.primary : COLORS.textMuted}
          />
        </View>
      </View>

      {/* Reset */}
      <TouchableOpacity style={styles.resetButton} onPress={handleReset} activeOpacity={0.7}>
        <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
        <Text style={styles.resetButtonText}>Reset All Data</Text>
      </TouchableOpacity>

      <Text style={styles.version}>HydraTrack v1.0.0 — Built for the Pilbara 🏜️</Text>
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
    paddingBottom: 60,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontLarge,
    fontWeight: '700',
    marginTop: SIZES.paddingLarge,
    marginBottom: SIZES.padding,
  },
  weightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SIZES.paddingLarge,
    marginBottom: SIZES.padding,
  },
  adjustButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.surfaceLight,
  },
  weightDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  weightValue: {
    color: COLORS.textPrimary,
    fontSize: 40,
    fontWeight: '800',
  },
  weightUnit: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontLarge,
    marginLeft: 4,
  },
  optionRow: {
    flexDirection: 'row',
    gap: SIZES.paddingSmall,
    marginBottom: SIZES.padding,
  },
  optionButton: {
    flex: 1,
    height: SIZES.buttonHeight,
    borderRadius: SIZES.borderRadius,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.surfaceLight,
  },
  optionActive: {
    borderColor: COLORS.water,
    backgroundColor: COLORS.surfaceLight,
  },
  optionLabel: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontSmall,
    fontWeight: '600',
    marginTop: 4,
  },
  optionLabelActive: {
    color: COLORS.water,
  },
  intensityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadiusSmall,
    padding: SIZES.padding,
    marginBottom: SIZES.paddingSmall,
    borderWidth: 2,
    borderColor: COLORS.surfaceLight,
  },
  intensityActive: {
    borderColor: COLORS.water,
    backgroundColor: COLORS.surfaceLight,
  },
  intensityLeft: {
    flex: 1,
  },
  intensityLabel: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontBody,
    fontWeight: '700',
  },
  intensityLabelActive: {
    color: COLORS.water,
  },
  intensityDesc: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontSmall,
    marginTop: 2,
  },
  rosterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SIZES.padding,
  },
  rosterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SIZES.paddingSmall,
  },
  rosterValue: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontTitle,
    fontWeight: '800',
    minWidth: 36,
    textAlign: 'center',
  },
  rosterLabel: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontSmall,
  },
  rosterDivider: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTitle,
  },
  adjustButtonSmall: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.surfaceLight,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadius,
    padding: SIZES.padding,
    marginBottom: SIZES.padding,
  },
  notifLeft: {
    flex: 1,
  },
  notifLabel: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontBody,
    fontWeight: '700',
  },
  notifDesc: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontSmall,
    marginTop: 2,
  },
  subLabel: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontSmall,
    fontWeight: '600',
    marginBottom: SIZES.paddingSmall,
  },
  intervalRow: {
    flexDirection: 'row',
    gap: SIZES.paddingSmall,
    marginBottom: SIZES.padding,
  },
  intervalButton: {
    flex: 1,
    height: 48,
    borderRadius: SIZES.borderRadiusSmall,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.surfaceLight,
  },
  intervalActive: {
    borderColor: COLORS.water,
    backgroundColor: COLORS.surfaceLight,
  },
  intervalText: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontSmall,
    fontWeight: '600',
  },
  intervalTextActive: {
    color: COLORS.water,
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: SIZES.borderRadiusSmall,
    backgroundColor: COLORS.surfaceLight,
    marginBottom: SIZES.padding,
  },
  testButtonText: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontSmall,
    fontWeight: '600',
  },
  saveButton: {
    height: SIZES.buttonHeight,
    borderRadius: SIZES.borderRadius,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: SIZES.paddingLarge,
    marginBottom: SIZES.padding,
  },
  saveButtonText: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontMedium,
    fontWeight: '700',
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: SIZES.borderRadiusSmall,
    backgroundColor: COLORS.dangerDark,
    marginTop: SIZES.paddingLarge,
  },
  resetButtonText: {
    color: COLORS.danger,
    fontSize: SIZES.fontSmall,
    fontWeight: '600',
  },
  version: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTiny,
    textAlign: 'center',
    marginTop: SIZES.paddingLarge,
  },
  sectionSpacer: {
    height: SIZES.paddingLarge,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontMedium,
    fontWeight: '700',
    marginBottom: SIZES.padding,
  },
  exportButton: {
    height: SIZES.buttonHeight,
    borderRadius: SIZES.borderRadius,
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  exportButtonText: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontSmall,
    fontWeight: '600',
  },
  exportHint: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTiny,
    marginTop: 6,
    textAlign: 'center',
  },
  crewCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadius,
    padding: SIZES.padding,
    borderWidth: 1,
    borderColor: COLORS.surfaceLight,
  },
  crewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  crewTitle: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontMedium,
    fontWeight: '700',
  },
  crewDesc: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontSmall,
    lineHeight: 20,
    marginBottom: SIZES.padding,
  },
  crewToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  crewToggleLabel: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontSmall,
  },
});
