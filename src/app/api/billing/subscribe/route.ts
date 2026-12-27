import { NextResponse } from 'next/server';
import { checkRateLimit, requireSupabaseUser } from '@/lib/api-security';
import { getServiceSupabase, getUserWalletSnapshot } from '@/lib/flow-credits-server';
import { getPlanIdForTier, getRazorpayConfig, razorpayRequest } from '@/lib/razorpay-server';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rate = checkRateLimit(`billing-sub:${auth.user.id}`, 6, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Please wait ${rate.retryAfterSec}s before starting another checkout.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
      );
    }

    const rzp = getRazorpayConfig();
    if (!rzp.enabled) {
      return NextResponse.json(
        { error: 'Online subscriptions are awaiting gateway configuration.' },
        { status: 503 },
      );
    }

    const body = await req.json().catch(() => ({}));
    const tierId = String(body?.tierId || '').trim();
    const planId = getPlanIdForTier(tierId);
    if (!planId || (tierId !== 'plus' && tierId !== 'pro')) {
      return NextResponse.json({ error: 'Invalid subscription tier selected.' }, { status: 400 });
    }

    const wallet = await getUserWalletSnapshot(auth.user.id);
    if (wallet.tierId === tierId && wallet.subscription?.status === 'active') {
      return NextResponse.json(
        { error: `You already have an active ${wallet.tierName} subscription.` },
        { status: 409 },
      );
    }

    const subscription = await razorpayRequest<{
      id: string;
      status: string;
      plan_id: string;
      short_url?: string;
    }>('/subscriptions', {
      method: 'POST',
      body: {
        plan_id: planId,
        total_count: 120,
        quantity: 1,
        customer_notify: 1,
        notes: {
          user_id: auth.user.id,
          tier_id: tierId,
          email: auth.user.email || '',
        },
      },
    });

    const db = getServiceSupabase();
    if (db) {
      await db.from('user_subscriptions').upsert(
        {
          user_id: auth.user.id,
          tier_id: tierId,
          razorpay_subscription_id: subscription.id,
          razorpay_plan_id: planId,
          status: subscription.status || 'created',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'razorpay_subscription_id' },
      );
    }

    return NextResponse.json({
      subscriptionId: subscription.id,
      keyId: rzp.keyId,
      mode: rzp.mode,
      tierId,
      userEmail: auth.user.email || '',
      userName: String(auth.user.user_metadata?.full_name || 'Scholar'),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to start subscription checkout.';
    console.error('[Billing Subscribe Error]:', message);
    return NextResponse.json({ error: 'Unable to initiate subscription checkout right now. Please try again.' }, { status: 500 });
  }
}
