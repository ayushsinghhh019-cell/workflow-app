/**
 * Study Flow AI — Notification & Background Web Push Service
 * Handles permission, user preferences, Service Worker Web Push, and in-tab daily scheduling.
 */
import { supabase } from '@/lib/supabase';
import { getAuthedJsonHeaders } from '@/lib/auth-headers';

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

export type WebPushState =
  | 'checking'
  | 'active'
  | 'unsubscribed'
  | 'vapid_missing'
  | 'db_setup_needed'
  | 'signin_required'
  | 'unsupported';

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

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

let swRegisterPromise: Promise<ServiceWorkerRegistration | null> | null = null;

export async function registerStudyFlowServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (!swRegisterPromise) {
    swRegisterPromise = navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then(() => navigator.serviceWorker.ready)
      .catch((err) => {
        console.warn('[Study Flow SW] Registration failed:', err);
        swRegisterPromise = null;
        return null;
      });
  }
  return swRegisterPromise;
}

async function resolvePublicVapidKey(): Promise<string | null> {
  const inline = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim();
  if (inline) return inline;
  try {
    const res = await fetch('/api/push/public-key', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data?.publicKey === 'string' && data.publicKey.trim()
      ? data.publicKey.trim()
      : null;
  } catch {
    return null;
  }
}

export async function getBrowserPushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  const reg = await registerStudyFlowServiceWorker();
  if (!reg) return null;
  return reg.pushManager.getSubscription();
}

export async function syncWebPushSubscription(prefs: NotificationPrefs): Promise<{
  state: WebPushState;
  error?: string;
}> {
  if (!isWebPushSupported()) {
    return { state: 'unsupported' };
  }
  if (!isNotificationGranted()) {
    return { state: 'unsubscribed' };
  }

  const publicKey = await resolvePublicVapidKey();
  if (!publicKey) {
    return {
      state: 'vapid_missing',
      error: 'Add NEXT_PUBLIC_VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY on the server for background push.',
    };
  }

  const reg = await registerStudyFlowServiceWorker();
  if (!reg) {
    return { state: 'unsubscribed', error: 'Service Worker could not be registered.' };
  }

  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });
  }

  // Persist subscription + reminder preferences to Supabase when user is signed in
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) {
      return { state: 'signin_required' };
    }

    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        prefs,
        timezoneOffsetMinutes: new Date().getTimezoneOffset(),
      }),
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      if (payload?.code === 'table_missing') {
        return { state: 'db_setup_needed', error: payload.error };
      }
      return { state: 'active', error: payload?.error };
    }
    return { state: 'active' };
  } catch {
    return { state: 'active' };
  }
}

export async function sendServerTestWebPush(): Promise<{
  deliveredVia: 'web-push' | 'local' | 'none';
  error?: string;
}> {
  if (!isNotificationGranted()) {
    return { deliveredVia: 'none', error: 'Browser notification permission is not granted.' };
  }

  try {
    const sub = await getBrowserPushSubscription();
    if (sub) {
      const headers = await getAuthedJsonHeaders();
      const res = await fetch('/api/push/test', {
        method: 'POST',
        headers,
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      if (res.ok) {
        return { deliveredVia: 'web-push' };
      }
      const errData = await res.json().catch(() => ({}));
      if (errData?.expired) {
        await sub.unsubscribe().catch(() => {});
      }
    }
  } catch {}

  const localNotif = sendNotification({
    title: 'Study Flow AI Notifications Active',
    body: 'Timer completions and enabled study reminders will appear like this.',
    tag: 'wf_test_notification',
    renotify: true,
    category: 'test',
  });
  return localNotif
    ? { deliveredVia: 'local' }
    : { deliveredVia: 'none', error: 'Unable to trigger notification.' };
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
