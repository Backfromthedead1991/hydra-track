// Stub for react-native-ble-plx on web platform
export class BleManager {
  constructor() {}
  state() { return Promise.resolve('PoweredOff'); }
  startDeviceScan() {}
  stopDeviceScan() {}
  destroy() {}
  devices() { return Promise.resolve([]); }
  onDeviceDisconnected() {}
}

export class Device {}
export class Characteristic {}
export class Descriptor {}
export class Service {}

export const State = {
  Unknown: 'Unknown',
  Resetting: 'Resetting',
  Unsupported: 'Unsupported',
  Unauthorized: 'Unauthorized',
  PoweredOff: 'PoweredOff',
  PoweredOn: 'PoweredOn',
};

export const LogLevel = { None: 'None' };
export const ConnectionPriority = { High: 'High' };
export const ScanCallbackType = { AllMatches: 'AllMatches' };
export const ScanMode = { LowLatency: 'LowLatency' };

export function fullUUID(uuid) { return uuid; }
