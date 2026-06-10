# HydraTrack 💧🏜️

**Hydration tracking app built for mining workers in the Pilbara, WA.**

Designed for the harsh realities of FIFO life: extreme heat, long shifts, gloves, dirty hands, and dark dongas. Two taps to log a drink. Green/amber/red safety colour language you already know.

## Features

- **Smart hydration targets** — Algorithm accounts for body weight, ambient temperature, and work intensity
- **Quick logging** — 2 taps max to log a drink (250ml, 500ml, 750ml, 1L + custom)
- **Morning check-in** — Weight, urine colour (visual 1-8 scale), sleep quality, energy
- **Weather-aware** — Auto-fetches local temp/humidity via GPS for accurate targets
- **Heat adjustment** — +500ml per 5°C above 25°C
- **Activity multiplier** — Light (1.0x), Moderate (1.3x), Heavy (1.6x)
- **Push notifications** — Nudge if no water logged for 60+ minutes during hot shifts
- **History & charts** — Daily/weekly view with bar charts and trend analysis
- **Roster patterns** — 8/6 or whatever your swing is
- **Dark mode** — Default. Built for dark dongas at 4am
- **Big touch targets** — Designed for gloves and dirty hands

## Tech Stack

- React Native (Expo SDK 51)
- TypeScript
- React Navigation (bottom tabs)
- AsyncStorage (offline-first)
- Expo Location + Open-Meteo API (free, no key required)
- Expo Notifications
- react-native-svg (charts)

## Setup

```bash
# Install dependencies
npm install

# Start development server
npx expo start

# Run on Android
npx expo start --android

# Run on iOS
npx expo start --ios
```

## Project Structure

```
hydra-track/
├── App.tsx                    # Entry point
├── app.json                   # Expo config
├── package.json
├── tsconfig.json
├── babel.config.js
├── assets/                    # Icons & splash (add your own)
└── src/
    ├── constants/
    │   └── index.ts           # Colours, sizes, defaults
    ├── types/
    │   └── index.ts           # TypeScript interfaces
    ├── services/
    │   ├── storage.ts         # AsyncStorage wrapper
    │   ├── hydration.ts       # Calculation algorithm
    │   ├── weather.ts         # Location + Open-Meteo
    │   └── notifications.ts   # Expo push notifications
    ├── navigation/
    │   └── TabNavigator.tsx   # Bottom tab navigation
    └── screens/
        ├── HomeScreen.tsx     # Dashboard with score, weather, quick-add
        ├── LogWaterScreen.tsx # Quick amounts + custom + today's log
        ├── CheckInScreen.tsx  # Morning check-in form
        ├── HistoryScreen.tsx  # Charts and daily breakdown
        └── SettingsScreen.tsx # All preferences
```

## Hydration Algorithm

```
Base requirement = weight_kg × 35 ml/day
Heat adjustment  = floor((temp - 25) / 5) × 500 ml  (if temp > 25°C)
Activity factor  = light(1.0) | moderate(1.3) | heavy(1.6)

Daily target = (Base + Heat) × Activity
```

Example: 85kg worker, 42°C, heavy work:
- Base: 85 × 35 = 2,975ml
- Heat: floor((42-25)/5) × 500 = 1,500ml
- Activity: (2975 + 1500) × 1.6 = **7,160ml (~7.2L)**

## Design Principles

1. **Dark mode default** — Dongas are dark, screens are bright, eyes need rest
2. **Big touch targets** — 72-96px buttons for gloved/dirty hands
3. **Minimal typing** — Taps and sliders everywhere
4. **2 taps max** — To log a drink from any screen
5. **Safety colours** — Green (good), Amber (warning), Red (danger)
6. **Offline-first** — Works without signal (common on remote sites)
7. **Context-aware** — Adjusts targets based on actual conditions

## Notes

- Weather uses Open-Meteo (free, no API key). Falls back to Cloudbreak mine coordinates if GPS unavailable.
- Notification reminders respect quiet hours (21:00–05:00).
- All data stored locally on device via AsyncStorage.
- Designed for portrait, one-handed use.

## License

MIT — Built for the crew. Stay hydrated out there. 🤙
