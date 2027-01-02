import { NextResponse } from 'next/server';
import { checkRateLimit, requireSupabaseUser } from '@/lib/api-security';
import { getRazorpayConfig, getRazorpaySdk, TIER_PRICE_PAISE } from '@/lib/razorpay-server';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rate = checkRateLimit(`billing-order:${auth.user.id}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Please wait ${rate.retryAfterSec}s before creating another order.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
      );
    }

    const rzpCfg = getRazorpayConfig();
    if (!rzpCfg.ordersEnabled) {
      return NextResponse.json(
        { error: 'Razorpay credentials are not configured on the server.' },
        { status: 401 },
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const tierRaw = typeof (body as Record<string, unknown>).tierId === 'string'
      ? String((body as Record<string, unknown>).tierId).trim()
      : '';
    const tierId: 'plus' | 'pro' | null =
      tierRaw === 'plus' ? 'plus' : tierRaw === 'pro' ? 'pro' : null;

    // For known plan tiers, enforce authoritative server-side INR pricing in paise
    const rawAmount = Number((body as Record<string, unknown>).amount);
    const amount = tierId ? TIER_PRICE_PAISE[tierId] : Math.trunc(rawAmount);

    if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount < 100) {
      return NextResponse.json(
        { error: 'Amount must be an integer of at least 100 paise (₹1).' },
        { status: 400 },
      );
    }

    const currency = String(body.currency || 'INR').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) {
      return NextResponse.json({ error: 'Invalid 3-letter currency code.' }, { status: 400 });
    }

    const receiptRaw = String(body.receipt || `sf_${Date.now()}`).trim();
    const receipt = (receiptRaw || `sf_${Date.now()}`).slice(0, 40);

    const sdk = getRazorpaySdk();
    const order = await sdk.orders.create({
      amount,
      currency,
      receipt,
      notes: {
        user_id: auth.user.id,
        tier_id: tierId || 'custom',
        email: auth.user.email || '',
      },
    });

    return NextResponse.json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt,
    });
  } catch (err: any) {
    const statusCode = Number(err?.statusCode || err?.status || 0);
    if (statusCode === 401) {
      return NextResponse.json(
        { error: 'Razorpay authentication failed. Verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.' },
        { status: 401 },
      );
    }
    const message = err?.error?.description || err?.message || 'Failed to create Razorpay order.';
    console.error('[Create Order Error]:', message);
    return NextResponse.json({ error: 'Failed to create payment order right now.' }, { status: 500 });
  }
}
