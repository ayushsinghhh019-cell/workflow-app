import { NextRequest, NextResponse } from 'next/server';
import type { PushSubscription } from 'web-push';
import { checkRateLimit, isAllowedPushEndpoint, requireSupabaseUser } from '@/lib/api-security';
import { getVapidConfig, sendWebPushNotification } from '@/lib/webpush-server';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rate = checkRateLimit(`push-test:${auth.user.id}`, 6, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Please wait ${rate.retryAfterSec}s before sending another test push.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
      );
    }

    const { configured } = getVapidConfig();
    if (!configured) {
      return NextResponse.json(
        { error: 'Server VAPID keys are not configured.', code: 'vapid_not_configured' },
        { status: 503 },
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    const subscription = body?.subscription as PushSubscription | undefined;
    if (!subscription || typeof subscription.endpoint !== 'string' || !subscription.keys) {
      return NextResponse.json({ error: 'Valid browser PushSubscription is required.' }, { status: 400 });
    }
    if (!isAllowedPushEndpoint(subscription.endpoint)) {
      return NextResponse.json({ error: 'Unsupported push endpoint domain.' }, { status: 400 });
    }

    const result = await sendWebPushNotification(subscription, {
      title: 'Study Flow AI Background Push Active',
      body: 'This alert arrived through your Service Worker — even when all Study Flow tabs are closed.',
      tag: 'wf_test_web_push',
      renotify: true,
      url: '/',
    });

    return NextResponse.json({ ok: true, statusCode: result.statusCode });
  } catch (err: unknown) {
    const statusCode =
      typeof err === 'object' && err !== null && 'statusCode' in err
        ? Number((err as { statusCode?: number }).statusCode)
        : 500;
    const message = err instanceof Error ? err.message : 'Failed to send test Web Push.';
    return NextResponse.json(
      { error: message, expired: statusCode === 404 || statusCode === 410 },
      { status: statusCode >= 400 && statusCode < 600 ? statusCode : 500 },
    );
  }
}
