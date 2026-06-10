import AsyncStorage from '@react-native-async-storage/async-storage';
import { RosterDay, UserSettings, ShiftType } from '../types';
import { getSettings } from './storage';

const ROSTER_START_KEY = 'hydra_roster_start';

/**
 * Roster Service
 * 
 * Manages roster awareness - knows which day of the swing you're on
 * Default: 8 days on, 6 days off (common Pilbara FIFO pattern)
 * 
 * User sets their roster start date (first day of a swing)
 * App calculates current position in the cycle
 */

export async function getRosterStartDate(): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(ROSTER_START_KEY);
    return raw;
  } catch (e) {
    return null;
  }
}

export async function setRosterStartDate(date: string): Promise<void> {
  await AsyncStorage.setItem(ROSTER_START_KEY, date);
}

/**
 * Calculate current roster day info
 */
export async function getCurrentRosterDay(): Promise<RosterDay | null> {
  const settings = await getSettings();
  const startDate = settings.rosterStartDate || await getRosterStartDate();
  
  if (!startDate) return null;
  
  const { daysOn, daysOff } = settings.rosterPattern;
  const cycleLength = daysOn + daysOff;
  
  const start = new Date(startDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  start.setHours(0, 0, 0, 0);
  
  const diffDays = Math.floor((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  const dayInCycle = ((diffDays % cycleLength) + cycleLength) % cycleLength; // Handle negative
  
  const isWorkDay = dayInCycle < daysOn;
  const dayNumber = dayInCycle + 1;
  
  let shiftType: ShiftType;
  if (!isWorkDay) {
    shiftType = 'off';
  } else {
    shiftType = settings.defaultShiftType === 'off' ? 'day' : settings.defaultShiftType;
  }
  
  return {
    date: today.toISOString().split('T')[0],
    dayNumber,
    isWorkDay,
    shiftType,
  };
}

/**
 * Get roster info for a range of days (for calendar/display)
 */
export async function getRosterDays(numDays: number): Promise<RosterDay[]> {
  const settings = await getSettings();
  const startDate = settings.rosterStartDate || await getRosterStartDate();
  
  if (!startDate) return [];
  
  const { daysOn, daysOff } = settings.rosterPattern;
  const cycleLength = daysOn + daysOff;
  
  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);
  
  const days: RosterDay[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  for (let i = 0; i < numDays; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() + i);
    
    const diffDays = Math.floor((date.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    const dayInCycle = ((diffDays % cycleLength) + cycleLength) % cycleLength;
    
    const isWorkDay = dayInCycle < daysOn;
    const dayNumber = dayInCycle + 1;
    
    let shiftType: ShiftType;
    if (!isWorkDay) {
      shiftType = 'off';
    } else {
      shiftType = settings.defaultShiftType === 'off' ? 'day' : settings.defaultShiftType;
    }
    
    days.push({
      date: date.toISOString().split('T')[0],
      dayNumber,
      isWorkDay,
      shiftType,
    });
  }
  
  return days;
}

/**
 * Get message based on current roster day
 */
export function getRosterMessage(rosterDay: RosterDay, settings: { daysOn: number; daysOff: number }): string {
  const { daysOn, daysOff } = settings;
  
  if (!rosterDay.isWorkDay) {
    const dayOff = rosterDay.dayNumber - daysOn;
    const daysLeft = daysOff - dayOff;
    if (daysLeft <= 1) return 'Last day off — rest up for tomorrow!';
    return `Day off (${dayOff}/${daysOff}) — enjoy the R&R`;
  }
  
  const daysLeft = daysOn - rosterDay.dayNumber + 1;
  if (rosterDay.dayNumber === 1) return 'First day of swing — set the tone! 💪';
  if (daysLeft === 1) return 'Last shift! Push through 🏁';
  if (daysLeft === 2) return 'Almost there — 2 shifts to go';
  return `Day ${rosterDay.dayNumber}/${daysOn} of swing — ${daysLeft} to go`;
}

/**
 * Should we adjust hydration targets based on roster?
 */
export function getRosterTargetMultiplier(rosterDay: RosterDay | null): number {
  if (!rosterDay) return 1.0;
  if (!rosterDay.isWorkDay) return 0.75; // Days off require less
  return 1.0; // Work days use full calculation
}
