export const COLORS = {
  // Base
  background: '#0a0e1a',
  surface: '#141929',
  surfaceLight: '#1e2540',
  surfaceHighlight: '#2a3355',

  // Text
  textPrimary: '#ffffff',
  textSecondary: '#9ca3af',
  textMuted: '#6b7280',

  // Status - Mining safety colours
  good: '#22c55e',
  goodDark: '#166534',
  warning: '#f59e0b',
  warningDark: '#92400e',
  danger: '#ef4444',
  dangerDark: '#991b1b',

  // Accent
  primary: '#3b82f6',
  primaryDark: '#1d4ed8',
  accent: '#06b6d4',

  // Water
  water: '#38bdf8',
  waterDark: '#0284c7',
  waterLight: '#7dd3fc',

  // Gamification
  gold: '#fbbf24',
  goldDark: '#b45309',
  bronze: '#d97706',
  silver: '#94a3b8',
  streak: '#f97316',

  // Urine scale
  urine: ['#fef9c3', '#fef08a', '#fde047', '#facc15', '#eab308', '#ca8a04', '#a16207', '#854d0e'],
};

export const SIZES = {
  // Big touch targets for gloves/dirty hands
  buttonHeight: 72,
  buttonHeightLarge: 96,
  quickAddButton: 80,
  borderRadius: 16,
  borderRadiusSmall: 12,
  padding: 16,
  paddingLarge: 24,
  paddingSmall: 8,

  // Typography
  fontTitle: 28,
  fontLarge: 22,
  fontMedium: 18,
  fontBody: 16,
  fontSmall: 14,
  fontTiny: 12,
};

export const QUICK_AMOUNTS = [250, 500, 750, 1000];

export const DEFAULT_SETTINGS = {
  weightKg: 85,
  defaultShiftType: 'day' as const,
  defaultWorkIntensity: 'moderate' as const,
  defaultLocation: 'outdoor' as const,
  rosterPattern: {
    daysOn: 8,
    daysOff: 6,
  },
  reminderEnabled: true,
  reminderIntervalMin: 60,
  hotConditionThreshold: 30,
  onboardingComplete: false,
  rosterStartDate: '',
};

export const URINE_DESCRIPTIONS = [
  'Clear/very pale',
  'Pale yellow',
  'Light yellow',
  'Yellow',
  'Dark yellow',
  'Amber',
  'Dark amber',
  'Brown/very dark',
];

// Badge definitions
export const BADGE_DEFINITIONS = [
  // Streak badges
  { id: 'streak_3', name: 'Getting Started', description: '3-day hydration streak', icon: '🔥', category: 'streak' as const },
  { id: 'streak_7', name: 'Week Warrior', description: '7-day hydration streak', icon: '⚡', category: 'streak' as const },
  { id: 'streak_14', name: 'Fortnight Fighter', description: '14-day hydration streak', icon: '💪', category: 'streak' as const },
  { id: 'streak_30', name: 'Monthly Machine', description: '30-day hydration streak', icon: '🏆', category: 'streak' as const },

  // Volume badges
  { id: 'vol_10l', name: 'First Tank', description: 'Log 10L total', icon: '💧', category: 'volume' as const },
  { id: 'vol_50l', name: 'Half Century', description: 'Log 50L total', icon: '🌊', category: 'volume' as const },
  { id: 'vol_100l', name: 'Century Club', description: 'Log 100L total', icon: '🏊', category: 'volume' as const },
  { id: 'vol_500l', name: 'Water Tank', description: 'Log 500L total', icon: '🐋', category: 'volume' as const },

  // Shift badges
  { id: 'shift_first', name: 'First Shift Done', description: 'Complete your first shift hydrated', icon: '⛑️', category: 'shift' as const },
  { id: 'shift_10', name: 'Shift Veteran', description: 'Survive 10 shifts hydrated', icon: '🦺', category: 'shift' as const },
  { id: 'shift_50', name: 'Iron Worker', description: 'Survive 50 shifts hydrated', icon: '⚒️', category: 'shift' as const },
  { id: 'shift_swing', name: 'Full Swing', description: 'Complete a full roster swing on target', icon: '🎯', category: 'shift' as const },

  // Consistency badges
  { id: 'checkin_7', name: 'Check-In Champ', description: '7 morning check-ins in a row', icon: '☀️', category: 'consistency' as const },
  { id: 'early_bird', name: 'Early Bird', description: 'Log water before 6am on shift', icon: '🐦', category: 'consistency' as const },
  { id: 'heat_hero', name: 'Heat Hero', description: 'Hit target on a 45°C+ day', icon: '🔥', category: 'consistency' as const },

  // Milestone badges
  { id: 'onboarding', name: 'Welcome Aboard', description: 'Complete onboarding setup', icon: '👋', category: 'milestone' as const },
  { id: 'first_log', name: 'First Drop', description: 'Log your first drink', icon: '💦', category: 'milestone' as const },
  { id: 'export_data', name: 'Data Nerd', description: 'Export your data', icon: '📊', category: 'milestone' as const },
];

// Symptoms for post-shift check
export const DEHYDRATION_SYMPTOMS = [
  { id: 'headache', label: 'Headache', icon: '🤕' },
  { id: 'fatigue', label: 'Fatigue', icon: '😴' },
  { id: 'cramps', label: 'Cramps', icon: '💢' },
  { id: 'dizziness', label: 'Dizziness', icon: '😵' },
  { id: 'nausea', label: 'Nausea', icon: '🤢' },
  { id: 'dark_urine', label: 'Dark Urine', icon: '🟤' },
  { id: 'dry_mouth', label: 'Dry Mouth', icon: '👄' },
  { id: 'none', label: 'Feeling Good!', icon: '✅' },
];
