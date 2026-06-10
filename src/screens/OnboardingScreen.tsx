import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../constants';
import { ShiftType, WorkIntensity, LocationType } from '../types';
import { saveSettings, getSettings } from '../services/storage';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface OnboardingScreenProps {
  onComplete: () => void;
}

type RosterPreset = '8/6' | '2/1' | '4/3' | 'custom';

export default function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const [step, setStep] = useState(0);
  const [weight, setWeight] = useState(85);
  const [rosterPreset, setRosterPreset] = useState<RosterPreset>('8/6');
  const [daysOn, setDaysOn] = useState(8);
  const [daysOff, setDaysOff] = useState(6);
  const [shiftType, setShiftType] = useState<ShiftType>('day');
  const [workIntensity, setWorkIntensity] = useState<WorkIntensity>('moderate');
  const [location, setLocation] = useState<LocationType>('outdoor');

  const STEPS = ['Weight', 'Roster', 'Shift', 'Location'];

  const handleRosterPreset = (preset: RosterPreset) => {
    setRosterPreset(preset);
    switch (preset) {
      case '8/6':
        setDaysOn(8);
        setDaysOff(6);
        break;
      case '2/1':
        setDaysOn(14);
        setDaysOff(7);
        break;
      case '4/3':
        setDaysOn(4);
        setDaysOff(3);
        break;
      case 'custom':
        break;
    }
  };

  const handleComplete = async () => {
    const settings = await getSettings();
    const updated = {
      ...settings,
      weightKg: weight,
      rosterPattern: { daysOn, daysOff },
      defaultShiftType: shiftType,
      defaultWorkIntensity: workIntensity,
      defaultLocation: location,
      onboardingComplete: true,
      rosterStartDate: new Date().toISOString().split('T')[0],
    };
    await saveSettings(updated);
    onComplete();
  };

  const adjustWeight = (delta: number) => {
    setWeight((prev) => Math.max(40, Math.min(200, prev + delta)));
  };

  const canProceed = () => {
    return true; // All steps have defaults
  };

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepEmoji}>⚖️</Text>
            <Text style={styles.stepTitle}>Your Weight</Text>
            <Text style={styles.stepDesc}>
              Used to calculate your daily hydration target. You can update this later.
            </Text>
            <View style={styles.weightRow}>
              <TouchableOpacity
                style={styles.weightButton}
                onPress={() => adjustWeight(-5)}
                activeOpacity={0.7}
              >
                <Text style={styles.weightButtonText}>-5</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.weightButton}
                onPress={() => adjustWeight(-1)}
                activeOpacity={0.7}
              >
                <Ionicons name="remove" size={28} color={COLORS.textPrimary} />
              </TouchableOpacity>
              <View style={styles.weightDisplay}>
                <Text style={styles.weightValue}>{weight}</Text>
                <Text style={styles.weightUnit}>kg</Text>
              </View>
              <TouchableOpacity
                style={styles.weightButton}
                onPress={() => adjustWeight(1)}
                activeOpacity={0.7}
              >
                <Ionicons name="add" size={28} color={COLORS.textPrimary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.weightButton}
                onPress={() => adjustWeight(5)}
                activeOpacity={0.7}
              >
                <Text style={styles.weightButtonText}>+5</Text>
              </TouchableOpacity>
            </View>
          </View>
        );

      case 1:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepEmoji}>📅</Text>
            <Text style={styles.stepTitle}>Roster Pattern</Text>
            <Text style={styles.stepDesc}>
              How many days on-site vs days off? This helps track your hydration across swings.
            </Text>
            <View style={styles.presetGrid}>
              {([
                { key: '8/6' as RosterPreset, label: '8 on / 6 off', desc: 'Standard Pilbara' },
                { key: '2/1' as RosterPreset, label: '2 on / 1 off', desc: '14/7 weeks' },
                { key: '4/3' as RosterPreset, label: '4 on / 3 off', desc: 'Short swing' },
                { key: 'custom' as RosterPreset, label: 'Custom', desc: 'Set your own' },
              ]).map((preset) => (
                <TouchableOpacity
                  key={preset.key}
                  style={[
                    styles.presetButton,
                    rosterPreset === preset.key && styles.presetActive,
                  ]}
                  onPress={() => handleRosterPreset(preset.key)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.presetLabel,
                      rosterPreset === preset.key && styles.presetLabelActive,
                    ]}
                  >
                    {preset.label}
                  </Text>
                  <Text style={styles.presetDesc}>{preset.desc}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {rosterPreset === 'custom' && (
              <View style={styles.customRosterRow}>
                <View style={styles.customRosterItem}>
                  <Text style={styles.customRosterLabel}>Days On</Text>
                  <View style={styles.customRosterAdjust}>
                    <TouchableOpacity
                      style={styles.adjustButtonSmall}
                      onPress={() => setDaysOn(Math.max(1, daysOn - 1))}
                    >
                      <Ionicons name="remove" size={20} color={COLORS.textPrimary} />
                    </TouchableOpacity>
                    <Text style={styles.customRosterValue}>{daysOn}</Text>
                    <TouchableOpacity
                      style={styles.adjustButtonSmall}
                      onPress={() => setDaysOn(Math.min(28, daysOn + 1))}
                    >
                      <Ionicons name="add" size={20} color={COLORS.textPrimary} />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.customRosterItem}>
                  <Text style={styles.customRosterLabel}>Days Off</Text>
                  <View style={styles.customRosterAdjust}>
                    <TouchableOpacity
                      style={styles.adjustButtonSmall}
                      onPress={() => setDaysOff(Math.max(1, daysOff - 1))}
                    >
                      <Ionicons name="remove" size={20} color={COLORS.textPrimary} />
                    </TouchableOpacity>
                    <Text style={styles.customRosterValue}>{daysOff}</Text>
                    <TouchableOpacity
                      style={styles.adjustButtonSmall}
                      onPress={() => setDaysOff(Math.min(28, daysOff + 1))}
                    >
                      <Ionicons name="add" size={20} color={COLORS.textPrimary} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
          </View>
        );

      case 2:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepEmoji}>⛑️</Text>
            <Text style={styles.stepTitle}>Default Shift</Text>
            <Text style={styles.stepDesc}>
              What's your typical shift and work intensity? You can change this day-to-day.
            </Text>
            <Text style={styles.optionGroupLabel}>Shift Type</Text>
            <View style={styles.optionRow}>
              {([
                { value: 'day' as ShiftType, label: 'Day', icon: 'sunny' },
                { value: 'night' as ShiftType, label: 'Night', icon: 'moon' },
              ]).map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.optionButton,
                    shiftType === opt.value && styles.optionActive,
                  ]}
                  onPress={() => setShiftType(opt.value)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={opt.icon as any}
                    size={28}
                    color={shiftType === opt.value ? COLORS.water : COLORS.textMuted}
                  />
                  <Text
                    style={[
                      styles.optionLabel,
                      shiftType === opt.value && styles.optionLabelActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.optionGroupLabel}>Work Intensity</Text>
            {([
              { value: 'light' as WorkIntensity, label: 'Light', desc: 'Office / control room', icon: '💻' },
              { value: 'moderate' as WorkIntensity, label: 'Moderate', desc: 'Walking / general site work', icon: '🚶' },
              { value: 'heavy' as WorkIntensity, label: 'Heavy', desc: 'Manual labour / shutdown', icon: '💪' },
            ]).map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[
                  styles.intensityRow,
                  workIntensity === opt.value && styles.intensityActive,
                ]}
                onPress={() => setWorkIntensity(opt.value)}
                activeOpacity={0.7}
              >
                <Text style={styles.intensityIcon}>{opt.icon}</Text>
                <View style={styles.intensityLeft}>
                  <Text
                    style={[
                      styles.intensityLabel,
                      workIntensity === opt.value && styles.intensityLabelActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                  <Text style={styles.intensityDesc}>{opt.desc}</Text>
                </View>
                {workIntensity === opt.value && (
                  <Ionicons name="checkmark-circle" size={24} color={COLORS.water} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        );

      case 3:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepEmoji}>📍</Text>
            <Text style={styles.stepTitle}>Work Location</Text>
            <Text style={styles.stepDesc}>
              Outdoor work in the Pilbara means higher fluid needs. This adjusts your targets.
            </Text>
            <View style={styles.locationGrid}>
              {([
                { value: 'outdoor' as LocationType, label: 'Outdoor', icon: 'sunny', desc: 'On the tools, in the sun' },
                { value: 'indoor' as LocationType, label: 'Indoor', icon: 'home', desc: 'A/C, control room, crib room' },
              ]).map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.locationButton,
                    location === opt.value && styles.locationActive,
                  ]}
                  onPress={() => setLocation(opt.value)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={opt.icon as any}
                    size={40}
                    color={location === opt.value ? COLORS.water : COLORS.textMuted}
                  />
                  <Text
                    style={[
                      styles.locationLabel,
                      location === opt.value && styles.locationLabelActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                  <Text style={styles.locationDesc}>{opt.desc}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        );
    }
  };

  return (
    <View style={styles.container}>
      {/* Progress Dots */}
      <View style={styles.progressRow}>
        {STEPS.map((_, i) => (
          <View
            key={i}
            style={[
              styles.progressDot,
              i === step && styles.progressDotActive,
              i < step && styles.progressDotComplete,
            ]}
          />
        ))}
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderStep()}
      </ScrollView>

      {/* Navigation Buttons */}
      <View style={styles.navRow}>
        {step > 0 ? (
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => setStep(step - 1)}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        <TouchableOpacity
          style={[styles.nextButton, step === STEPS.length - 1 && styles.completeButton]}
          onPress={() => {
            if (step < STEPS.length - 1) {
              setStep(step + 1);
            } else {
              handleComplete();
            }
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.nextText}>
            {step === STEPS.length - 1 ? "Let's Go! 💧" : 'Next'}
          </Text>
          {step < STEPS.length - 1 && (
            <Ionicons name="arrow-forward" size={24} color={COLORS.textPrimary} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: 60,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: SIZES.padding,
    marginBottom: SIZES.padding,
  },
  progressDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.surfaceLight,
  },
  progressDotActive: {
    backgroundColor: COLORS.water,
    width: 32,
  },
  progressDotComplete: {
    backgroundColor: COLORS.good,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SIZES.padding,
    paddingBottom: 20,
  },
  stepContent: {
    alignItems: 'center',
  },
  stepEmoji: {
    fontSize: 48,
    marginBottom: SIZES.padding,
  },
  stepTitle: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontTitle,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: SIZES.paddingSmall,
  },
  stepDesc: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontBody,
    textAlign: 'center',
    marginBottom: SIZES.paddingLarge,
    lineHeight: 24,
  },
  // Weight step
  weightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: SIZES.padding,
  },
  weightButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.surfaceLight,
  },
  weightButtonText: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontBody,
    fontWeight: '700',
  },
  weightDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginHorizontal: SIZES.padding,
  },
  weightValue: {
    color: COLORS.textPrimary,
    fontSize: 56,
    fontWeight: '800',
  },
  weightUnit: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontLarge,
    marginLeft: 4,
  },
  // Roster step
  presetGrid: {
    width: '100%',
    gap: SIZES.paddingSmall,
  },
  presetButton: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadius,
    padding: SIZES.padding,
    borderWidth: 2,
    borderColor: COLORS.surfaceLight,
  },
  presetActive: {
    borderColor: COLORS.water,
    backgroundColor: COLORS.surfaceLight,
  },
  presetLabel: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontMedium,
    fontWeight: '700',
  },
  presetLabelActive: {
    color: COLORS.water,
  },
  presetDesc: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontSmall,
    marginTop: 2,
  },
  customRosterRow: {
    flexDirection: 'row',
    gap: SIZES.paddingLarge,
    marginTop: SIZES.padding,
    width: '100%',
    justifyContent: 'center',
  },
  customRosterItem: {
    alignItems: 'center',
  },
  customRosterLabel: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontSmall,
    fontWeight: '600',
    marginBottom: SIZES.paddingSmall,
  },
  customRosterAdjust: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SIZES.paddingSmall,
  },
  customRosterValue: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontTitle,
    fontWeight: '800',
    minWidth: 36,
    textAlign: 'center',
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
  // Shift step
  optionGroupLabel: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontSmall,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    alignSelf: 'flex-start',
    marginBottom: SIZES.paddingSmall,
    marginTop: SIZES.padding,
    width: '100%',
  },
  optionRow: {
    flexDirection: 'row',
    gap: SIZES.paddingSmall,
    width: '100%',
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
    width: '100%',
    gap: 12,
  },
  intensityActive: {
    borderColor: COLORS.water,
    backgroundColor: COLORS.surfaceLight,
  },
  intensityIcon: {
    fontSize: 24,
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
  // Location step
  locationGrid: {
    flexDirection: 'row',
    gap: SIZES.padding,
    width: '100%',
  },
  locationButton: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadius,
    padding: SIZES.paddingLarge,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.surfaceLight,
  },
  locationActive: {
    borderColor: COLORS.water,
    backgroundColor: COLORS.surfaceLight,
  },
  locationLabel: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontMedium,
    fontWeight: '700',
    marginTop: SIZES.paddingSmall,
  },
  locationLabelActive: {
    color: COLORS.water,
  },
  locationDesc: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTiny,
    textAlign: 'center',
    marginTop: 4,
  },
  // Navigation
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SIZES.padding,
    paddingBottom: 40,
    gap: SIZES.padding,
  },
  backButton: {
    flex: 1,
    height: SIZES.buttonHeight,
    borderRadius: SIZES.borderRadius,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  backText: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontMedium,
    fontWeight: '600',
  },
  nextButton: {
    flex: 2,
    height: SIZES.buttonHeight,
    borderRadius: SIZES.borderRadius,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  completeButton: {
    backgroundColor: COLORS.good,
  },
  nextText: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontMedium,
    fontWeight: '700',
  },
});
