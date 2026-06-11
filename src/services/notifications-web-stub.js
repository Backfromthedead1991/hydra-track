// Stub for expo-notifications on web platform
export default {};

export function setNotificationHandler() {}
export function getPermissionsAsync() { return Promise.resolve({ status: 'granted' }); }
export function requestPermissionsAsync() { return Promise.resolve({ status: 'granted' }); }
export function setNotificationChannelAsync() { return Promise.resolve(); }
export function scheduleNotificationAsync() { return Promise.resolve(); }
export function cancelAllScheduledNotificationsAsync() { return Promise.resolve(); }
export function getDevicePushTokenAsync() { return Promise.resolve({ data: '' }); }
export function getExpoPushTokenAsync() { return Promise.resolve({ data: '' }); }
export function getPresentedNotificationsAsync() { return Promise.resolve([]); }
export function presentNotificationAsync() { return Promise.resolve(); }

export const AndroidImportance = { HIGH: 4 };
