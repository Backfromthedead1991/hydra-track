/**
 * BLE Service for HydraTrack Sensor Communication
 * Uses react-native-ble-plx for Bluetooth Low Energy connectivity
 * Supports real device connection and simulated sensor mode
 */

import { Platform } from 'react-native';

// BLE imports - only available on native platforms
let BleManager: any = null;
let State: any = { PoweredOn: 'PoweredOn' };
if (Platform.OS !== 'web') {
  const blePlx = require('react-native-ble-plx');
  BleManager = blePlx.BleManager;
  State = blePlx.State;
}

type Device = any;
type Characteristic = any;
import AsyncStorage from '@react-native-async-storage/async-storage';

// Custom GATT Service and Characteristic UUIDs
export const BLE_UUIDS = {
  // Primary HydraTrack Service
  SERVICE: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  
  // Characteristics
  BIOIMPEDANCE_MAGNITUDE: '6e400002-b5a3-f393-e0a9-e50e24dcca9e', // Read/Notify - Ohms (float32)
  BIOIMPEDANCE_PHASE: '6e400003-b5a3-f393-e0a9-e50e24dcca9e',    // Read/Notify - Degrees (float32)
  SKIN_TEMPERATURE: '6e400004-b5a3-f393-e0a9-e50e24dcca9e',      // Read/Notify - °C (float32)
  HEART_RATE: '6e400005-b5a3-f393-e0a9-e50e24dcca9e',            // Read/Notify - BPM (uint16)
  ACCELEROMETER: '6e400006-b5a3-f393-e0a9-e50e24dcca9e',         // Read/Notify - Activity level (uint8 0-100)
  BATTERY_LEVEL: '6e400007-b5a3-f393-e0a9-e50e24dcca9e',         // Read/Notify - Percentage (uint8)
  
  // Configuration (write)
  CONFIG_MEASUREMENT_INTERVAL: '6e400010-b5a3-f393-e0a9-e50e24dcca9e', // Write - seconds (uint16)
  CONFIG_ALERTS: '6e400011-b5a3-f393-e0a9-e50e24dcca9e',               // Write - alert thresholds
} as const;

// Device names to scan for
const TARGET_DEVICE_NAMES = ['HydraTrack', 'AD5940', 'HydraTrack-Armband'];

export type ConnectionState = 'disconnected' | 'scanning' | 'connecting' | 'connected' | 'reconnecting';

export interface SensorReading {
  impedanceMagnitude: number;   // Ohms
  impedancePhase: number;       // Degrees
  skinTemperature: number;      // °C
  heartRate: number;            // BPM
  activityLevel: number;        // 0-100
  batteryLevel: number;         // 0-100 %
  timestamp: number;            // Unix ms
  signalQuality: number;        // 0-100 (RSSI-derived)
}

export interface BLEServiceState {
  connectionState: ConnectionState;
  connectedDevice: Device | null;
  lastReading: SensorReading | null;
  isSimulating: boolean;
  error: string | null;
}

type BLEListener = (state: BLEServiceState) => void;

const STORAGE_KEY_DEVICE = '@hydratrack_ble_device';
const RECONNECT_DELAY_MS = 3000;
const MAX_RECONNECT_ATTEMPTS = 5;
const SCAN_TIMEOUT_MS = 15000;

class BLEService {
  private manager: any = null;
  private state: BLEServiceState = {
    connectionState: 'disconnected',
    connectedDevice: null,
    lastReading: null,
    isSimulating: false,
    error: null,
  };
  
  private listeners: Set<BLEListener> = new Set();
  private simulationInterval: ReturnType<typeof setInterval> | null = null;
  private reconnectAttempts = 0;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private scanTimeout: ReturnType<typeof setTimeout> | null = null;
  private isDestroyed = false;

  constructor() {
    // Manager is created lazily to avoid issues during module import
  }

  private getManager(): any {
    if (!this.manager) {
      if (Platform.OS === 'web' || !BleManager) {
        throw new Error('BLE is not available on web. Use simulation mode.');
      }
      this.manager = new BleManager();
    }
    return this.manager;
  }

  // === State Management ===

  private updateState(partial: Partial<BLEServiceState>) {
    this.state = { ...this.state, ...partial };
    this.notifyListeners();
  }

  private notifyListeners() {
    this.listeners.forEach(listener => listener(this.state));
  }

  subscribe(listener: BLEListener): () => void {
    this.listeners.add(listener);
    // Immediately emit current state
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): BLEServiceState {
    return { ...this.state };
  }

  // === Scanning ===

  async startScan(): Promise<void> {
    if (this.state.isSimulating) return;
    
    const manager = this.getManager();
    
    // Check bluetooth state
    const btState = await manager.state();
    if (btState !== State.PoweredOn) {
      this.updateState({ error: 'Bluetooth is not enabled. Please turn on Bluetooth.' });
      return;
    }

    this.updateState({ connectionState: 'scanning', error: null });

    // Set scan timeout
    this.scanTimeout = setTimeout(() => {
      if (this.state.connectionState === 'scanning') {
        this.stopScan();
        this.updateState({
          connectionState: 'disconnected',
          error: 'No HydraTrack device found. Make sure your armband is powered on.',
        });
      }
    }, SCAN_TIMEOUT_MS);

    manager.startDeviceScan(
      [BLE_UUIDS.SERVICE],
      { allowDuplicates: false },
      (error, device) => {
        if (error) {
          this.updateState({ connectionState: 'disconnected', error: error.message });
          this.stopScan();
          return;
        }

        if (device && device.name && TARGET_DEVICE_NAMES.some(name => device.name?.includes(name))) {
          this.stopScan();
          this.connectToDevice(device);
        }
      }
    );
  }

  stopScan(): void {
    if (this.scanTimeout) {
      clearTimeout(this.scanTimeout);
      this.scanTimeout = null;
    }
    try {
      this.getManager().stopDeviceScan();
    } catch (e) {
      // Ignore if not scanning
    }
  }

  // === Connection ===

  async connectToDevice(device: Device): Promise<void> {
    this.updateState({ connectionState: 'connecting', error: null });

    try {
      const connected = await device.connect({
        autoConnect: true,
        requestMTU: 185,
      });

      const discovered = await connected.discoverAllServicesAndCharacteristics();
      
      // Store device ID for reconnection
      await AsyncStorage.setItem(STORAGE_KEY_DEVICE, discovered.id);
      
      this.reconnectAttempts = 0;
      this.updateState({
        connectionState: 'connected',
        connectedDevice: discovered,
        error: null,
      });

      // Subscribe to notifications
      this.subscribeToCharacteristics(discovered);

      // Monitor disconnection
      this.getManager().onDeviceDisconnected(discovered.id, (error, disc) => {
        if (!this.isDestroyed) {
          this.handleDisconnection();
        }
      });

    } catch (error: any) {
      this.updateState({
        connectionState: 'disconnected',
        error: `Connection failed: ${error.message}`,
      });
    }
  }

  private async subscribeToCharacteristics(device: Device): Promise<void> {
    const characteristics = [
      BLE_UUIDS.BIOIMPEDANCE_MAGNITUDE,
      BLE_UUIDS.BIOIMPEDANCE_PHASE,
      BLE_UUIDS.SKIN_TEMPERATURE,
      BLE_UUIDS.HEART_RATE,
      BLE_UUIDS.ACCELEROMETER,
      BLE_UUIDS.BATTERY_LEVEL,
    ];

    // Partial reading accumulator
    let partialReading: Partial<SensorReading> = {
      timestamp: Date.now(),
      signalQuality: 85,
    };

    for (const charUuid of characteristics) {
      try {
        device.monitorCharacteristicForService(
          BLE_UUIDS.SERVICE,
          charUuid,
          (error, characteristic) => {
            if (error || !characteristic?.value) return;

            const value = this.parseCharacteristicValue(charUuid, characteristic.value);
            
            switch (charUuid) {
              case BLE_UUIDS.BIOIMPEDANCE_MAGNITUDE:
                partialReading.impedanceMagnitude = value;
                break;
              case BLE_UUIDS.BIOIMPEDANCE_PHASE:
                partialReading.impedancePhase = value;
                break;
              case BLE_UUIDS.SKIN_TEMPERATURE:
                partialReading.skinTemperature = value;
                break;
              case BLE_UUIDS.HEART_RATE:
                partialReading.heartRate = value;
                break;
              case BLE_UUIDS.ACCELEROMETER:
                partialReading.activityLevel = value;
                break;
              case BLE_UUIDS.BATTERY_LEVEL:
                partialReading.batteryLevel = value;
                break;
            }

            // If we have all values, emit a complete reading
            if (this.isCompleteReading(partialReading)) {
              const reading: SensorReading = {
                impedanceMagnitude: partialReading.impedanceMagnitude!,
                impedancePhase: partialReading.impedancePhase!,
                skinTemperature: partialReading.skinTemperature!,
                heartRate: partialReading.heartRate!,
                activityLevel: partialReading.activityLevel!,
                batteryLevel: partialReading.batteryLevel!,
                timestamp: Date.now(),
                signalQuality: this.calculateSignalQuality(device),
              };
              this.updateState({ lastReading: reading });
              // Reset for next batch
              partialReading = { timestamp: Date.now(), signalQuality: 85 };
            }
          }
        );
      } catch (e) {
        console.warn(`Failed to subscribe to ${charUuid}:`, e);
      }
    }
  }

  private isCompleteReading(partial: Partial<SensorReading>): boolean {
    return (
      partial.impedanceMagnitude !== undefined &&
      partial.impedancePhase !== undefined &&
      partial.skinTemperature !== undefined &&
      partial.heartRate !== undefined &&
      partial.activityLevel !== undefined &&
      partial.batteryLevel !== undefined
    );
  }

  private parseCharacteristicValue(uuid: string, base64Value: string): number {
    const bytes = this.base64ToBytes(base64Value);
    
    switch (uuid) {
      case BLE_UUIDS.BIOIMPEDANCE_MAGNITUDE:
      case BLE_UUIDS.BIOIMPEDANCE_PHASE:
      case BLE_UUIDS.SKIN_TEMPERATURE:
        // Float32 little-endian
        return this.bytesToFloat32(bytes);
      case BLE_UUIDS.HEART_RATE:
        // Uint16 little-endian
        return bytes[0] | (bytes[1] << 8);
      case BLE_UUIDS.ACCELEROMETER:
      case BLE_UUIDS.BATTERY_LEVEL:
        // Uint8
        return bytes[0];
      default:
        return 0;
    }
  }

  private base64ToBytes(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  private bytesToFloat32(bytes: Uint8Array): number {
    const buffer = new ArrayBuffer(4);
    const view = new DataView(buffer);
    for (let i = 0; i < 4 && i < bytes.length; i++) {
      view.setUint8(i, bytes[i]);
    }
    return view.getFloat32(0, true); // little-endian
  }

  private calculateSignalQuality(device: Device): number {
    // RSSI-based quality estimate (typical BLE range: -30 to -100 dBm)
    const rssi = (device as any).rssi ?? -60;
    const quality = Math.max(0, Math.min(100, ((rssi + 100) / 70) * 100));
    return Math.round(quality);
  }

  // === Reconnection ===

  private handleDisconnection(): void {
    this.updateState({
      connectionState: 'reconnecting',
      connectedDevice: null,
    });

    if (this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
      this.reconnectAttempts++;
      this.reconnectTimeout = setTimeout(() => {
        this.attemptReconnect();
      }, RECONNECT_DELAY_MS * this.reconnectAttempts);
    } else {
      this.updateState({
        connectionState: 'disconnected',
        error: 'Lost connection to device. Please reconnect manually.',
      });
    }
  }

  private async attemptReconnect(): Promise<void> {
    const deviceId = await AsyncStorage.getItem(STORAGE_KEY_DEVICE);
    if (!deviceId) {
      this.updateState({ connectionState: 'disconnected' });
      return;
    }

    try {
      const devices = await this.getManager().devices([deviceId]);
      if (devices.length > 0) {
        await this.connectToDevice(devices[0]);
      } else {
        // Device not found, try scanning
        this.startScan();
      }
    } catch (e) {
      this.handleDisconnection();
    }
  }

  // === Disconnect / Forget ===

  async disconnect(): Promise<void> {
    this.stopSimulation();
    this.stopScan();
    
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    if (this.state.connectedDevice) {
      try {
        await this.state.connectedDevice.cancelConnection();
      } catch (e) {
        // Already disconnected
      }
    }

    this.updateState({
      connectionState: 'disconnected',
      connectedDevice: null,
      lastReading: null,
      error: null,
    });
  }

  async forgetDevice(): Promise<void> {
    await this.disconnect();
    await AsyncStorage.removeItem(STORAGE_KEY_DEVICE);
  }

  // === Simulation Mode ===

  startSimulation(): void {
    if (this.state.isSimulating) return;
    
    this.stopScan();
    this.updateState({
      isSimulating: true,
      connectionState: 'connected',
      error: null,
    });

    // Generate initial reading
    this.generateSimulatedReading();

    // Generate readings every 5 seconds
    this.simulationInterval = setInterval(() => {
      this.generateSimulatedReading();
    }, 5000);
  }

  stopSimulation(): void {
    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
      this.simulationInterval = null;
    }
    if (this.state.isSimulating) {
      this.updateState({
        isSimulating: false,
        connectionState: 'disconnected',
        lastReading: null,
      });
    }
  }

  private generateSimulatedReading(): void {
    const prev = this.state.lastReading;
    
    // Base values with slow drift
    const baseImpedance = 520; // ohms (healthy hydrated baseline)
    const impedanceDrift = Math.sin(Date.now() / 60000) * 30; // Slow sine wave drift
    const noise = (Math.random() - 0.5) * 10; // Random noise

    const impedanceMagnitude = prev
      ? prev.impedanceMagnitude + (Math.random() - 0.5) * 8 // Small random walk
      : baseImpedance + impedanceDrift + noise;

    const reading: SensorReading = {
      impedanceMagnitude: Math.max(350, Math.min(800, impedanceMagnitude)),
      impedancePhase: -5 + (Math.random() - 0.5) * 2, // Typical phase angle
      skinTemperature: 34 + Math.random() * 2.5, // 34-36.5°C
      heartRate: Math.round(72 + Math.sin(Date.now() / 30000) * 8 + (Math.random() - 0.5) * 6),
      activityLevel: Math.round(30 + Math.random() * 40), // 30-70 (moderate activity)
      batteryLevel: Math.max(15, 87 - Math.floor((Date.now() % 3600000) / 360000)), // Slowly drain
      timestamp: Date.now(),
      signalQuality: 85 + Math.round(Math.random() * 10),
    };

    this.updateState({ lastReading: reading });
  }

  // === Configuration Writes ===

  async setMeasurementInterval(seconds: number): Promise<void> {
    if (!this.state.connectedDevice) return;
    
    const buffer = new ArrayBuffer(2);
    const view = new DataView(buffer);
    view.setUint16(0, seconds, true);
    const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
    
    await this.state.connectedDevice.writeCharacteristicWithResponseForService(
      BLE_UUIDS.SERVICE,
      BLE_UUIDS.CONFIG_MEASUREMENT_INTERVAL,
      base64
    );
  }

  // === Cleanup ===

  destroy(): void {
    this.isDestroyed = true;
    this.stopSimulation();
    this.stopScan();
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }
    if (this.manager) {
      this.manager.destroy();
      this.manager = null;
    }
    this.listeners.clear();
  }
}

// Singleton instance
export const bleService = new BLEService();
export default bleService;
