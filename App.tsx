import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import TabNavigator from './src/navigation/TabNavigator';
import OnboardingScreen from './src/screens/OnboardingScreen';
import { registerForNotifications, scheduleHydrationReminder } from './src/services/notifications';
import { getSettings } from './src/services/storage';
import { COLORS } from './src/constants';

const DarkTheme = {
  dark: true,
  colors: {
    primary: COLORS.primary,
    background: COLORS.background,
    card: COLORS.surface,
    text: COLORS.textPrimary,
    border: COLORS.surfaceLight,
    notification: COLORS.water,
  },
};

export default function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const settings = await getSettings();
        // If no weight set (default 0 or undefined), show onboarding
        if (!settings.weight || settings.weight === 0) {
          setShowOnboarding(true);
        } else if (settings.reminderEnabled) {
          const granted = await registerForNotifications();
          if (granted) {
            await scheduleHydrationReminder();
          }
        }
      } catch (e) {
        // First launch — show onboarding
        setShowOnboarding(true);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const handleOnboardingComplete = async () => {
    setShowOnboarding(false);
    try {
      const settings = await getSettings();
      if (settings.reminderEnabled) {
        const granted = await registerForNotifications();
        if (granted) {
          await scheduleHydrationReminder();
        }
      }
    } catch (e) {
      console.warn('Failed to setup notifications:', e);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (showOnboarding) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <OnboardingScreen onComplete={handleOnboardingComplete} />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={DarkTheme}>
        <StatusBar style="light" />
        <TabNavigator />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
