// Data models for HydraTrack

export type ShiftType = 'day' | 'night' | 'off';
export type WorkIntensity = 'light' | 'moderate' | 'heavy';
export type LocationType = 'indoor' | 'outdoor';
export type UrineColour = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface WaterLog {
  id: string;
  timestamp: number; // unix ms
  amountMl: number;
  date: string; // YYYY-MM-DD
}

export interface MorningCheckIn {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: number;
  weightKg: number;
  urineColour: UrineColour;
  sleepQuality: number; // 1-10
  energyLevel: number; // 1-10
}

export interface ShiftContext {
  date: string; // YYYY-MM-DD
  shiftType: ShiftType;
  workIntensity: WorkIntensity;
  location: LocationType;
}

export interface WeatherData {
  temperature: number; // celsius
  humidity: number; // percentage
  timestamp: number;
  description?: string;
}

export interface DailyRecord {
  date: string; // YYYY-MM-DD
  waterLogs: WaterLog[];
  totalIntakeMl: number;
  targetMl: number;
  morningCheckIn?: MorningCheckIn;
  shiftContext?: ShiftContext;
  weather?: WeatherData;
  hydrationScore: number; // 0-100
}

export interface UserSettings {
  weightKg: number;
  defaultShiftType: ShiftType;
  defaultWorkIntensity: WorkIntensity;
  defaultLocation: LocationType;
  rosterPattern: {
    daysOn: number;
    daysOff: number;
  };
  reminderEnabled: boolean;
  reminderIntervalMin: number; // minutes
  hotConditionThreshold: number; // celsius
  onboardingComplete: boolean;
  rosterStartDate: string; // YYYY-MM-DD - when the current roster cycle started
}

export interface HydrationCalculation {
  baseRequirementMl: number;
  heatAdjustmentMl: number;
  activityMultiplier: number;
  totalTargetMl: number;
  currentIntakeMl: number;
  remainingMl: number;
  percentComplete: number;
  score: number; // 0-100
  status: 'good' | 'warning' | 'danger';
}

// Gamification types
export interface GamificationData {
  currentStreak: number; // consecutive days meeting target
  longestStreak: number;
  totalDaysTracked: number;
  totalDaysOnTarget: number;
  shiftsCompleted: number;
  badges: Badge[];
  dailyGoalsMet: number; // total count of days meeting 70%+ target
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  earnedDate?: string; // YYYY-MM-DD when earned, undefined if locked
  category: 'streak' | 'volume' | 'consistency' | 'shift' | 'milestone';
}

// Sweat loss estimation
export interface SweatEstimate {
  sweatRateMlPerHour: number;
  totalEstimatedLossMl: number;
  hoursElapsed: number;
  temperatureC: number;
  humidity: number;
  activityLevel: WorkIntensity;
}

// Shift prompts
export interface ShiftPrompt {
  id: string;
  date: string;
  type: 'pre-shift' | 'post-shift';
  timestamp: number;
  readinessRating?: number; // 1-5, pre-shift
  feelingRating?: number; // 1-5, post-shift
  symptoms?: string[]; // headache, fatigue, cramps, dizziness, nausea
  notes?: string;
}

// Roster
export interface RosterDay {
  date: string;
  dayNumber: number; // 1-based within the cycle
  isWorkDay: boolean;
  shiftType: ShiftType;
}

// BLE Sensor types
export type DeviceState = 'scanning' | 'connected' | 'disconnected' | 'error';

export interface SensorReading {
  impedanceMagnitude: number; // Ohms
  impedancePhase: number;     // Degrees
  skinTemperature: number;    // °C
  heartRate: number;          // BPM
  activityLevel: number;      // 0-100
  batteryLevel: number;       // 0-100 %
  timestamp: number;          // Unix ms
  signalQuality: number;      // 0-100
}

export interface SensorHydrationScore {
  score: number;          // 0-100
  confidence: number;     // 0-100
  timestamp: number;
  source: 'sensor' | 'manual' | 'hybrid';
}

export type RootTabParamList = {
  Home: undefined;
  LogWater: undefined;
  CheckIn: undefined;
  History: undefined;
  Device: undefined;
  Settings: undefined;
};

// Navigation param list with onboarding
export type RootStackParamList = {
  Onboarding: undefined;
  Main: undefined;
};
