import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS, SIZES, URINE_DESCRIPTIONS, DEHYDRATION_SYMPTOMS } from '../constants';
import { MorningCheckIn, UrineColour, ShiftPrompt } from '../types';
import { getMorningCheckIn, saveMorningCheckIn, getSettings, saveSettings } from '../services/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SHIFT_PROMPT_KEY = 'hydra_shift_prompt_';

async function getShiftPrompt(date: string, type: 'pre-shift' | 'post-shift'): Promise<ShiftPrompt | null> {
  try {
    const raw = await AsyncStorage.getItem(`${SHIFT_PROMPT_KEY}${type}_${date}`);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return null;
}

async function saveShiftPrompt(prompt: ShiftPrompt): Promise<void> {
  await AsyncStorage.setItem(
    `${SHIFT_PROMPT_KEY}${prompt.type}_${prompt.date}`,
    JSON.stringify(prompt)
  );
}

// Actual colour-coded urine scale
const URINE_COLORS: string[] = [
  '#f7f3a8', // 1 - nearly clear
  '#f0e87c', // 2 - pale yellow
  '#e6d84e', // 3 - light yellow
  '#d4b832', // 4 - yellow
  '#c49a1a', // 5 - dark yellow
  '#a67b10', // 6 - amber
  '#7a5410', // 7 - dark amber
  '#8B4513', // 8 - brown/very dark
];

type TabMode = 'morning' | 'pre-shift' | 'post-shift';

export default function CheckInScreen() {
  const [tab, setTab] = useState<TabMode>('morning');
  const [weight, setWeight] = useState(85);
  const [urineColour, setUrineColour] = useState<UrineColour>(3);
  const [sleepQuality, setSleepQuality] = useState(5);
  const [energyLevel, setEnergyLevel] = useState(5);
  const [existingCheckIn, setExistingCheckIn] = useState<MorningCheckIn | null>(null);
  const [saved, setSaved] = useState(false);

  // Pre-shift state
  const [readiness, setReadiness] = useState(3);
  const [preShiftSaved, setPreShiftSaved] = useState(false);

  // Post-shift state
  const [feeling, setFeeling] = useState(3);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [postShiftSaved, setPostShiftSaved] = useState(false);

  const today = new Date().toISOString().split('T')[0];

  useFocusEffect(
    useCallback(() => {
      (async () => {
        // Morning check-in
        const existing = await getMorningCheckIn();
        if (existing) {
          setExistingCheckIn(existing);
          setWeight(existing.weightKg);
          setUrineColour(existing.urineColour);
          setSleepQuality(existing.sleepQuality);
          setEnergyLevel(existing.energyLevel);
          setSaved(true);
        } else {
          const settings = await getSettings();
          setWeight(settings.weightKg);
          setSaved(false);
        }

        // Pre-shift prompt
        const preShift = await getShiftPrompt(today, 'pre-shift');
        if (preShift) {
          setReadiness(preShift.readinessRating ?? 3);
          setPreShiftSaved(true);
        } else {
          setPreShiftSaved(false);
        }

        // Post-shift prompt
        const postShift = await getShiftPrompt(today, 'post-shift');
        if (postShift) {
          setFeeling(postShift.feelingRating ?? 3);
          setSymptoms(postShift.symptoms ?? []);
          setPostShiftSaved(true);
        } else {
          setPostShiftSaved(false);
        }
      })();
    }, [])
  );

  const handleSaveMorning = async () => {
    const checkIn: MorningCheckIn = {
      id: `checkin_${today}`,
      date: today,
      timestamp: Date.now(),
      weightKg: weight,
      urineColour,
      sleepQuality,
      energyLevel,
    };
    await saveMorningCheckIn(checkIn);
    const settings = await getSettings();
    settings.weightKg = weight;
    await saveSettings(settings);
    setExistingCheckIn(checkIn);
    setSaved(true);
    Alert.alert('✅ Saved', 'Morning check-in recorded. Stay hydrated!');
  };

  const handleSavePreShift = async () => {
    const prompt: ShiftPrompt = {
      id: `preshift_${today}`,
      date: today,
      type: 'pre-shift',
      timestamp: Date.now(),
      readinessRating: readiness,
    };
    await saveShiftPrompt(prompt);
    setPreShiftSaved(true);
    Alert.alert('✅ Logged', 'Pre-shift readiness recorded. Have a safe shift!');
  };

  const handleSavePostShift = async () => {
    const prompt: ShiftPrompt = {
      id: `postshift_${today}`,
      date: today,
      type: 'post-shift',
      timestamp: Date.now(),
      feelingRating: feeling,
      symptoms: symptoms.length > 0 ? symptoms : undefined,
    };
    await saveShiftPrompt(prompt);
    setPostShiftSaved(true);
    Alert.alert('✅ Logged', 'Post-shift check recorded. Rest up!');
  };

  const toggleSymptom = (id: string) => {
    setPostShiftSaved(false);
    if (id === 'none') {
      setSymptoms([]);
      return;
    }
    setSymptoms((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev.filter((s) => s !== 'none'), id]
    );
  };

  const adjustWeight = (delta: number) => {
    setWeight((prev) => Math.max(40, Math.min(200, prev + delta)));
    setSaved(false);
  };

  const getUrineStatus = (colour: UrineColour): { label: string; color: string } => {
    if (colour <= 3) return { label: 'Well hydrated', color: COLORS.good };
    if (colour <= 5) return { label: 'Mildly dehydrated', color: COLORS.warning };
    return { label: 'Dehydrated — drink now', color: COLORS.danger };
  };

  const getReadinessLabel = (val: number): string => {
    if (val <= 1) return 'Not ready — exhausted';
    if (val <= 2) return 'Below average';
    if (val <= 3) return 'Average — okay to go';
    if (val <= 4) return 'Good — feeling fresh';
    return 'Peak — fully charged';
  };

  const getFeelingLabel = (val: number): string => {
    if (val <= 1) return 'Terrible — wiped out';
    if (val <= 2) return 'Below average';
    if (val <= 3) return 'Okay — normal tired';
    if (val <= 4) return 'Good — managed well';
    return 'Great — strong shift';
  };

  const renderMorningTab = () => (
    <>
      {saved && (
        <View style={styles.savedBanner}>
          <Ionicons name="checkmark-circle" size={20} color={COLORS.good} />
          <Text style={styles.savedText}>Check-in recorded for today</Text>
        </View>
      )}

      {/* Weight */}
      <Text style={styles.sectionTitle}>Body Weight</Text>
      <View style={styles.weightRow}>
        <TouchableOpacity style={styles.weightButton} onPress={() => adjustWeight(-1)} activeOpacity={0.7}>
          <Ionicons name="remove" size={28} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={styles.weightDisplay}>
          <Text style={styles.weightValue}>{weight}</Text>
          <Text style={styles.weightUnit}>kg</Text>
        </View>
        <TouchableOpacity style={styles.weightButton} onPress={() => adjustWeight(1)} activeOpacity={0.7}>
          <Ionicons name="add" size={28} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Urine Colour - Color coded */}
      <Text style={styles.sectionTitle}>Urine Colour</Text>
      <Text style={styles.sectionSubtitle}>
        {URINE_DESCRIPTIONS[urineColour - 1]} — {getUrineStatus(urineColour).label}
      </Text>
      <View style={styles.urineGrid}>
        {([1, 2, 3, 4, 5, 6, 7, 8] as UrineColour[]).map((num) => (
          <TouchableOpacity
            key={num}
            style={[
              styles.urineButton,
              { backgroundColor: URINE_COLORS[num - 1] },
              urineColour === num && styles.urineSelected,
            ]}
            onPress={() => { setUrineColour(num); setSaved(false); }}
            activeOpacity={0.7}
          >
            <Text style={[styles.urineNumber, num >= 6 && { color: '#fff' }]}>{num}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={[styles.urineStatusBar, { backgroundColor: getUrineStatus(urineColour).color }]}>
        <Text style={styles.urineStatusText}>{getUrineStatus(urineColour).label}</Text>
      </View>

      {/* Sleep Quality */}
      <Text style={styles.sectionTitle}>Sleep Quality</Text>
      <View style={styles.sliderRow}>
        <TouchableOpacity style={styles.sliderButton} onPress={() => { setSleepQuality(Math.max(1, sleepQuality - 1)); setSaved(false); }} activeOpacity={0.7}>
          <Ionicons name="remove" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={styles.sliderDisplay}>
          <Text style={styles.sliderValue}>{sleepQuality}</Text>
          <Text style={styles.sliderMax}>/10</Text>
        </View>
        <TouchableOpacity style={styles.sliderButton} onPress={() => { setSleepQuality(Math.min(10, sleepQuality + 1)); setSaved(false); }} activeOpacity={0.7}>
          <Ionicons name="add" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>
      <View style={styles.sliderBar}>
        <View style={[styles.sliderFill, { width: `${sleepQuality * 10}%` }]} />
      </View>

      {/* Energy Level */}
      <Text style={styles.sectionTitle}>Energy Level</Text>
      <View style={styles.sliderRow}>
        <TouchableOpacity style={styles.sliderButton} onPress={() => { setEnergyLevel(Math.max(1, energyLevel - 1)); setSaved(false); }} activeOpacity={0.7}>
          <Ionicons name="remove" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={styles.sliderDisplay}>
          <Text style={styles.sliderValue}>{energyLevel}</Text>
          <Text style={styles.sliderMax}>/10</Text>
        </View>
        <TouchableOpacity style={styles.sliderButton} onPress={() => { setEnergyLevel(Math.min(10, energyLevel + 1)); setSaved(false); }} activeOpacity={0.7}>
          <Ionicons name="add" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>
      <View style={styles.sliderBar}>
        <View style={[styles.sliderFill, { width: `${energyLevel * 10}%`, backgroundColor: COLORS.warning }]} />
      </View>

      <TouchableOpacity style={[styles.saveButton, saved && styles.saveButtonSaved]} onPress={handleSaveMorning} activeOpacity={0.7}>
        <Ionicons name={saved ? 'checkmark-circle' : 'save'} size={24} color={COLORS.textPrimary} />
        <Text style={styles.saveButtonText}>{saved ? 'Update Check-in' : 'Save Check-in'}</Text>
      </TouchableOpacity>
    </>
  );

  const renderPreShiftTab = () => (
    <>
      {preShiftSaved && (
        <View style={styles.savedBanner}>
          <Ionicons name="checkmark-circle" size={20} color={COLORS.good} />
          <Text style={styles.savedText}>Pre-shift readiness logged</Text>
        </View>
      )}

      <View style={styles.promptHeader}>
        <Text style={styles.promptEmoji}>🏗️</Text>
        <Text style={styles.promptTitle}>Starting Shift?</Text>
        <Text style={styles.promptDesc}>Rate your readiness before you head out</Text>
      </View>

      <Text style={styles.sectionTitle}>Overall Readiness</Text>
      <Text style={styles.sectionSubtitle}>{getReadinessLabel(readiness)}</Text>

      <View style={styles.ratingRow}>
        {[1, 2, 3, 4, 5].map((val) => (
          <TouchableOpacity
            key={val}
            style={[styles.ratingButton, readiness === val && styles.ratingActive]}
            onPress={() => { setReadiness(val); setPreShiftSaved(false); }}
            activeOpacity={0.7}
          >
            <Text style={[styles.ratingNumber, readiness === val && styles.ratingNumberActive]}>
              {val}
            </Text>
            <Text style={styles.ratingLabel}>
              {val === 1 ? '😴' : val === 2 ? '😑' : val === 3 ? '🙂' : val === 4 ? '💪' : '🔥'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.readinessIndicator}>
        <View style={[styles.readinessBar, {
          width: `${readiness * 20}%`,
          backgroundColor: readiness <= 2 ? COLORS.danger : readiness <= 3 ? COLORS.warning : COLORS.good,
        }]} />
      </View>

      <TouchableOpacity
        style={[styles.saveButton, preShiftSaved && styles.saveButtonSaved]}
        onPress={handleSavePreShift}
        activeOpacity={0.7}
      >
        <Ionicons name={preShiftSaved ? 'checkmark-circle' : 'flag'} size={24} color={COLORS.textPrimary} />
        <Text style={styles.saveButtonText}>{preShiftSaved ? 'Update' : 'Log & Start Shift'}</Text>
      </TouchableOpacity>
    </>
  );

  const renderPostShiftTab = () => (
    <>
      {postShiftSaved && (
        <View style={styles.savedBanner}>
          <Ionicons name="checkmark-circle" size={20} color={COLORS.good} />
          <Text style={styles.savedText}>Post-shift check recorded</Text>
        </View>
      )}

      <View style={styles.promptHeader}>
        <Text style={styles.promptEmoji}>🏁</Text>
        <Text style={styles.promptTitle}>End of Shift</Text>
        <Text style={styles.promptDesc}>How do you feel? Track symptoms to spot patterns.</Text>
      </View>

      <Text style={styles.sectionTitle}>How Do You Feel?</Text>
      <Text style={styles.sectionSubtitle}>{getFeelingLabel(feeling)}</Text>

      <View style={styles.ratingRow}>
        {[1, 2, 3, 4, 5].map((val) => (
          <TouchableOpacity
            key={val}
            style={[styles.ratingButton, feeling === val && styles.ratingActive]}
            onPress={() => { setFeeling(val); setPostShiftSaved(false); }}
            activeOpacity={0.7}
          >
            <Text style={[styles.ratingNumber, feeling === val && styles.ratingNumberActive]}>
              {val}
            </Text>
            <Text style={styles.ratingLabel}>
              {val === 1 ? '💀' : val === 2 ? '😓' : val === 3 ? '😐' : val === 4 ? '🙂' : '💪'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Any Symptoms?</Text>
      <View style={styles.symptomGrid}>
        {DEHYDRATION_SYMPTOMS.map((symptom) => (
          <TouchableOpacity
            key={symptom.id}
            style={[
              styles.symptomButton,
              symptoms.includes(symptom.id) && styles.symptomActive,
              symptom.id === 'none' && symptoms.length === 0 && styles.symptomGood,
            ]}
            onPress={() => { toggleSymptom(symptom.id); }}
            activeOpacity={0.7}
          >
            <Text style={styles.symptomIcon}>{symptom.icon}</Text>
            <Text style={[
              styles.symptomLabel,
              symptoms.includes(symptom.id) && styles.symptomLabelActive,
            ]}>
              {symptom.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.saveButton, postShiftSaved && styles.saveButtonSaved]}
        onPress={handleSavePostShift}
        activeOpacity={0.7}
      >
        <Ionicons name={postShiftSaved ? 'checkmark-circle' : 'flag'} size={24} color={COLORS.textPrimary} />
        <Text style={styles.saveButtonText}>{postShiftSaved ? 'Update' : 'Log End of Shift'}</Text>
      </TouchableOpacity>
    </>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Tab Switcher */}
      <View style={styles.tabRow}>
        {([
          { key: 'morning' as TabMode, label: 'Morning', icon: 'sunny' },
          { key: 'pre-shift' as TabMode, label: 'Pre-Shift', icon: 'flag' },
          { key: 'post-shift' as TabMode, label: 'Post-Shift', icon: 'checkmark-done' },
        ]).map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabButton, tab === t.key && styles.tabActive]}
            onPress={() => setTab(t.key)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={t.icon as any}
              size={18}
              color={tab === t.key ? COLORS.water : COLORS.textMuted}
            />
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'morning' && renderMorningTab()}
      {tab === 'pre-shift' && renderPreShiftTab()}
      {tab === 'post-shift' && renderPostShiftTab()}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SIZES.padding, paddingBottom: 40 },
  tabRow: {
    flexDirection: 'row',
    gap: SIZES.paddingSmall,
    marginBottom: SIZES.paddingLarge,
  },
  tabButton: {
    flex: 1,
    height: 48,
    borderRadius: SIZES.borderRadiusSmall,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabActive: { backgroundColor: COLORS.surfaceLight, borderWidth: 1, borderColor: COLORS.water },
  tabText: { color: COLORS.textMuted, fontSize: SIZES.fontTiny, fontWeight: '600' },
  tabTextActive: { color: COLORS.water },
  savedBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.goodDark, borderRadius: SIZES.borderRadiusSmall,
    padding: SIZES.padding, marginBottom: SIZES.padding,
  },
  savedText: { color: COLORS.good, fontSize: SIZES.fontBody, fontWeight: '600' },
  sectionTitle: {
    color: COLORS.textPrimary, fontSize: SIZES.fontLarge, fontWeight: '700',
    marginTop: SIZES.paddingLarge, marginBottom: SIZES.paddingSmall,
  },
  sectionSubtitle: { color: COLORS.textSecondary, fontSize: SIZES.fontSmall, marginBottom: SIZES.padding },
  weightRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SIZES.paddingLarge },
  weightButton: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.surface,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.surfaceLight,
  },
  weightDisplay: { flexDirection: 'row', alignItems: 'baseline' },
  weightValue: { color: COLORS.textPrimary, fontSize: 48, fontWeight: '800' },
  weightUnit: { color: COLORS.textSecondary, fontSize: SIZES.fontLarge, marginLeft: 4 },
  urineGrid: { flexDirection: 'row', gap: 8, marginBottom: SIZES.padding },
  urineButton: { flex: 1, height: 56, borderRadius: SIZES.borderRadiusSmall, alignItems: 'center', justifyContent: 'center' },
  urineSelected: { borderWidth: 3, borderColor: COLORS.textPrimary, transform: [{ scale: 1.1 }] },
  urineNumber: { fontSize: SIZES.fontMedium, fontWeight: '800', color: '#1a1a1a' },
  urineStatusBar: { borderRadius: SIZES.borderRadiusSmall, padding: SIZES.paddingSmall, alignItems: 'center', marginBottom: SIZES.padding },
  urineStatusText: { color: COLORS.textPrimary, fontSize: SIZES.fontSmall, fontWeight: '700' },
  sliderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SIZES.paddingLarge, marginBottom: SIZES.paddingSmall },
  sliderButton: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.surface,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.surfaceLight,
  },
  sliderDisplay: { flexDirection: 'row', alignItems: 'baseline' },
  sliderValue: { color: COLORS.textPrimary, fontSize: 36, fontWeight: '800' },
  sliderMax: { color: COLORS.textMuted, fontSize: SIZES.fontMedium, marginLeft: 2 },
  sliderBar: { height: 8, borderRadius: 4, backgroundColor: COLORS.surfaceLight, overflow: 'hidden', marginBottom: SIZES.padding },
  sliderFill: { height: '100%', borderRadius: 4, backgroundColor: COLORS.primary },
  saveButton: {
    height: SIZES.buttonHeight, borderRadius: SIZES.borderRadius, backgroundColor: COLORS.primary,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: SIZES.paddingLarge,
  },
  saveButtonSaved: { backgroundColor: COLORS.goodDark },
  saveButtonText: { color: COLORS.textPrimary, fontSize: SIZES.fontMedium, fontWeight: '700' },
  // Pre/Post shift styles
  promptHeader: { alignItems: 'center', marginBottom: SIZES.padding },
  promptEmoji: { fontSize: 48, marginBottom: 8 },
  promptTitle: { color: COLORS.textPrimary, fontSize: SIZES.fontTitle, fontWeight: '800' },
  promptDesc: { color: COLORS.textSecondary, fontSize: SIZES.fontBody, textAlign: 'center', marginTop: 4 },
  ratingRow: { flexDirection: 'row', gap: SIZES.paddingSmall, marginTop: SIZES.paddingSmall },
  ratingButton: {
    flex: 1, height: 80, borderRadius: SIZES.borderRadiusSmall, backgroundColor: COLORS.surface,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: COLORS.surfaceLight,
  },
  ratingActive: { borderColor: COLORS.water, backgroundColor: COLORS.surfaceLight },
  ratingNumber: { color: COLORS.textMuted, fontSize: SIZES.fontLarge, fontWeight: '800' },
  ratingNumberActive: { color: COLORS.water },
  ratingLabel: { fontSize: 20, marginTop: 4 },
  readinessIndicator: { height: 8, borderRadius: 4, backgroundColor: COLORS.surfaceLight, overflow: 'hidden', marginTop: SIZES.padding },
  readinessBar: { height: '100%', borderRadius: 4 },
  symptomGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SIZES.paddingSmall },
  symptomButton: {
    width: '48%', flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.surface, borderRadius: SIZES.borderRadiusSmall,
    padding: SIZES.padding, borderWidth: 2, borderColor: COLORS.surfaceLight,
  },
  symptomActive: { borderColor: COLORS.danger, backgroundColor: COLORS.dangerDark },
  symptomGood: { borderColor: COLORS.good, backgroundColor: COLORS.goodDark },
  symptomIcon: { fontSize: 20 },
  symptomLabel: { color: COLORS.textSecondary, fontSize: SIZES.fontSmall, fontWeight: '600', flex: 1 },
  symptomLabelActive: { color: COLORS.textPrimary },
});
