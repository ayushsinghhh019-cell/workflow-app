'use client';

import { useEffect, useCallback, useState } from 'react';
import {
  requestNotificationPermission,
  getNotificationPermission,
  scheduleDailyNotification,
  cancelAllScheduledNotifications,
  sendNotification,
  isNotificationGranted,
} from '@/lib/notifications';

/** Keys for each scheduled daily notification */
const KEYS = {
  EVENING_REMINDER: 'wf_evening_study',
  MORNING_CHECKIN:  'wf_morning_checkin',
  STREAK_GUARD:     'wf_streak_guard',
};

export function useNotifications() {
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');

  // Sync state from browser on mount
  useEffect(() => {
    setPermission(getNotificationPermission());
  }, []);

  /** Call this from a user gesture (button click). Shows the browser permission prompt. */
  const requestPermission = useCallback(async () => {
    const granted = await requestNotificationPermission();
    setPermission(granted ? 'granted' : 'denied');
    if (granted) activateSchedules();
    return granted;
  }, []);

  /** Schedule all daily notifications. Called once permission is granted. */
  const activateSchedules = useCallback(() => {
    if (!isNotificationGranted()) return;

    // 1. Evening study reminder — 7:00 PM
    scheduleDailyNotification(KEYS.EVENING_REMINDER, 19, 0, {
      title: '📚 Time for your focus session!',
      body: 'Your daily study goal is waiting. Open Study Flow AI and lock in.',
      tag: KEYS.EVENING_REMINDER,
    });

    // 2. Morning check-in — 8:00 AM
    scheduleDailyNotification(KEYS.MORNING_CHECKIN, 8, 0, {
      title: '☀️ Good morning — plan your day!',
      body: 'Open AI Planner to set today\'s tasks and hit your daily goal.',
      tag: KEYS.MORNING_CHECKIN,
    });

    // 3. Streak guard — 9:30 PM (last-chance nudge)
    scheduleDailyNotification(KEYS.STREAK_GUARD, 21, 30, {
      title: '🔥 Don\'t break your streak!',
      body: 'You haven\'t studied yet today. Even 25 mins keeps the flame alive.',
      tag: KEYS.STREAK_GUARD,
    });
  }, []);

  /** Re-activate schedules when user grants permission on a fresh load. */
  useEffect(() => {
    if (permission === 'granted') activateSchedules();
    // On unmount (logout / page unload), cancel all
    return () => { /* intentionally keep running in background */ };
  }, [permission, activateSchedules]);

  /** Fire a one-off notification immediately (e.g. timer complete). */
  const notify = useCallback((title: string, body: string, tag?: string) => {
    sendNotification({ title, body, tag });
  }, []);

  return {
    permission,
    requestPermission,
    notify,
    isGranted: permission === 'granted',
    isUnsupported: permission === 'unsupported',
  };
}
