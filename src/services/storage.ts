import AsyncStorage from '@react-native-async-storage/async-storage';
import { WaterLog, MorningCheckIn, DailyRecord, UserSettings, ShiftContext } from '../types';
import { DEFAULT_SETTINGS } from '../constants';

const KEYS = {
  SETTINGS: 'hydra_settings',
  WATER_LOGS: 'hydra_water_logs_',
  MORNING_CHECKIN: 'hydra_checkin_',
  DAILY_RECORD: 'hydra_daily_',
  SHIFT_CONTEXT: 'hydra_shift_',
  LAST_LOG_TIME: 'hydra_last_log_time',
};

function getDateKey(prefix: string, date: string): string {
  return `${prefix}${date}`;
}

function today(): string {
  const d = new Date();
  return d.toISOString().split('T')[0];
}

// Settings
export async function getSettings(): Promise<UserSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SETTINGS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Failed to read settings:', e);
  }
  return DEFAULT_SETTINGS as UserSettings;
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
}

// Water Logs
export async function getWaterLogs(date?: string): Promise<WaterLog[]> {
  const d = date || today();
  try {
    const raw = await AsyncStorage.getItem(getDateKey(KEYS.WATER_LOGS, d));
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Failed to read water logs:', e);
  }
  return [];
}

export async function addWaterLog(amountMl: number, date?: string): Promise<WaterLog> {
  const d = date || today();
  const logs = await getWaterLogs(d);
  const log: WaterLog = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: Date.now(),
    amountMl,
    date: d,
  };
  logs.push(log);
  await AsyncStorage.setItem(getDateKey(KEYS.WATER_LOGS, d), JSON.stringify(logs));
  await AsyncStorage.setItem(KEYS.LAST_LOG_TIME, Date.now().toString());
  return log;
}

export async function removeWaterLog(logId: string, date?: string): Promise<void> {
  const d = date || today();
  const logs = await getWaterLogs(d);
  const filtered = logs.filter((l) => l.id !== logId);
  await AsyncStorage.setItem(getDateKey(KEYS.WATER_LOGS, d), JSON.stringify(filtered));
}

export async function getTotalIntake(date?: string): Promise<number> {
  const logs = await getWaterLogs(date);
  return logs.reduce((sum, l) => sum + l.amountMl, 0);
}

// Morning Check-in
export async function getMorningCheckIn(date?: string): Promise<MorningCheckIn | null> {
  const d = date || today();
  try {
    const raw = await AsyncStorage.getItem(getDateKey(KEYS.MORNING_CHECKIN, d));
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Failed to read check-in:', e);
  }
  return null;
}

export async function saveMorningCheckIn(checkIn: MorningCheckIn): Promise<void> {
  await AsyncStorage.setItem(
    getDateKey(KEYS.MORNING_CHECKIN, checkIn.date),
    JSON.stringify(checkIn)
  );
}

// Shift Context
export async function getShiftContext(date?: string): Promise<ShiftContext | null> {
  const d = date || today();
  try {
    const raw = await AsyncStorage.getItem(getDateKey(KEYS.SHIFT_CONTEXT, d));
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Failed to read shift context:', e);
  }
  return null;
}

export async function saveShiftContext(context: ShiftContext): Promise<void> {
  await AsyncStorage.setItem(
    getDateKey(KEYS.SHIFT_CONTEXT, context.date),
    JSON.stringify(context)
  );
}

// Daily Record (composite)
export async function getDailyRecord(date?: string): Promise<DailyRecord | null> {
  const d = date || today();
  try {
    const raw = await AsyncStorage.getItem(getDateKey(KEYS.DAILY_RECORD, d));
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Failed to read daily record:', e);
  }
  return null;
}

export async function saveDailyRecord(record: DailyRecord): Promise<void> {
  await AsyncStorage.setItem(
    getDateKey(KEYS.DAILY_RECORD, record.date),
    JSON.stringify(record)
  );
}

// Last log time (for notification logic)
export async function getLastLogTime(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.LAST_LOG_TIME);
    if (raw) return parseInt(raw, 10);
  } catch (e) {
    console.warn('Failed to read last log time:', e);
  }
  return null;
}

// Get records for date range (history)
export async function getRecordsForRange(startDate: string, endDate: string): Promise<DailyRecord[]> {
  const records: DailyRecord[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dateStr = d.toISOString().split('T')[0];
    const record = await getDailyRecord(dateStr);
    if (record) {
      records.push(record);
    } else {
      // Build a partial record from available data
      const logs = await getWaterLogs(dateStr);
      const totalIntake = logs.reduce((sum, l) => sum + l.amountMl, 0);
      const checkIn = await getMorningCheckIn(dateStr);
      const shift = await getShiftContext(dateStr);
      if (logs.length > 0 || checkIn || shift) {
        records.push({
          date: dateStr,
          waterLogs: logs,
          totalIntakeMl: totalIntake,
          targetMl: 0,
          morningCheckIn: checkIn || undefined,
          shiftContext: shift || undefined,
          hydrationScore: 0,
        });
      }
    }
  }
  return records;
}

// Clear all data (for testing/reset)
export async function clearAllData(): Promise<void> {
  await AsyncStorage.clear();
}
