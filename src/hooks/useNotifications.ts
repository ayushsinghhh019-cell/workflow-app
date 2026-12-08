'use client';

import { useEffect, useCallback, useState } from 'react';
import {
  requestNotificationPermission,
  getNotificationPermission,
  scheduleDailyNotification,
  cancelAllScheduledNotifications,
  sendNotification,
  isNotificationGranted,
  getNotificationPrefs,
  saveNotificationPrefs,
  registerStudyFlowServiceWorker,
  syncWebPushSubscription,
  sendServerTestWebPush,
  DEFAULT_NOTIFICATION_PREFS,
  NOTIF_PREFS_EVENT,
  type NotificationPrefs,
  type WebPushState,
} from '@/lib/notifications';
import { getLocalDateStr, useTimerStore } from '@/store/useTimerStore';
import { useStreakStore } from '@/store/useStreakStore';

/** Keys for each scheduled daily notification */
const KEYS = {
  EVENING_REMINDER: 'wf_evening_study',
  MORNING_CHECKIN:  'wf_morning_checkin',
  STREAK_GUARD:     'wf_streak_guard',
};

function hasStudiedToday(): boolean {
  const today = getLocalDateStr();
  const streakState = useStreakStore.getState();
  if (streakState.todayStudied || streakState.lastStudyDate === today) {
    return true;
  }
  const sessions = useTimerStore.getState().sessions;
  return sessions.some((s) => getLocalDateStr(new Date(s.created_at)) === today);
}

export function useNotifications() {
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);
  const [webPushState, setWebPushState] = useState<WebPushState>('checking');
  const [webPushNote, setWebPushNote] = useState<string | undefined>(undefined);

  const syncPush = useCallback(async (activePrefs: NotificationPrefs) => {
    const res = await syncWebPushSubscription(activePrefs);
    setWebPushState(res.state);
    setWebPushNote(res.error);
    return res;
  }, []);

  const syncFromBrowser = useCallback(() => {
    const currentPerm = getNotificationPermission();
    const currentPrefs = getNotificationPrefs();
    setPermission(currentPerm);
    setPrefs(currentPrefs);
    registerStudyFlowServiceWorker();
    if (currentPerm === 'granted') {
      void syncPush(currentPrefs);
    } else if (currentPerm === 'unsupported') {
      setWebPushState('unsupported');
    } else {
      setWebPushState('unsubscribed');
    }
  }, [syncPush]);

  // Sync browser permission, Service Worker, and prefs on mount & focus
  useEffect(() => {
    syncFromBrowser();
    const onFocus = () => syncFromBrowser();
    const onPrefsEvent = (e: Event) => {
      const detail = (e as CustomEvent<NotificationPrefs>).detail;
      if (detail) setPrefs(detail);
      else setPrefs(getNotificationPrefs());
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener(NOTIF_PREFS_EVENT, onPrefsEvent);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener(NOTIF_PREFS_EVENT, onPrefsEvent);
    };
  }, [syncFromBrowser]);

  /** Schedule enabled daily notifications once permission and master toggle are active. */
  const activateSchedules = useCallback((activePrefs: NotificationPrefs = getNotificationPrefs()) => {
    cancelAllScheduledNotifications();
    if (!isNotificationGranted() || !activePrefs.enabled) return;

    // 1. Evening study reminder — 7:00 PM
    if (activePrefs.eveningReminder) {
      scheduleDailyNotification(KEYS.EVENING_REMINDER, 19, 0, {
        title: '📚 Time for your focus session!',
        body: 'Your daily study goal is waiting. Open Study Flow AI and lock in.',
        tag: KEYS.EVENING_REMINDER,
        category: 'reminder',
      });
    }

    // 2. Morning check-in — 8:00 AM
    if (activePrefs.morningCheckin) {
      scheduleDailyNotification(KEYS.MORNING_CHECKIN, 8, 0, {
        title: '☀️ Good morning — plan your day!',
        body: 'Open AI Planner to set today\'s tasks and hit your daily goal.',
        tag: KEYS.MORNING_CHECKIN,
        category: 'reminder',
      });
    }

    // 3. Smart Streak Guard — 9:30 PM (only fires if no session logged today)
    if (activePrefs.streakGuard) {
      scheduleDailyNotification(
        KEYS.STREAK_GUARD,
        21,
        30,
        {
          title: '🔥 Don\'t break your streak!',
          body: 'You haven\'t studied yet today. Even 25 mins keeps the flame alive.',
          tag: KEYS.STREAK_GUARD,
          category: 'reminder',
        },
        () => !hasStudiedToday(),
      );
    }
  }, []);

  /** Call this from a user gesture (button click). Shows the browser permission prompt & subscribes Web Push. */
  const requestPermission = useCallback(async () => {
    const granted = await requestNotificationPermission();
    const current = getNotificationPermission();
    setPermission(current);
    if (granted) {
      const next = saveNotificationPrefs({ enabled: true });
      setPrefs(next);
      activateSchedules(next);
      await syncPush(next);
    }
    return granted;
  }, [activateSchedules, syncPush]);

  /** Update notification preferences, reschedule in-tab timers, and sync Web Push prefs cleanly. */
  const updatePrefs = useCallback(
    (patch: Partial<NotificationPrefs>) => {
      const next = saveNotificationPrefs(patch);
      setPrefs(next);
      activateSchedules(next);
      if (isNotificationGranted()) {
        void syncPush(next);
      }
      return next;
    },
    [activateSchedules, syncPush],
  );

  /** Re-activate schedules whenever permission or prefs change. */
  useEffect(() => {
    if (permission === 'granted') {
      activateSchedules(prefs);
    } else {
      cancelAllScheduledNotifications();
    }
  }, [permission, prefs, activateSchedules]);

  /** Fire a one-off notification immediately (e.g. timer complete). */
  const notify = useCallback((title: string, body: string, tag?: string) => {
    return sendNotification({ title, body, tag });
  }, []);

  /** Send a real background Service Worker Web Push test if configured, otherwise fallback to local Notification. */
  const sendTestNotification = useCallback(async () => {
    return sendServerTestWebPush();
  }, []);

  return {
    permission,
    prefs,
    webPushState,
    webPushNote,
    updatePrefs,
    refreshPermission: syncFromBrowser,
    requestPermission,
    sendTestNotification,
    notify,
    isGranted: permission === 'granted',
    isDenied: permission === 'denied',
    isUnsupported: permission === 'unsupported',
  };
}
