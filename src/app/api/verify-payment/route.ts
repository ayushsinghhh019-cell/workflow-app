import { NextResponse } from 'next/server';
import { requireSupabaseUser } from '@/lib/api-security';
import { getServiceSupabase, getUserWalletSnapshot, syncSubscriptionState } from '@/lib/flow-credits-server';
import {
  getRazorpayConfig,
  getRazorpaySdk,
  TIER_PRICE_PAISE,
  verifyRazorpayOrderSignature,
} from '@/lib/razorpay-server';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const cfg = getRazorpayConfig();
    if (!cfg.ordersEnabled) {
      return NextResponse.json({ error: 'Razorpay credentials are not configured.' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const orderId = String(body.razorpay_order_id || '').trim();
    const paymentId = String(body.razorpay_payment_id || '').trim();
    const signature = String(body.razorpay_signature || '').trim();

    if (!orderId || !paymentId || !signature) {
      return NextResponse.json(
        { error: 'Missing required fields: razorpay_order_id, razorpay_payment_id, and razorpay_signature.' },
        { status: 400 },
      );
    }

    const validSignature = verifyRazorpayOrderSignature({
      orderId,
      paymentId,
      signature,
    });
    if (!validSignature) {
      return NextResponse.json({ error: 'Invalid payment signature. Payment not marked as paid.' }, { status: 400 });
    }

    const sdk = getRazorpaySdk();
    const order = await sdk.orders.fetch(orderId);
    const notes = (order?.notes || {}) as Record<string, string>;

    if (notes.user_id && notes.user_id !== auth.user.id) {
      return NextResponse.json({ error: 'Order ownership mismatch.' }, { status: 403 });
    }

    const tierRaw = String(body.tierId || notes.tier_id || '').trim();
    const tierId = tierRaw === 'plus' || tierRaw === 'pro' ? tierRaw : null;

    if (tierId) {
      const paidPaise = Number(order.amount_paid || order.amount || 0);
      if (paidPaise < TIER_PRICE_PAISE[tierId]) {
        return NextResponse.json(
          { error: 'Paid order amount is below the selected plan price.' },
          { status: 400 },
        );
      }

      const db = getServiceSupabase();
      if (db) {
        const now = new Date();
        const periodEnd = new Date(now.getTime() + 30 * 86400_000);
        await syncSubscriptionState({
          userId: auth.user.id,
          tierId,
          subscriptionId: `order_${orderId}`,
          planId: `standard_order_${tierId}`,
          status: 'active',
          periodStartIso: now.toISOString(),
          periodEndIso: periodEnd.toISOString(),
          cancelAtPeriodEnd: true,
          creditGrantRequestId: `rzp_ord_${paymentId}`,
          grantMonthlyCredits: true,
          isRenewal: false,
        });
      }
    }

    const wallet = await getUserWalletSnapshot(auth.user.id);
    return NextResponse.json({
      ok: true,
      verified: true,
      order_id: orderId,
      payment_id: paymentId,
      tierId,
      wallet,
    });
  } catch (err: any) {
    const statusCode = Number(err?.statusCode || err?.status || 0);
    if (statusCode === 401) {
      return NextResponse.json({ error: 'Razorpay authentication failed.' }, { status: 401 });
    }
    const message = err?.error?.description || err?.message || 'Payment verification failed.';
    console.error('[Verify Payment Error]:', message);
    return NextResponse.json({ error: 'Could not verify payment right now.' }, { status: 500 });
  }
}
