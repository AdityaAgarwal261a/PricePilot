import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { getStoredApiBaseUrl } from '../services/storage';

/**
 * Normalizes a base URL by removing trailing slashes and any accidental /api suffix.
 */
export function normalizeBaseUrl(rawUrl) {
  return rawUrl.trim().replace(/\/+$/, '').replace(/\/api$/, '');
}

/**
 * Extracts the PC's LAN IP from Expo Go's Metro hostUri (e.g. "192.168.43.120:8081" -> "192.168.43.120").
 * Returns null if running over an Expo tunnel or localhost.
 */
function getExpoLanHostIp() {
  const hostUri =
    Constants.expoConfig?.hostUri ?? Constants.manifest2?.extra?.expoGo?.debuggerHost ?? null;
  if (!hostUri || typeof hostUri !== 'string') {
    return null;
  }
  const host = hostUri.split(':')[0]?.trim();
  if (
    !host ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.exp.direct') ||
    host.endsWith('.ngrok.io')
  ) {
    return null;
  }
  return host;
}

/**
 * Default backend URL when no override or EXPO_PUBLIC_API_URL is provided:
 * 1. EXPO_PUBLIC_API_URL from mobile/.env
 * 2. Auto-detected PC LAN IP from Expo Go Metro connection (works over Wi-Fi / Phone Hotspot)
 * 3. Android Emulator alias (10.0.2.2) when running on an emulator
 * 4. 127.0.0.1 fallback for Web / USB adb reverse
 */
export function getDefaultApiBaseUrl() {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    return normalizeBaseUrl(envUrl);
  }

  const lanIp = getExpoLanHostIp();
  if (lanIp) {
    return `http://${lanIp}:4000`;
  }

  if (Platform.OS === 'android' && !Device.isDevice) {
    return 'http://10.0.2.2:4000';
  }

  return 'http://127.0.0.1:4000';
}

/**
 * Resolves the active backend base URL:
 * 1. User-configured AsyncStorage override (for quick switching on device)
 * 2. EXPO_PUBLIC_API_URL / Expo LAN IP / Platform default
 */
export async function resolveApiBaseUrl() {
  const override = await getStoredApiBaseUrl();
  if (override) {
    return normalizeBaseUrl(override);
  }
  return getDefaultApiBaseUrl();
}
