import { SweatEstimate, WorkIntensity, WeatherData } from '../types';

/**
 * Sweat Loss Estimator
 * 
 * Based on the Shapiro Prediction Equation and USARIEM research:
 * Original: ṁsw (g·m⁻²·h⁻¹) = 27.9 · Ereq · (Emax)⁻⁰·⁴⁵⁵
 * 
 * Simplified for app use with practical inputs:
 * - Temperature (°C)
 * - Relative Humidity (%)
 * - Activity level (maps to metabolic rate)
 * 
 * Reference sweat rates for Pilbara conditions:
 * - Light work, 35°C: ~400-600 ml/hr
 * - Moderate work, 40°C: ~800-1200 ml/hr
 * - Heavy work, 45°C: ~1200-2000 ml/hr
 * 
 * Sources:
 * - Shapiro et al. (1982) "Prediction of sweat loss..."
 * - USARIEM Technical Report T08-03 (2008)
 * - ISO 7933:2004 Ergonomics of the thermal environment
 * - Brake & Bates (2002) "Fluid losses of industrial workers in hot conditions"
 */

// Metabolic rates in W/m² for activity levels (mining-specific)
const METABOLIC_RATES: Record<WorkIntensity, number> = {
  light: 100,    // Control room / light walking
  moderate: 200, // General site work, walking, climbing
  heavy: 350,    // Manual labour, shutdown, heavy lifting
};

// Body surface area constant (average male mining worker ~1.9 m²)
const AVG_BSA = 1.9;

/**
 * Estimate sweat rate based on environmental and activity conditions
 * Uses a simplified thermophysiological model suitable for field estimation
 */
export function estimateSweatRate(
  temperatureC: number,
  humidityPercent: number,
  activityLevel: WorkIntensity
): number {
  const metabolicRate = METABOLIC_RATES[activityLevel];
  
  // Required evaporative cooling (W/m²)
  // Ereq = M - W - C - R - Cres - Eres
  // Simplified: at high temps, nearly all heat loss must come from evaporation
  const radiativeHeatGain = Math.max(0, (temperatureC - 35) * 4); // W/m² gained from environment above skin temp
  const ereq = metabolicRate * 0.8 + radiativeHeatGain; // 80% of metabolic rate needs evaporative cooling
  
  // Maximum evaporative capacity (affected by humidity)
  // Higher humidity = lower evaporative capacity = higher sweat rate needed
  const vapourPressure = (humidityPercent / 100) * 6.105 * Math.exp((17.27 * temperatureC) / (237.7 + temperatureC));
  const maxVapourPressure = 6.105 * Math.exp((17.27 * temperatureC) / (237.7 + temperatureC));
  const evapEfficiency = Math.max(0.3, 1 - (vapourPressure / maxVapourPressure) * 0.8);
  
  // Sweat rate (ml/hr) - accounts for evaporative efficiency
  // When humidity is high, body sweats more but less evaporates
  const baseSweatRate = (ereq / (2430 * evapEfficiency)) * 3600 * AVG_BSA; // Convert W to ml/hr via latent heat of vaporization
  
  // Apply Shapiro-style correction and practical bounds
  const correctedRate = baseSweatRate * (1 + (humidityPercent - 40) * 0.005);
  
  // Clamp to physiological limits: 200 ml/hr min (resting), 2500 ml/hr max
  return Math.max(200, Math.min(2500, Math.round(correctedRate)));
}

/**
 * Calculate total estimated sweat loss for a period
 */
export function calculateSweatLoss(
  temperatureC: number,
  humidityPercent: number,
  activityLevel: WorkIntensity,
  hoursElapsed: number
): SweatEstimate {
  const sweatRateMlPerHour = estimateSweatRate(temperatureC, humidityPercent, activityLevel);
  const totalEstimatedLossMl = Math.round(sweatRateMlPerHour * hoursElapsed);
  
  return {
    sweatRateMlPerHour,
    totalEstimatedLossMl,
    hoursElapsed,
    temperatureC,
    humidity: humidityPercent,
    activityLevel,
  };
}

/**
 * Get hydration balance (intake - estimated losses)
 */
export function getHydrationBalance(
  intakeMl: number,
  sweatEstimate: SweatEstimate
): { balanceMl: number; status: 'surplus' | 'deficit' | 'balanced'; message: string } {
  const balanceMl = intakeMl - sweatEstimate.totalEstimatedLossMl;
  
  let status: 'surplus' | 'deficit' | 'balanced';
  let message: string;
  
  if (balanceMl > 500) {
    status = 'surplus';
    message = `+${Math.round(balanceMl / 100) / 10}L ahead — solid effort`;
  } else if (balanceMl >= -250) {
    status = 'balanced';
    message = 'Intake matches losses — keep it up';
  } else {
    status = 'deficit';
    message = `${Math.round(Math.abs(balanceMl) / 100) / 10}L behind losses — drink more!`;
  }
  
  return { balanceMl, status, message };
}

/**
 * Get a descriptive sweat rate category for display
 */
export function getSweatRateCategory(rateMlPerHour: number): {
  label: string;
  color: string;
  description: string;
} {
  if (rateMlPerHour < 500) {
    return { label: 'Low', color: '#22c55e', description: 'Mild sweating — stay ahead' };
  }
  if (rateMlPerHour < 900) {
    return { label: 'Moderate', color: '#f59e0b', description: 'Steady fluid replacement needed' };
  }
  if (rateMlPerHour < 1500) {
    return { label: 'High', color: '#f97316', description: 'Heavy sweating — aggressive hydration required' };
  }
  return { label: 'Extreme', color: '#ef4444', description: 'Maximum sweat rate — drink constantly' };
}
