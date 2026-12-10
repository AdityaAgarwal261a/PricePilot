import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { notificationsApi } from './api';

const NOTIFIED_IDS_KEY = 'pricepilot.notifiedNotificationIds';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureLocalNotificationPermission() {
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('price-drops', {
      name: 'Price Drop Alerts',
      // AndroidImportance.HIGH = 6
      importance: 6,
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  let status = existing.status;
  if (status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }
  return status === 'granted';
}

async function getAlreadyNotifiedIds() {
  try {
    const raw = await AsyncStorage.getItem(NOTIFIED_IDS_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw));
  } catch {
    return new Set();
  }
}

async function saveNotifiedIds(idSet) {
  const trimmed = Array.from(idSet).slice(-200);
  await AsyncStorage.setItem(NOTIFIED_IDS_KEY, JSON.stringify(trimmed));
}

/**
 * Fetches unseen backend notifications and triggers one local Android notification
 * per newly seen notification ID.
 */
export async function syncAndTriggerLocalNotifications() {
  if (Platform.OS === 'web') return 0;

  const granted = await ensureLocalNotificationPermission();
  if (!granted) return 0;

  const res = await notificationsApi.list(true);
  const unread = res?.data ?? [];
  if (unread.length === 0) return 0;

  const seenIds = await getAlreadyNotifiedIds();
  let triggered = 0;

  for (const item of unread) {
    if (seenIds.has(item.id)) continue;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: item.title || 'Price Drop Alert',
        body: item.message,
        data: { productId: item.productId, notificationId: item.id },
      },
      trigger: null,
    });

    seenIds.add(item.id);
    triggered += 1;
  }

  if (triggered > 0) {
    await saveNotifiedIds(seenIds);
  }

  return triggered;
}

export async function sendTestLocalNotification() {
  if (Platform.OS === 'web') {
    return false;
  }
  const granted = await ensureLocalNotificationPermission();
  if (!granted) {
    return false;
  }
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'PricePilot Alert Ready',
      body: 'Local price-drop notifications are working on your Android device.',
      data: {},
    },
    trigger: null,
  });
  return true;
}
