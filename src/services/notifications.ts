import { Platform } from 'react-native';
import { getLastLogTime, getSettings } from './storage';

// Only import notifications on native platforms
let Notifications: any = null;
if (Platform.OS !== 'web') {
  Notifications = require('expo-notifications');
}

/**
 * Notification service for hydration reminders
 * 
 * - Nudge if no water logged for 60+ minutes during active hours
 * - Configurable reminder interval
 * - Respects quiet hours (sleep time)
 */

// Configure notification handler (native only)
if (Notifications) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function registerForNotifications(): Promise<boolean> {
  if (!Notifications) return false;
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.warn('Notification permissions not granted');
      return false;
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('hydration', {
        name: 'Hydration Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#38bdf8',
      });
    }

    return true;
  } catch (e) {
    console.warn('Failed to register notifications:', e);
    return false;
  }
}

export async function scheduleHydrationReminder(): Promise<void> {
  if (!Notifications) return;
  const settings = await getSettings();
  if (!settings.reminderEnabled) return;

  // Cancel existing reminders first
  await cancelAllReminders();

  const intervalMinutes = settings.reminderIntervalMin || 60;

  // Schedule repeating reminder
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '💧 Time to hydrate!',
      body: getRandomReminderMessage(),
      data: { type: 'hydration_reminder' },
      ...(Platform.OS === 'android' && { channelId: 'hydration' }),
    },
    trigger: {
      seconds: intervalMinutes * 60,
      repeats: true,
    },
  });
}

export async function checkAndNudge(): Promise<void> {
  if (!Notifications) return;
  const settings = await getSettings();
  if (!settings.reminderEnabled) return;

  const lastLog = await getLastLogTime();
  const now = Date.now();
  const hour = new Date().getHours();

  // Don't nudge during sleep hours (21:00 - 05:00)
  if (hour >= 21 || hour < 5) return;

  // If no log in the last 60 minutes, send a nudge
  const thresholdMs = (settings.reminderIntervalMin || 60) * 60 * 1000;

  if (!lastLog || (now - lastLog) > thresholdMs) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '🔥 Drink up, mate!',
        body: getHotNudgeMessage(),
        data: { type: 'hydration_nudge' },
        ...(Platform.OS === 'android' && { channelId: 'hydration' }),
      },
      trigger: null, // immediate
    });
  }
}

export async function cancelAllReminders(): Promise<void> {
  if (!Notifications) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}

export async function sendTestNotification(): Promise<void> {
  if (!Notifications) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '💧 HydraTrack Test',
      body: 'Notifications are working! Stay hydrated out there.',
      data: { type: 'test' },
      ...(Platform.OS === 'android' && { channelId: 'hydration' }),
    },
    trigger: null,
  });
}

function getRandomReminderMessage(): string {
  const messages = [
    "Your body needs water. Take a sip now.",
    "Hot shift? Keep the fluids up, legend.",
    "Quick drink — your kidneys will thank you.",
    "Dehydration sneaks up fast. Drink now.",
    "250ml. That's all. Do it.",
    "Your ute has a water bottle in it. Use it.",
    "Sweat rate in the Pilbara is no joke. Drink up.",
    "Two sips minimum. Go.",
    "Heat stress starts before you feel it. Hydrate.",
    "Quick break = quick drink. Make it happen.",
  ];
  return messages[Math.floor(Math.random() * messages.length)];
}

function getHotNudgeMessage(): string {
  const messages = [
    "It's been over an hour with no water logged. Sort it out!",
    "No water for 60+ min in this heat? C'mon mate.",
    "Your hydration score is dropping. Quick drink now.",
    "The Pilbara doesn't forgive. Get some water in ya.",
    "Over an hour since your last drink. That's too long out here.",
  ];
  return messages[Math.floor(Math.random() * messages.length)];
}
