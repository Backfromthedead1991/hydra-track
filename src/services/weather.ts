import * as Location from 'expo-location';
import { WeatherData } from '../types';

/**
 * Weather service using Open-Meteo API (free, no API key required)
 * Fetches current temperature and humidity based on device location
 */

const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';

// Default coordinates for Cloudbreak mine, Pilbara, WA
const DEFAULT_LAT = -22.29;
const DEFAULT_LON = 119.37;

interface OpenMeteoResponse {
  current_weather: {
    temperature: number;
    weathercode: number;
    windspeed: number;
    time: string;
  };
  hourly: {
    time: string[];
    relative_humidity_2m: number[];
    temperature_2m: number[];
  };
}

export async function getLocation(): Promise<{ latitude: number; longitude: number } | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      console.warn('Location permission denied, using default (Cloudbreak)');
      return null;
    }

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Low,
    });

    return {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    };
  } catch (e) {
    console.warn('Failed to get location:', e);
    return null;
  }
}

export async function fetchWeather(
  latitude?: number,
  longitude?: number
): Promise<WeatherData | null> {
  const lat = latitude ?? DEFAULT_LAT;
  const lon = longitude ?? DEFAULT_LON;

  try {
    const url = `${OPEN_METEO_URL}?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=relative_humidity_2m,temperature_2m&timezone=auto&forecast_days=1`;

    const response = await fetch(url);
    if (!response.ok) {
      console.warn('Weather API error:', response.status);
      return null;
    }

    const data: OpenMeteoResponse = await response.json();

    // Get current hour index for humidity
    const now = new Date();
    const currentHour = now.getHours();
    const humidity = data.hourly?.relative_humidity_2m?.[currentHour] ?? 0;

    const weatherCode = data.current_weather.weathercode;
    const description = getWeatherDescription(weatherCode);

    return {
      temperature: Math.round(data.current_weather.temperature * 10) / 10,
      humidity: Math.round(humidity),
      timestamp: Date.now(),
      description,
    };
  } catch (e) {
    console.warn('Failed to fetch weather:', e);
    return null;
  }
}

export async function getCurrentWeather(): Promise<WeatherData | null> {
  const location = await getLocation();
  if (location) {
    return fetchWeather(location.latitude, location.longitude);
  }
  // Fall back to Cloudbreak coordinates
  return fetchWeather();
}

function getWeatherDescription(code: number): string {
  const descriptions: Record<number, string> = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Foggy',
    48: 'Rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    71: 'Slight snow',
    73: 'Moderate snow',
    75: 'Heavy snow',
    77: 'Snow grains',
    80: 'Slight showers',
    81: 'Moderate showers',
    82: 'Violent showers',
    85: 'Slight snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with hail',
    99: 'Thunderstorm with heavy hail',
  };

  return descriptions[code] || 'Unknown';
}

/**
 * Check if conditions are considered "hot" for mining work
 */
export function isHotCondition(temperature: number, threshold: number = 30): boolean {
  return temperature >= threshold;
}

/**
 * Get heat risk level for display
 */
export function getHeatRiskLevel(temperature: number): {
  level: 'low' | 'moderate' | 'high' | 'extreme';
  color: string;
  message: string;
} {
  if (temperature >= 45) {
    return { level: 'extreme', color: '#ef4444', message: 'Extreme heat — max hydration critical' };
  }
  if (temperature >= 40) {
    return { level: 'high', color: '#f59e0b', message: 'High heat — increase intake significantly' };
  }
  if (temperature >= 35) {
    return { level: 'moderate', color: '#eab308', message: 'Warm conditions — stay on top of fluids' };
  }
  return { level: 'low', color: '#22c55e', message: 'Comfortable conditions' };
}
