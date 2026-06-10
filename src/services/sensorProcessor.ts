/**
 * Sensor Data Processor for HydraTrack
 * Converts raw bioimpedance readings into actionable hydration scores
 * using multi-sensor fusion algorithm with personal calibration.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { SensorReading } from './ble';

// === Types ===

export interface HydrationScore {
  score: number;              // 0-100 (100 = fully hydrated)
  status: 'good' | 'amber' | 'red';
  confidence: number;         // 0-100 signal confidence
  trend: 'improving' | 'stable' | 'declining';
  timestamp: number;
  components: {
    impedanceScore: number;   // Primary signal contribution
    temperatureAdj: number;   // Temp adjustment factor
    heartRateAdj: number;     // HR trend adjustment
    activityContext: number;  // Activity context weight
  };
}

export interface CalibrationData {
  baselineImpedance: number;    // Personal baseline (ohms) when well-hydrated
  baselinePhase: number;        // Phase angle baseline
  baselineHeartRate: number;    // Resting HR
  calibrationDate: string;      // ISO date
  measurementCount: number;     // How many readings went into calibration
  weightKg: number;             // Weight at calibration
}

export interface ProcessorConfig {
  smoothingWindow: number;      // Number of readings to average
  alertThresholdAmber: number;  // Score below this = amber (default 70)
  alertThresholdRed: number;    // Score below this = red (default 50)
}

// === Constants ===

const STORAGE_KEY_CALIBRATION = '@hydratrack_calibration';
const STORAGE_KEY_READINGS = '@hydratrack_recent_readings';

const DEFAULT_CONFIG: ProcessorConfig = {
  smoothingWindow: 5,
  alertThresholdAmber: 70,
  alertThresholdRed: 50,
};

// Population-average baseline values (used before personal calibration)
const POPULATION_BASELINE = {
  impedance: 500,       // Ohms - average well-hydrated impedance
  phase: -5.5,          // Degrees
  heartRate: 72,        // BPM resting
};

// Impedance-to-hydration mapping parameters
// Based on bioimpedance analysis literature:
// - Well-hydrated: ~450-550 ohms (more water = lower impedance)
// - Mildly dehydrated: 550-650 ohms
// - Moderately dehydrated: 650-750 ohms
// - Severely dehydrated: >750 ohms
const IMPEDANCE_RANGE = {
  fullyHydrated: 400,   // Lower bound (very hydrated)
  dehydrated: 750,      // Upper bound (severely dehydrated)
};

// === Processor Class ===

class SensorProcessor {
  private config: ProcessorConfig;
  private calibration: CalibrationData | null = null;
  private recentReadings: SensorReading[] = [];
  private recentScores: HydrationScore[] = [];
  private isInitialized = false;

  constructor(config: Partial<ProcessorConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;
    
    try {
      // Load calibration
      const calData = await AsyncStorage.getItem(STORAGE_KEY_CALIBRATION);
      if (calData) {
        this.calibration = JSON.parse(calData);
      }
      
      // Load recent readings for continuity
      const readingsData = await AsyncStorage.getItem(STORAGE_KEY_READINGS);
      if (readingsData) {
        this.recentReadings = JSON.parse(readingsData);
        // Keep only last hour of readings
        const oneHourAgo = Date.now() - 3600000;
        this.recentReadings = this.recentReadings.filter(r => r.timestamp > oneHourAgo);
      }
    } catch (e) {
      console.warn('SensorProcessor init failed:', e);
    }
    
    this.isInitialized = true;
  }

  // === Main Processing ===

  processReading(reading: SensorReading): HydrationScore {
    // Add to recent readings
    this.recentReadings.push(reading);
    
    // Keep buffer bounded (last 60 readings = ~5 minutes at 5s interval)
    if (this.recentReadings.length > 60) {
      this.recentReadings = this.recentReadings.slice(-60);
    }

    // Get smoothed values
    const smoothed = this.getSmoothedValues();

    // Calculate component scores
    const impedanceScore = this.calculateImpedanceScore(smoothed.impedanceMagnitude);
    const temperatureAdj = this.calculateTemperatureAdjustment(smoothed.skinTemperature);
    const heartRateAdj = this.calculateHeartRateAdjustment(smoothed.heartRate);
    const activityContext = this.calculateActivityContext(smoothed.activityLevel);

    // Multi-sensor fusion
    // Impedance is primary (70% weight), others provide adjustments
    let rawScore = impedanceScore * 0.70
      + (impedanceScore + temperatureAdj) * 0.10
      + (impedanceScore + heartRateAdj) * 0.10
      + (impedanceScore * activityContext) * 0.10;

    // Clamp to 0-100
    const score = Math.max(0, Math.min(100, Math.round(rawScore)));

    // Determine status
    let status: 'good' | 'amber' | 'red';
    if (score >= this.config.alertThresholdAmber) {
      status = 'good';
    } else if (score >= this.config.alertThresholdRed) {
      status = 'amber';
    } else {
      status = 'red';
    }

    // Calculate trend from recent scores
    const trend = this.calculateTrend();

    // Signal confidence based on data quality
    const confidence = this.calculateConfidence(reading);

    const hydrationScore: HydrationScore = {
      score,
      status,
      confidence,
      trend,
      timestamp: reading.timestamp,
      components: {
        impedanceScore,
        temperatureAdj,
        heartRateAdj,
        activityContext,
      },
    };

    // Track scores for trend
    this.recentScores.push(hydrationScore);
    if (this.recentScores.length > 30) {
      this.recentScores = this.recentScores.slice(-30);
    }

    // Persist readings periodically
    this.persistReadings();

    return hydrationScore;
  }

  // === Component Calculations ===

  private calculateImpedanceScore(impedance: number): number {
    const baseline = this.calibration?.baselineImpedance ?? POPULATION_BASELINE.impedance;
    
    // Calculate relative change from baseline
    // Higher impedance = more dehydrated = lower score
    const relativeChange = (impedance - baseline) / baseline;
    
    // Map to score: 0% change = 100 score, +50% change = 0 score
    // Linear mapping with the personal or population baseline as reference
    const normalizedPosition = (impedance - IMPEDANCE_RANGE.fullyHydrated) 
      / (IMPEDANCE_RANGE.dehydrated - IMPEDANCE_RANGE.fullyHydrated);
    
    const score = (1 - normalizedPosition) * 100;
    return Math.max(0, Math.min(100, score));
  }

  private calculateTemperatureAdjustment(skinTemp: number): number {
    // Vasodilation at higher skin temps means blood is closer to surface
    // This can artificially lower impedance (appear more hydrated)
    // Correct for this by penalizing high skin temps slightly
    
    const normalTemp = 34.5; // Normal skin temp range center
    const deviation = skinTemp - normalTemp;
    
    if (deviation > 1.5) {
      // Hot skin - impedance is artificially low, adjust down
      return -(deviation - 1.5) * 3; // -3 points per degree above threshold
    } else if (deviation < -1.0) {
      // Cold skin - impedance is artificially high, adjust up
      return Math.abs(deviation + 1.0) * 2; // +2 points per degree below threshold
    }
    
    return 0;
  }

  private calculateHeartRateAdjustment(heartRate: number): number {
    const baselineHR = this.calibration?.baselineHeartRate ?? POPULATION_BASELINE.heartRate;
    
    // Elevated HR at same activity level suggests dehydration
    // (cardiac drift due to reduced blood volume)
    const hrElevation = heartRate - baselineHR;
    
    if (hrElevation > 15) {
      // Significantly elevated - likely dehydration signal
      return -Math.min(15, (hrElevation - 15) * 1.5);
    } else if (hrElevation > 8) {
      // Mildly elevated
      return -(hrElevation - 8) * 0.8;
    }
    
    return 0;
  }

  private calculateActivityContext(activityLevel: number): number {
    // Activity context modifies how we interpret other signals
    // High activity = expected higher HR, more fluid loss
    // Returns a multiplier around 1.0
    
    if (activityLevel > 70) {
      // Heavy activity - be more lenient on HR, stricter on hydration
      return 0.92; // Slightly reduce score (expect higher losses)
    } else if (activityLevel > 40) {
      // Moderate activity
      return 0.97;
    }
    // Low activity
    return 1.02; // Slight bonus for resting
  }

  // === Smoothing ===

  private getSmoothedValues(): SensorReading {
    const window = Math.min(this.config.smoothingWindow, this.recentReadings.length);
    const recent = this.recentReadings.slice(-window);
    
    if (recent.length === 0) {
      // Return zeros if no data (shouldn't happen in practice)
      return {
        impedanceMagnitude: POPULATION_BASELINE.impedance,
        impedancePhase: POPULATION_BASELINE.phase,
        skinTemperature: 34.5,
        heartRate: POPULATION_BASELINE.heartRate,
        activityLevel: 30,
        batteryLevel: 100,
        timestamp: Date.now(),
        signalQuality: 0,
      };
    }

    // Exponential moving average (more weight on recent readings)
    const alpha = 0.3; // Smoothing factor
    let smoothed = { ...recent[0] };
    
    for (let i = 1; i < recent.length; i++) {
      smoothed.impedanceMagnitude = alpha * recent[i].impedanceMagnitude + (1 - alpha) * smoothed.impedanceMagnitude;
      smoothed.impedancePhase = alpha * recent[i].impedancePhase + (1 - alpha) * smoothed.impedancePhase;
      smoothed.skinTemperature = alpha * recent[i].skinTemperature + (1 - alpha) * smoothed.skinTemperature;
      smoothed.heartRate = alpha * recent[i].heartRate + (1 - alpha) * smoothed.heartRate;
      smoothed.activityLevel = alpha * recent[i].activityLevel + (1 - alpha) * smoothed.activityLevel;
    }

    return smoothed;
  }

  // === Trend Detection ===

  private calculateTrend(): 'improving' | 'stable' | 'declining' {
    if (this.recentScores.length < 5) return 'stable';
    
    const recent = this.recentScores.slice(-10);
    const firstHalf = recent.slice(0, Math.floor(recent.length / 2));
    const secondHalf = recent.slice(Math.floor(recent.length / 2));
    
    const avgFirst = firstHalf.reduce((sum, s) => sum + s.score, 0) / firstHalf.length;
    const avgSecond = secondHalf.reduce((sum, s) => sum + s.score, 0) / secondHalf.length;
    
    const diff = avgSecond - avgFirst;
    
    if (diff > 3) return 'improving';
    if (diff < -3) return 'declining';
    return 'stable';
  }

  // === Confidence ===

  private calculateConfidence(reading: SensorReading): number {
    let confidence = 100;
    
    // Reduce confidence for poor signal
    if (reading.signalQuality < 50) {
      confidence -= (50 - reading.signalQuality) * 0.5;
    }
    
    // Reduce confidence if no calibration
    if (!this.calibration) {
      confidence -= 15;
    }
    
    // Reduce confidence if few readings (cold start)
    if (this.recentReadings.length < this.config.smoothingWindow) {
      confidence -= 10;
    }
    
    // Reduce confidence for extreme values
    if (reading.impedanceMagnitude < 350 || reading.impedanceMagnitude > 800) {
      confidence -= 20;
    }
    
    return Math.max(0, Math.min(100, Math.round(confidence)));
  }

  // === Calibration ===

  async calibrate(weightKg: number): Promise<CalibrationData> {
    // Take last 10 readings as baseline (user should be well-hydrated)
    const readings = this.recentReadings.slice(-10);
    
    if (readings.length < 3) {
      throw new Error('Need at least 3 readings to calibrate. Wait a moment and try again.');
    }

    const avgImpedance = readings.reduce((s, r) => s + r.impedanceMagnitude, 0) / readings.length;
    const avgPhase = readings.reduce((s, r) => s + r.impedancePhase, 0) / readings.length;
    const avgHR = readings.reduce((s, r) => s + r.heartRate, 0) / readings.length;

    const calibration: CalibrationData = {
      baselineImpedance: avgImpedance,
      baselinePhase: avgPhase,
      baselineHeartRate: avgHR,
      calibrationDate: new Date().toISOString().split('T')[0],
      measurementCount: readings.length,
      weightKg,
    };

    this.calibration = calibration;
    await AsyncStorage.setItem(STORAGE_KEY_CALIBRATION, JSON.stringify(calibration));
    
    return calibration;
  }

  getCalibration(): CalibrationData | null {
    return this.calibration;
  }

  async clearCalibration(): Promise<void> {
    this.calibration = null;
    await AsyncStorage.removeItem(STORAGE_KEY_CALIBRATION);
  }

  // === Persistence ===

  private async persistReadings(): Promise<void> {
    // Only persist every 10th reading to reduce storage writes
    if (this.recentReadings.length % 10 !== 0) return;
    
    try {
      const toStore = this.recentReadings.slice(-30); // Keep last 30
      await AsyncStorage.setItem(STORAGE_KEY_READINGS, JSON.stringify(toStore));
    } catch (e) {
      // Non-critical
    }
  }

  // === Utility ===

  getLatestScore(): HydrationScore | null {
    return this.recentScores.length > 0 ? this.recentScores[this.recentScores.length - 1] : null;
  }

  getRecentScores(count: number = 30): HydrationScore[] {
    return this.recentScores.slice(-count);
  }

  reset(): void {
    this.recentReadings = [];
    this.recentScores = [];
  }
}

// Singleton
export const sensorProcessor = new SensorProcessor();
export default sensorProcessor;
