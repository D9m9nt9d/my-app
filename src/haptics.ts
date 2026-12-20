import { HAPTICS, isEnabled } from '@/settingsStorage';
import * as Haptics from 'expo-haptics';

const run = (action: () => Promise<void>) => {
  if (!isEnabled(HAPTICS)) return;
  action().catch(() => {});
};

export const hapticTap = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
export const hapticHold = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
export const hapticSuccess = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));