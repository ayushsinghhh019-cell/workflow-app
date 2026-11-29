/**
 * Work Flow AI — Native Browser Notification Service
 * Handles permission, sending, and scheduling of browser notifications.
 * Works when the tab is open (foreground) or backgrounded.
 */

export type NotifIcon = '/icon.svg';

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
}

/** Fire a native browser notification immediately. Returns the Notification instance or null. */
export function sendNotification(opts: SendNotifOptions): Notification | null {
  if (!isNotificationGranted()) return null;
  try {
    const options: NotificationOptions = {
      body: opts.body,
      icon: opts.icon ?? '/icon.svg',
      badge: opts.badge ?? '/icon.svg',
      tag: opts.tag,
      silent: opts.silent,
    };
    // renotify requires a tag; add only if supported
    if (opts.renotify && opts.tag) {
      (options as any).renotify = true;
    }
    const notif = new Notification(opts.title, options);
    return notif;
  } catch (e) {
    console.warn('[WF Notifications] Failed to send:', e);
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
 * Re-schedules itself each day. Use the returned key to cancel.
 */
export function scheduleDailyNotification(
  key: string,
  hour: number,
  minute: number,
  opts: SendNotifOptions,
): void {
  cancelScheduledNotification(key); // Prevent duplicates

  const fireAndReschedule = () => {
    sendNotification(opts);
    // Reschedule for the next day (24h later)
    const nextMs = msUntil(hour, minute);
    const timerId = setTimeout(fireAndReschedule, nextMs);
    scheduledNotifs.set(key, { timerId, targetHour: hour, targetMinute: minute });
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
