import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { checkRateLimit, isAllowedPushEndpoint } from '@/lib/api-security';

export const dynamic = 'force-dynamic';

async function getAuthedClient(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder')) {
    return { error: 'Supabase environment variables are not configured.', status: 500 as const };
  }

  const authHeader = req.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) {
    return { error: 'Sign in required to save background push subscription.', status: 401 as const };
  }

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) {
    return { error: 'Invalid or expired session.', status: 401 as const };
  }

  return { client, user: data.user };
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthedClient(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rate = checkRateLimit(`push-sub:${auth.user.id}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Wait ${rate.retryAfterSec}s.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    const subscription = body?.subscription;
    if (!subscription || typeof subscription.endpoint !== 'string' || !subscription.keys) {
      return NextResponse.json({ error: 'Valid PushSubscription object is required.' }, { status: 400 });
    }
    if (!isAllowedPushEndpoint(subscription.endpoint)) {
      return NextResponse.json({ error: 'Unsupported Web Push endpoint domain.' }, { status: 400 });
    }

    const timezoneOffsetMinutes = Number.isFinite(body?.timezoneOffsetMinutes)
      ? Math.trunc(body.timezoneOffsetMinutes)
      : -330;

    const { error } = await auth.client.from('push_subscriptions').upsert(
      {
        endpoint: subscription.endpoint,
        user_id: auth.user.id,
        subscription,
        prefs: body?.prefs ?? {
          enabled: true,
          timerAlerts: true,
          morningCheckin: true,
          eveningReminder: true,
          streakGuard: true,
        },
        timezone_offset_minutes: timezoneOffsetMinutes,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' },
    );

    if (error) {
      const tableMissing = error.message?.includes('push_subscriptions') || error.code === '42P01';
      return NextResponse.json(
        {
          error: tableMissing
            ? 'Supabase table push_subscriptions does not exist yet. Run supabase/push_subscriptions_schema.sql.'
            : error.message,
          code: tableMissing ? 'table_missing' : error.code,
        },
        { status: tableMissing ? 503 : 500 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save push subscription.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await getAuthedClient(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => ({}));
    const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : null;

    const query = auth.client
      .from('push_subscriptions')
      .delete()
      .eq('user_id', auth.user.id);

    const { error } = endpoint ? await query.eq('endpoint', endpoint) : await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to remove push subscription.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
