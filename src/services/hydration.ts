import { HydrationCalculation, WeatherData, WorkIntensity, UserSettings } from '../types';

/**
 * Hydration Calculation Algorithm
 * 
 * Base: 35ml/kg/day
 * Heat adjustment: +500ml per 5°C above 25°C
 * Activity multiplier:
 *   - light: 1.0
 *   - moderate: 1.3
 *   - heavy: 1.6
 * 
 * Designed for mining workers in the Pilbara, WA
 */

const BASE_ML_PER_KG = 35;
const HEAT_THRESHOLD_C = 25;
const HEAT_INCREMENT_C = 5;
const HEAT_BONUS_ML = 500;

const ACTIVITY_MULTIPLIERS: Record<WorkIntensity, number> = {
  light: 1.0,
  moderate: 1.3,
  heavy: 1.6,
};

export function calculateHydrationTarget(
  weightKg: number,
  workIntensity: WorkIntensity,
  temperature?: number
): { baseRequirementMl: number; heatAdjustmentMl: number; activityMultiplier: number; totalTargetMl: number } {
  // Base requirement
  const baseRequirementMl = Math.round(weightKg * BASE_ML_PER_KG);

  // Heat adjustment
  let heatAdjustmentMl = 0;
  if (temperature !== undefined && temperature > HEAT_THRESHOLD_C) {
    const degreesAbove = temperature - HEAT_THRESHOLD_C;
    const increments = Math.floor(degreesAbove / HEAT_INCREMENT_C);
    heatAdjustmentMl = increments * HEAT_BONUS_ML;
  }

  // Activity multiplier
  const activityMultiplier = ACTIVITY_MULTIPLIERS[workIntensity];

  // Total target = (base + heat) * activity
  const totalTargetMl = Math.round((baseRequirementMl + heatAdjustmentMl) * activityMultiplier);

  return {
    baseRequirementMl,
    heatAdjustmentMl,
    activityMultiplier,
    totalTargetMl,
  };
}

export function calculateHydrationStatus(
  currentIntakeMl: number,
  targetMl: number,
  weightKg: number,
  workIntensity: WorkIntensity,
  temperature?: number
): HydrationCalculation {
  const { baseRequirementMl, heatAdjustmentMl, activityMultiplier, totalTargetMl } =
    calculateHydrationTarget(weightKg, workIntensity, temperature);

  const target = targetMl > 0 ? targetMl : totalTargetMl;
  const remainingMl = Math.max(0, target - currentIntakeMl);
  const percentComplete = Math.min(100, Math.round((currentIntakeMl / target) * 100));

  // Score: 0-100 based on percentage of target met
  // Bonus points for being near target without massive over-hydration
  let score: number;
  if (percentComplete >= 90 && percentComplete <= 120) {
    score = 100;
  } else if (percentComplete >= 75) {
    score = 70 + Math.round((percentComplete - 75) * 2);
  } else if (percentComplete >= 50) {
    score = 40 + Math.round((percentComplete - 50) * 1.2);
  } else {
    score = Math.round(percentComplete * 0.8);
  }
  score = Math.min(100, Math.max(0, score));

  // Status based on percentage
  let status: 'good' | 'warning' | 'danger';
  if (percentComplete >= 70) {
    status = 'good';
  } else if (percentComplete >= 40) {
    status = 'warning';
  } else {
    status = 'danger';
  }

  return {
    baseRequirementMl,
    heatAdjustmentMl,
    activityMultiplier,
    totalTargetMl: target,
    currentIntakeMl,
    remainingMl,
    percentComplete,
    score,
    status,
  };
}

/**
 * Get a human-readable hydration message based on status
 */
export function getHydrationMessage(calculation: HydrationCalculation): string {
  const { status, percentComplete, remainingMl } = calculation;

  if (status === 'good') {
    if (percentComplete >= 100) {
      return "You've hit your target! Stay topped up.";
    }
    return `On track — ${Math.round(remainingMl / 1000 * 10) / 10}L to go.`;
  }

  if (status === 'warning') {
    return `Behind target. Drink ${Math.round(remainingMl / 1000 * 10) / 10}L more.`;
  }

  return `⚠️ Significantly behind. ${Math.round(remainingMl / 1000 * 10) / 10}L needed. Drink now!`;
}

/**
 * Calculate hourly intake rate needed to hit target by end of shift
 */
export function calculateHourlyRate(
  remainingMl: number,
  hoursRemaining: number
): number {
  if (hoursRemaining <= 0) return 0;
  return Math.round(remainingMl / hoursRemaining);
}
