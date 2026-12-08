import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import type { PushSubscription } from 'web-push';
import { getVapidConfig, sendWebPushNotification } from '@/lib/webpush-server';

export const dynamic = 'force-dynamic';

interface SubRow {
  endpoint: string;
  user_id: string | null;
  subscription: PushSubscription;
  prefs: {
    enabled?: boolean;
    morningCheckin?: boolean;
    eveningReminder?: boolean;
    streakGuard?: boolean;
  } | null;
  timezone_offset_minutes: number;
  last_sent_morning: string | null;
  last_sent_evening: string | null;
  last_sent_streak: string | null;
}

function getLocalClock(nowMs: number, timezoneOffsetMinutes: number) {
  // JS Date.getTimezoneOffset() = (UTC - local) in minutes, e.g. -330 for IST (+05:30).
  const shifted = new Date(nowMs - timezoneOffsetMinutes * 60_000);
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const dateStr = shifted.toISOString().slice(0, 10);
  return { hour, minute, dateStr, minutesOfDay: hour * 60 + minute };
}

function resolveReminderWindow(minutesOfDay: number) {
  // Morning Check-in: 08:00 - 08:59
  if (minutesOfDay >= 8 * 60 && minutesOfDay < 9 * 60) return 'morning' as const;
  // Evening Study Reminder: 19:00 - 19:59
  if (minutesOfDay >= 19 * 60 && minutesOfDay < 20 * 60) return 'evening' as const;
  // Smart Streak Guard: 21:30 - 22:29
  if (minutesOfDay >= 21 * 60 + 30 && minutesOfDay < 22 * 60 + 30) return 'streak' as const;
  return null;
}

async function handleCron(req: NextRequest) {
  const cronSecret = (process.env.CRON_SECRET || '').trim();
  const authHeader = req.headers.get('authorization');
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const querySecret = req.nextUrl.searchParams.get('secret');

  if (!cronSecret || (bearer !== cronSecret && querySecret !== cronSecret)) {
    return NextResponse.json({ error: 'Unauthorized cron trigger.' }, { status: 401 });
  }

  const { configured } = getVapidConfig();
  if (!configured) {
    return NextResponse.json({ error: 'VAPID keys are not configured.' }, { status: 503 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: 'NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for push cron.' },
      { status: 500 },
    );
  }

  const db = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: rows, error } = await db
    .from('push_subscriptions')
    .select('*')
    .limit(500);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const nowMs = Date.now();
  const subs = (rows || []) as SubRow[];
  let sentCount = 0;
  let skippedCount = 0;
  let removedExpired = 0;

  // Fetch last 36 hours of study sessions to evaluate Smart Streak Guard reliably across timezones
  const cutoffIso = new Date(nowMs - 36 * 60 * 60_000).toISOString();
  const { data: recentSessions } = await db
    .from('study_sessions')
    .select('user_id, created_at')
    .gte('created_at', cutoffIso);

  const sessionsByUser = new Map<string, string[]>();
  for (const s of recentSessions || []) {
    if (!s.user_id) continue;
    const list = sessionsByUser.get(s.user_id) || [];
    list.push(s.created_at);
    sessionsByUser.set(s.user_id, list);
  }

  for (const row of subs) {
    if (!row.prefs?.enabled) {
      skippedCount++;
      continue;
    }

    const clock = getLocalClock(nowMs, row.timezone_offset_minutes ?? -330);
    const windowType = resolveReminderWindow(clock.minutesOfDay);
    if (!windowType) {
      skippedCount++;
      continue;
    }

    if (windowType === 'morning' && (!row.prefs.morningCheckin || row.last_sent_morning === clock.dateStr)) {
      skippedCount++;
      continue;
    }
    if (windowType === 'evening' && (!row.prefs.eveningReminder || row.last_sent_evening === clock.dateStr)) {
      skippedCount++;
      continue;
    }
    if (windowType === 'streak') {
      if (!row.prefs.streakGuard || row.last_sent_streak === clock.dateStr) {
        skippedCount++;
        continue;
      }
      const userTimestamps = row.user_id ? sessionsByUser.get(row.user_id) || [] : [];
      const studiedToday = userTimestamps.some(
        (iso) => getLocalClock(new Date(iso).getTime(), row.timezone_offset_minutes ?? -330).dateStr === clock.dateStr,
      );
      if (studiedToday) {
        skippedCount++;
        continue;
      }
    }

    const messageMap = {
      morning: {
        title: '☀️ Good morning — plan your day!',
        body: 'Open AI Planner to set today\'s tasks and hit your daily goal.',
        tag: 'wf_morning_checkin',
      },
      evening: {
        title: '📚 Time for your focus session!',
        body: 'Your daily study goal is waiting. Open Study Flow AI and lock in.',
        tag: 'wf_evening_study',
      },
      streak: {
        title: '🔥 Don\'t break your streak!',
        body: 'You haven\'t studied yet today. Even 25 mins keeps the flame alive.',
        tag: 'wf_streak_guard',
      },
    } as const;

    try {
      await sendWebPushNotification(row.subscription, {
        ...messageMap[windowType],
        url: '/',
      });
      sentCount++;
      const updateField =
        windowType === 'morning'
          ? { last_sent_morning: clock.dateStr }
          : windowType === 'evening'
          ? { last_sent_evening: clock.dateStr }
          : { last_sent_streak: clock.dateStr };
      await db
        .from('push_subscriptions')
        .update({ ...updateField, updated_at: new Date().toISOString() })
        .eq('endpoint', row.endpoint);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? Number((err as { statusCode?: number }).statusCode)
          : 0;
      if (code === 404 || code === 410) {
        await db.from('push_subscriptions').delete().eq('endpoint', row.endpoint);
        removedExpired++;
      }
    }
  }

  return NextResponse.json({
    ok: true,
    totalSubscriptions: subs.length,
    sent: sentCount,
    skipped: skippedCount,
    removedExpired,
  });
}

export async function GET(req: NextRequest) {
  return handleCron(req);
}

export async function POST(req: NextRequest) {
  return handleCron(req);
}
