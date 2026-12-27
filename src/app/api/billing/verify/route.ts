import { NextResponse } from 'next/server';
import { requireSupabaseUser } from '@/lib/api-security';
import { getServiceSupabase, getUserWalletSnapshot, syncSubscriptionState } from '@/lib/flow-credits-server';
import {
  getRazorpayConfig,
  getTierIdForPlan,
  razorpayRequest,
  verifyRazorpayCheckoutSignature,
} from '@/lib/razorpay-server';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rzp = getRazorpayConfig();
    if (!rzp.enabled) {
      return NextResponse.json({ error: 'Billing verification is disabled.' }, { status: 503 });
    }

    const body = await req.json().catch(() => ({}));
    const paymentId = String(body?.razorpay_payment_id || '').trim();
    const subscriptionId = String(body?.razorpay_subscription_id || '').trim();
    const signature = String(body?.razorpay_signature || '').trim();

    if (!paymentId || !subscriptionId || !signature) {
      return NextResponse.json({ error: 'Missing payment verification fields.' }, { status: 400 });
    }

    const valid = verifyRazorpayCheckoutSignature({
      paymentId,
      subscriptionId,
      signature,
    });
    if (!valid) {
      return NextResponse.json({ error: 'Invalid payment signature.' }, { status: 400 });
    }

    // Fetch authoritative subscription state from Razorpay rather than trusting client fields
    const sub = await razorpayRequest<{
      id: string;
      plan_id: string;
      status: string;
      current_start?: number;
      current_end?: number;
      notes?: Record<string, string>;
    }>(`/subscriptions/${encodeURIComponent(subscriptionId)}`);

    if (sub?.notes?.user_id && sub.notes.user_id !== auth.user.id) {
      return NextResponse.json({ error: 'Subscription ownership mismatch.' }, { status: 403 });
    }

    const tierId = getTierIdForPlan(sub.plan_id) || (sub?.notes?.tier_id === 'pro' ? 'pro' : 'plus');
    const periodStartIso = sub.current_start ? new Date(sub.current_start * 1000).toISOString() : new Date().toISOString();
    const periodEndIso = sub.current_end
      ? new Date(sub.current_end * 1000).toISOString()
      : new Date(Date.now() + 30 * 86400_000).toISOString();

    await syncSubscriptionState({
      userId: auth.user.id,
      tierId,
      subscriptionId: sub.id,
      planId: sub.plan_id,
      status: sub.status === 'active' || sub.status === 'authenticated' ? 'active' : sub.status,
      periodStartIso,
      periodEndIso,
      cancelAtPeriodEnd: false,
      creditGrantRequestId: `rzp_pay_${paymentId}`,
      grantMonthlyCredits: true,
      isRenewal: false,
    });

    // Cancel any older active Razorpay subscription on tier change to prevent double billing
    const db = getServiceSupabase();
    if (db) {
      const { data: oldSubs } = await db
        .from('user_subscriptions')
        .select('razorpay_subscription_id')
        .eq('user_id', auth.user.id)
        .neq('razorpay_subscription_id', sub.id)
        .in('status', ['active', 'authenticated', 'pending']);
      for (const oldSub of oldSubs || []) {
        if (oldSub?.razorpay_subscription_id) {
          await razorpayRequest(`/subscriptions/${encodeURIComponent(oldSub.razorpay_subscription_id)}/cancel`, {
            method: 'POST',
            body: { cancel_at_cycle_end: 0 },
          }).catch(() => null);
          await db
            .from('user_subscriptions')
            .update({ status: 'cancelled', cancel_at_period_end: false, updated_at: new Date().toISOString() })
            .eq('razorpay_subscription_id', oldSub.razorpay_subscription_id);
        }
      }
    }

    const wallet = await getUserWalletSnapshot(auth.user.id);
    return NextResponse.json({ ok: true, wallet });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Could not verify subscription payment.';
    console.error('[Billing Verify Error]:', message);
    return NextResponse.json({ error: 'Could not verify payment right now. Contact support if debited.' }, { status: 500 });
  }
}
