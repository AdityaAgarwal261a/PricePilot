import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEYS = {
  API_BASE_URL_OVERRIDE: 'pricepilot.apiBaseUrlOverride',
  THEME_MODE: 'pricepilot.themeMode',
  AUTH_TOKEN: 'pricepilot.authToken',
};

export async function getStoredApiBaseUrl() {
  const value = await AsyncStorage.getItem(STORAGE_KEYS.API_BASE_URL_OVERRIDE);
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function setStoredApiBaseUrl(url) {
  const trimmed = url?.trim();
  if (!trimmed) {
    await AsyncStorage.removeItem(STORAGE_KEYS.API_BASE_URL_OVERRIDE);
    return;
  }
  await AsyncStorage.setItem(STORAGE_KEYS.API_BASE_URL_OVERRIDE, trimmed.replace(/\/+$/, ''));
}

export async function getStoredThemeMode() {
  const value = await AsyncStorage.getItem(STORAGE_KEYS.THEME_MODE);
  if (value === 'light' || value === 'dark' || value === 'system') {
    return value;
  }
  return 'system';
}

export async function setStoredThemeMode(mode) {
  await AsyncStorage.setItem(STORAGE_KEYS.THEME_MODE, mode);
}

export async function getStoredAuthToken() {
  const value = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function setStoredAuthToken(token) {
  const trimmed = token?.trim();
  if (!trimmed) {
    await AsyncStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    return;
  }
  await AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, trimmed);
}
