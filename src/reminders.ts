import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL_ID = 'reminders';
const REMINDER_HOUR = 18;
const REMINDER_MINUTE = 0;
const DAYS_AHEAD = 14;

const MESSAGES = [
  { title: 'How was your day?', body: 'Take a photo or write a few words about today.' },
  { title: 'Time to remember today', body: 'What would you like to remember about this day?' },
  { title: 'Add today to your journal', body: 'A photo and a short story is all it takes.' },
  { title: 'Anything worth keeping?', body: 'Capture a moment from today before it slips away.' },
  { title: 'Your journal is waiting', body: 'Who were you with, and what did you do today?' },
];

const randomMessage = () => MESSAGES[Math.floor(Math.random() * MESSAGES.length)];

export async function setDailyReminder(enabled: boolean, askPermission = true): Promise<boolean> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!enabled) return true;

    let channelId: string | undefined;
    if (Platform.OS === 'android') {
      try {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: 'Daily reminder',
          importance: Notifications.AndroidImportance.DEFAULT,
        });
        channelId = CHANNEL_ID;
      } catch (e) {
        console.warn('Could not create the notification channel, using the default one', e);
      }
    }

    const current = await Notifications.getPermissionsAsync();
    const granted =
      current.granted || (askPermission && (await Notifications.requestPermissionsAsync()).granted);
    if (!granted) return false;

    // each day gets its own random message, so the next days are scheduled up front
    const now = new Date();
    for (let i = 0; i < DAYS_AHEAD; i++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, REMINDER_HOUR, REMINDER_MINUTE);
      if (date <= now) continue;
      await Notifications.scheduleNotificationAsync({
        content: randomMessage(),
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId },
      });
    }
    return true;
  } catch (e) {
    console.warn('Could not update the daily reminder', e);
    return false;
  }
}