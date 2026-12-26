import { NextResponse } from 'next/server';
import { requireSupabaseUser } from '@/lib/api-security';
import { getServiceSupabase, getUserWalletSnapshot, syncSubscriptionState } from '@/lib/flow-credits-server';
import { getRazorpayConfig, getTierIdForPlan, razorpayRequest } from '@/lib/razorpay-server';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rzp = getRazorpayConfig();
    if (!rzp.enabled) {
      return NextResponse.json({ error: 'Online billing is not active.' }, { status: 503 });
    }

    const db = getServiceSupabase();
    if (!db) {
      return NextResponse.json({ error: 'Database connection unavailable.' }, { status: 500 });
    }

    const { data: subRow } = await db
      .from('user_subscriptions')
      .select('*')
      .eq('user_id', auth.user.id)
      .in('status', ['active', 'authenticated', 'pending'])
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!subRow?.razorpay_subscription_id) {
      return NextResponse.json({ error: 'No active subscription found to cancel.' }, { status: 404 });
    }

    const cancelled = await razorpayRequest<{
      id: string;
      plan_id: string;
      status: string;
      current_start?: number;
      current_end?: number;
    }>(`/subscriptions/${encodeURIComponent(subRow.razorpay_subscription_id)}/cancel`, {
      method: 'POST',
      body: { cancel_at_cycle_end: 1 },
    });

    await syncSubscriptionState({
      userId: auth.user.id,
      tierId: getTierIdForPlan(cancelled.plan_id) || subRow.tier_id,
      subscriptionId: cancelled.id,
      planId: cancelled.plan_id || subRow.razorpay_plan_id,
      status: cancelled.status || 'cancelled',
      periodStartIso: cancelled.current_start
        ? new Date(cancelled.current_start * 1000).toISOString()
        : subRow.current_period_start,
      periodEndIso: cancelled.current_end
        ? new Date(cancelled.current_end * 1000).toISOString()
        : subRow.current_period_end,
      cancelAtPeriodEnd: true,
      grantMonthlyCredits: false,
    });

    const wallet = await getUserWalletSnapshot(auth.user.id);
    return NextResponse.json({ ok: true, wallet });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to cancel subscription right now.';
    console.error('[Billing Cancel Error]:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
