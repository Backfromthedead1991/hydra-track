import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS, SIZES, QUICK_AMOUNTS } from '../constants';
import { WaterLog } from '../types';
import { addWaterLog, getWaterLogs, removeWaterLog } from '../services/storage';

export default function LogWaterScreen() {
  const [customAmount, setCustomAmount] = useState('');
  const [todayLogs, setTodayLogs] = useState<WaterLog[]>([]);
  const [totalToday, setTotalToday] = useState(0);

  const loadLogs = useCallback(async () => {
    const logs = await getWaterLogs();
    setTodayLogs(logs.reverse()); // Most recent first
    const total = logs.reduce((sum, l) => sum + l.amountMl, 0);
    setTotalToday(total);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadLogs();
    }, [loadLogs])
  );

  const handleQuickAdd = async (ml: number) => {
    await addWaterLog(ml);
    await loadLogs();
  };

  const handleCustomAdd = async () => {
    const ml = parseInt(customAmount, 10);
    if (isNaN(ml) || ml <= 0 || ml > 5000) {
      Alert.alert('Invalid amount', 'Enter a value between 1 and 5000 ml.');
      return;
    }
    await addWaterLog(ml);
    setCustomAmount('');
    await loadLogs();
  };

  const handleRemoveLog = async (log: WaterLog) => {
    Alert.alert(
      'Remove entry?',
      `Remove ${log.amountMl}ml logged at ${new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            await removeWaterLog(log.id);
            await loadLogs();
          },
        },
      ]
    );
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Today's Total */}
      <View style={styles.totalCard}>
        <Ionicons name="water" size={32} color={COLORS.water} />
        <Text style={styles.totalAmount}>
          {Math.round(totalToday / 100) / 10}L
        </Text>
        <Text style={styles.totalLabel}>logged today</Text>
      </View>

      {/* Quick Amount Buttons — big targets for gloves */}
      <Text style={styles.sectionTitle}>Quick Add</Text>
      <View style={styles.quickGrid}>
        {QUICK_AMOUNTS.map((ml) => (
          <TouchableOpacity
            key={ml}
            style={styles.quickButton}
            onPress={() => handleQuickAdd(ml)}
            activeOpacity={0.7}
          >
            <Ionicons name="add-circle" size={28} color={COLORS.water} />
            <Text style={styles.quickButtonText}>
              {ml >= 1000 ? `${ml / 1000}L` : `${ml}ml`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Custom Amount */}
      <Text style={styles.sectionTitle}>Custom Amount</Text>
      <View style={styles.customRow}>
        <TextInput
          style={styles.customInput}
          value={customAmount}
          onChangeText={setCustomAmount}
          placeholder="ml"
          placeholderTextColor={COLORS.textMuted}
          keyboardType="number-pad"
          maxLength={4}
        />
        <TouchableOpacity
          style={[styles.customButton, !customAmount && styles.customButtonDisabled]}
          onPress={handleCustomAdd}
          disabled={!customAmount}
          activeOpacity={0.7}
        >
          <Ionicons name="add" size={24} color={COLORS.textPrimary} />
          <Text style={styles.customButtonText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Today's Log */}
      <Text style={styles.sectionTitle}>Today's Log</Text>
      {todayLogs.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="water-outline" size={48} color={COLORS.textMuted} />
          <Text style={styles.emptyText}>No drinks logged yet today</Text>
          <Text style={styles.emptySubtext}>Tap a button above to start</Text>
        </View>
      ) : (
        todayLogs.map((log) => (
          <TouchableOpacity
            key={log.id}
            style={styles.logItem}
            onLongPress={() => handleRemoveLog(log)}
            activeOpacity={0.8}
          >
            <View style={styles.logLeft}>
              <Ionicons name="water" size={20} color={COLORS.water} />
              <Text style={styles.logAmount}>{log.amountMl}ml</Text>
            </View>
            <Text style={styles.logTime}>{formatTime(log.timestamp)}</Text>
          </TouchableOpacity>
        ))
      )}

      {todayLogs.length > 0 && (
        <Text style={styles.hint}>Long press an entry to remove it</Text>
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
  totalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadius,
    padding: SIZES.paddingLarge,
    alignItems: 'center',
    marginBottom: SIZES.paddingLarge,
  },
  totalAmount: {
    color: COLORS.water,
    fontSize: 48,
    fontWeight: '800',
    marginTop: 8,
  },
  totalLabel: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontBody,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontLarge,
    fontWeight: '700',
    marginBottom: SIZES.padding,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SIZES.padding,
    marginBottom: SIZES.paddingLarge,
  },
  quickButton: {
    flex: 1,
    minWidth: '40%',
    height: SIZES.buttonHeightLarge,
    borderRadius: SIZES.borderRadius,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.surfaceLight,
  },
  quickButtonText: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontMedium,
    fontWeight: '700',
    marginTop: 4,
  },
  customRow: {
    flexDirection: 'row',
    gap: SIZES.padding,
    marginBottom: SIZES.paddingLarge,
  },
  customInput: {
    flex: 1,
    height: SIZES.buttonHeight,
    borderRadius: SIZES.borderRadius,
    backgroundColor: COLORS.surface,
    color: COLORS.textPrimary,
    fontSize: SIZES.fontLarge,
    fontWeight: '700',
    textAlign: 'center',
    borderWidth: 1,
    borderColor: COLORS.surfaceLight,
  },
  customButton: {
    height: SIZES.buttonHeight,
    paddingHorizontal: SIZES.paddingLarge,
    borderRadius: SIZES.borderRadius,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  customButtonDisabled: {
    backgroundColor: COLORS.surfaceLight,
    opacity: 0.5,
  },
  customButtonText: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontMedium,
    fontWeight: '700',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.fontMedium,
    marginTop: SIZES.padding,
  },
  emptySubtext: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontSmall,
    marginTop: 4,
  },
  logItem: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadiusSmall,
    padding: SIZES.padding,
    marginBottom: SIZES.paddingSmall,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logAmount: {
    color: COLORS.textPrimary,
    fontSize: SIZES.fontBody,
    fontWeight: '600',
  },
  logTime: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontSmall,
  },
  hint: {
    color: COLORS.textMuted,
    fontSize: SIZES.fontTiny,
    textAlign: 'center',
    marginTop: SIZES.padding,
  },
});
