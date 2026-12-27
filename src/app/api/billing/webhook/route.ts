import { NextResponse } from 'next/server';
import { getServiceSupabase, syncSubscriptionState } from '@/lib/flow-credits-server';
import { getTierIdForPlan, verifyRazorpayWebhookSignature } from '@/lib/razorpay-server';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    if (rawBody.length > 262_144) {
      return NextResponse.json({ error: 'Webhook payload too large' }, { status: 413 });
    }
    const signature = req.headers.get('x-razorpay-signature') || '';
    const eventId = req.headers.get('x-razorpay-event-id') || '';

    if (!verifyRazorpayWebhookSignature({ rawBody, signature })) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
    }

    const payload = JSON.parse(rawBody);
    const eventType = String(payload?.event || '');
    const db = getServiceSupabase();
    if (!db) {
      return NextResponse.json({ error: 'Service database unavailable' }, { status: 500 });
    }

    const dedupeId = eventId || `${eventType}_${payload?.created_at || Date.now()}_${payload?.payload?.subscription?.entity?.id || ''}`;
    const { data: existingEvent } = await db
      .from('billing_webhook_events')
      .select('event_id')
      .eq('event_id', dedupeId)
      .maybeSingle();

    if (existingEvent) {
      return NextResponse.json({ ok: true, duplicate: true });
    }

    const sub = payload?.payload?.subscription?.entity;
    const pay = payload?.payload?.payment?.entity;

    if (sub?.id) {
      let userId: string | null = sub?.notes?.user_id || null;
      let existingTierId: string | null = sub?.notes?.tier_id || null;

      if (!userId) {
        const { data: foundSub } = await db
          .from('user_subscriptions')
          .select('user_id, tier_id')
          .eq('razorpay_subscription_id', sub.id)
          .maybeSingle();
        userId = foundSub?.user_id || null;
        existingTierId = foundSub?.tier_id || existingTierId;
      }

      if (userId) {
        const tierId = getTierIdForPlan(sub.plan_id) || (existingTierId === 'pro' ? 'pro' : 'plus');
        const periodStartIso = sub.current_start ? new Date(sub.current_start * 1000).toISOString() : null;
        const periodEndIso = sub.current_end ? new Date(sub.current_end * 1000).toISOString() : null;

        const isCharged = eventType === 'subscription.charged';
        const isActivated = eventType === 'subscription.activated' || eventType === 'subscription.authenticated';
        const isCancelled = eventType === 'subscription.cancelled';
        const isHalted = eventType === 'subscription.halted' || eventType === 'subscription.completed' || eventType === 'subscription.expired';

        if (isCharged || isActivated || isCancelled || isHalted || eventType === 'subscription.pending') {
          const cycleReqId = isCharged && pay?.id
            ? `rzp_pay_${pay.id}`
            : isActivated
            ? `rzp_act_${sub.id}`
            : null;

          await syncSubscriptionState({
            userId,
            tierId,
            subscriptionId: sub.id,
            planId: sub.plan_id,
            status: isCharged ? 'active' : sub.status || 'active',
            periodStartIso,
            periodEndIso,
            cancelAtPeriodEnd: isCancelled || Boolean(sub.ended_at),
            creditGrantRequestId: cycleReqId,
            grantMonthlyCredits: isCharged || isActivated,
            isRenewal: isCharged && Number(sub.paid_count || 1) > 1,
          });
        }
      }
    }

    await db.from('billing_webhook_events').insert({
      event_id: dedupeId,
      event_type: eventType,
      payload,
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Webhook handling failed.';
    console.error('[Razorpay Webhook Error]:', message);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}
