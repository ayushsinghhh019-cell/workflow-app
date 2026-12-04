/**
 * Study Flow AI — Native Browser Notification Service
 * Handles permission, user preferences, sending, and scheduling of browser notifications.
 * Works while a Study Flow AI tab is open (foreground or background tab).
 */

export type NotifIcon = '/logo.png';

export interface NotificationPrefs {
  enabled: boolean;
  timerAlerts: boolean;
  morningCheckin: boolean;
  eveningReminder: boolean;
  streakGuard: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  enabled: true,
  timerAlerts: true,
  morningCheckin: true,
  eveningReminder: true,
  streakGuard: true,
};

const PREFS_STORAGE_KEY = 'workflow_notifications_prefs_v1';
export const NOTIF_PREFS_EVENT = 'studyflow-notif-prefs-changed';

export function getNotificationPrefs(): NotificationPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_NOTIFICATION_PREFS };
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_PREFS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_NOTIFICATION_PREFS,
      ...(typeof parsed === 'object' && parsed !== null ? parsed : {}),
    };
  } catch {
    return { ...DEFAULT_NOTIFICATION_PREFS };
  }
}

export function saveNotificationPrefs(patch: Partial<NotificationPrefs>): NotificationPrefs {
  const next = { ...getNotificationPrefs(), ...patch };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(NOTIF_PREFS_EVENT, { detail: next }));
    } catch {}
  }
  return next;
}

/** Request browser notification permission. Returns the granted status. */
export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  const result = await Notification.requestPermission();
  return result === 'granted';
}

/** Returns true if permission is already granted (no prompt). */
export function isNotificationGranted(): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  return Notification.permission === 'granted';
}

/** Returns the current permission state. */
export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export interface SendNotifOptions {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;        // Collapses duplicate notifs with same tag
  renotify?: boolean;  // Re-alert even if same tag exists
  silent?: boolean;
  category?: 'timer' | 'reminder' | 'test';
}

/** Fire a native browser notification immediately. Returns the Notification instance or null. */
export function sendNotification(opts: SendNotifOptions): Notification | null {
  if (!isNotificationGranted()) return null;

  const prefs = getNotificationPrefs();
  if (opts.category !== 'test') {
    if (!prefs.enabled) return null;
    if (opts.category === 'timer' && !prefs.timerAlerts) return null;
  }

  try {
    const options: NotificationOptions = {
      body: opts.body,
      icon: opts.icon ?? '/logo.png',
      badge: opts.badge ?? '/logo.png',
      tag: opts.tag,
      silent: opts.silent,
    };
    // renotify requires a tag; add only if supported
    if (opts.renotify && opts.tag) {
      (options as NotificationOptions & { renotify?: boolean }).renotify = true;
    }
    const notif = new Notification(opts.title, options);
    return notif;
  } catch (e) {
    console.warn('[Study Flow Notifications] Failed to send:', e);
    return null;
  }
}

// ── Scheduled Notification Timers ──────────────────────────────────────────

type ScheduledNotif = {
  timerId: ReturnType<typeof setTimeout>;
  targetHour: number;
  targetMinute: number;
};

const scheduledNotifs = new Map<string, ScheduledNotif>();

function msUntil(hour: number, minute: number): number {
  const now = new Date();
  const target = new Date(now);
  target.setHours(hour, minute, 0, 0);
  if (target.getTime() <= now.getTime()) {
    // If target time already passed today, schedule for tomorrow
    target.setDate(target.getDate() + 1);
  }
  return target.getTime() - now.getTime();
}

/**
 * Schedule a recurring daily notification at a specific time (HH:MM).
 * Re-schedules itself each day. Optional shouldSend guard can skip a trigger dynamically.
 */
export function scheduleDailyNotification(
  key: string,
  hour: number,
  minute: number,
  opts: SendNotifOptions,
  shouldSend?: () => boolean,
): void {
  cancelScheduledNotification(key); // Prevent duplicates

  const fireAndReschedule = () => {
    try {
      if (!shouldSend || shouldSend()) {
        sendNotification({ ...opts, category: opts.category ?? 'reminder' });
      }
    } finally {
      // Reschedule for the next day (24h later)
      const nextMs = msUntil(hour, minute);
      const timerId = setTimeout(fireAndReschedule, nextMs);
      scheduledNotifs.set(key, { timerId, targetHour: hour, targetMinute: minute });
    }
  };

  const ms = msUntil(hour, minute);
  const timerId = setTimeout(fireAndReschedule, ms);
  scheduledNotifs.set(key, { timerId, targetHour: hour, targetMinute: minute });
}

/** Cancel a previously scheduled daily notification by key. */
export function cancelScheduledNotification(key: string): void {
  const existing = scheduledNotifs.get(key);
  if (existing) {
    clearTimeout(existing.timerId);
    scheduledNotifs.delete(key);
  }
}

/** Cancel ALL scheduled notifications. */
export function cancelAllScheduledNotifications(): void {
  scheduledNotifs.forEach((v) => clearTimeout(v.timerId));
  scheduledNotifs.clear();
}
