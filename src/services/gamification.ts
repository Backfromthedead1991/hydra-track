import AsyncStorage from '@react-native-async-storage/async-storage';
import { GamificationData, Badge } from '../types';
import { BADGE_DEFINITIONS } from '../constants';

const GAMIFICATION_KEY = 'hydra_gamification';

export async function getGamificationData(): Promise<GamificationData> {
  try {
    const raw = await AsyncStorage.getItem(GAMIFICATION_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Failed to read gamification data:', e);
  }
  return {
    currentStreak: 0,
    longestStreak: 0,
    totalDaysTracked: 0,
    totalDaysOnTarget: 0,
    shiftsCompleted: 0,
    badges: BADGE_DEFINITIONS.map((b) => ({ ...b, earnedDate: undefined })),
    dailyGoalsMet: 0,
  };
}

export async function saveGamificationData(data: GamificationData): Promise<void> {
  await AsyncStorage.setItem(GAMIFICATION_KEY, JSON.stringify(data));
}

export async function updateStreak(metTarget: boolean): Promise<GamificationData> {
  const data = await getGamificationData();
  
  if (metTarget) {
    data.currentStreak += 1;
    data.dailyGoalsMet += 1;
    if (data.currentStreak > data.longestStreak) {
      data.longestStreak = data.currentStreak;
    }
    data.totalDaysOnTarget += 1;
  } else {
    data.currentStreak = 0;
  }
  
  data.totalDaysTracked += 1;
  
  // Check streak badges
  checkAndAwardBadge(data, 'streak_3', data.currentStreak >= 3);
  checkAndAwardBadge(data, 'streak_7', data.currentStreak >= 7);
  checkAndAwardBadge(data, 'streak_14', data.currentStreak >= 14);
  checkAndAwardBadge(data, 'streak_30', data.currentStreak >= 30);
  
  await saveGamificationData(data);
  return data;
}

export async function recordShiftCompleted(onTarget: boolean): Promise<GamificationData> {
  const data = await getGamificationData();
  
  if (onTarget) {
    data.shiftsCompleted += 1;
    checkAndAwardBadge(data, 'shift_first', data.shiftsCompleted >= 1);
    checkAndAwardBadge(data, 'shift_10', data.shiftsCompleted >= 10);
    checkAndAwardBadge(data, 'shift_50', data.shiftsCompleted >= 50);
  }
  
  await saveGamificationData(data);
  return data;
}

export async function checkVolumeBadges(totalLitres: number): Promise<void> {
  const data = await getGamificationData();
  
  checkAndAwardBadge(data, 'vol_10l', totalLitres >= 10);
  checkAndAwardBadge(data, 'vol_50l', totalLitres >= 50);
  checkAndAwardBadge(data, 'vol_100l', totalLitres >= 100);
  checkAndAwardBadge(data, 'vol_500l', totalLitres >= 500);
  
  await saveGamificationData(data);
}

export async function awardBadge(badgeId: string): Promise<Badge | null> {
  const data = await getGamificationData();
  const badge = data.badges.find((b) => b.id === badgeId);
  if (badge && !badge.earnedDate) {
    badge.earnedDate = new Date().toISOString().split('T')[0];
    await saveGamificationData(data);
    return badge;
  }
  return null;
}

function checkAndAwardBadge(data: GamificationData, badgeId: string, condition: boolean): void {
  if (!condition) return;
  const badge = data.badges.find((b) => b.id === badgeId);
  if (badge && !badge.earnedDate) {
    badge.earnedDate = new Date().toISOString().split('T')[0];
  }
}

export function getStreakMessage(streak: number): string {
  if (streak === 0) return 'Start your streak today!';
  if (streak === 1) return '1 day — keep it going!';
  if (streak < 3) return `${streak} days — building momentum!`;
  if (streak < 7) return `${streak} days 🔥 — nice streak!`;
  if (streak < 14) return `${streak} days ⚡ — crushing it!`;
  if (streak < 30) return `${streak} days 💪 — legendary streak!`;
  return `${streak} days 🏆 — absolute machine!`;
}

export function getEarnedBadges(data: GamificationData): Badge[] {
  return data.badges.filter((b) => b.earnedDate !== undefined);
}

export function getLockedBadges(data: GamificationData): Badge[] {
  return data.badges.filter((b) => b.earnedDate === undefined);
}
