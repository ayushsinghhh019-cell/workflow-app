import crypto from 'node:crypto';
import Razorpay from 'razorpay';

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';

export type RazorpayCheckoutMode = 'subscription' | 'order' | 'disabled';

export interface RazorpayConfig {
  enabled: boolean;
  ordersEnabled: boolean;
  checkoutMode: RazorpayCheckoutMode;
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  planPlus: string;
  planPro: string;
  mode: 'test' | 'live';
}

export function getRazorpayConfig(): RazorpayConfig {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const planPlus = (process.env.RAZORPAY_PLAN_ID_PLUS || '').trim();
  const planPro = (process.env.RAZORPAY_PLAN_ID_PRO || '').trim();
  const flagEnabled = process.env.PAYMENTS_ENABLED === 'true';

  const ordersEnabled = Boolean(keyId && keySecret);
  const enabled = Boolean(flagEnabled && keyId && keySecret && planPlus && planPro);
  const checkoutMode: RazorpayCheckoutMode = enabled
    ? 'subscription'
    : ordersEnabled
    ? 'order'
    : 'disabled';
  const mode: 'test' | 'live' = keyId.startsWith('rzp_live_') ? 'live' : 'test';

  return {
    enabled,
    ordersEnabled,
    checkoutMode,
    keyId,
    keySecret,
    webhookSecret,
    planPlus,
    planPro,
    mode,
  };
}

export function getRazorpaySdk(): Razorpay {
  const cfg = getRazorpayConfig();
  if (!cfg.keyId || !cfg.keySecret) {
    throw new Error('Razorpay credentials are not configured.');
  }
  return new Razorpay({
    key_id: cfg.keyId,
    key_secret: cfg.keySecret,
  });
}

export function getPlanIdForTier(tierId: string): string | null {
  const cfg = getRazorpayConfig();
  if (tierId === 'plus') return cfg.planPlus || null;
  if (tierId === 'pro') return cfg.planPro || null;
  return null;
}

export function getTierIdForPlan(planId: string): 'plus' | 'pro' | null {
  const cfg = getRazorpayConfig();
  if (planId && planId === cfg.planPlus) return 'plus';
  if (planId && planId === cfg.planPro) return 'pro';
  return null;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies Razorpay Subscriptions standard checkout HMAC signature:
 * HMAC-SHA256(razorpay_payment_id + "|" + razorpay_subscription_id, keySecret)
 */
export function verifyRazorpayCheckoutSignature(params: {
  paymentId: string;
  subscriptionId: string;
  signature: string;
  secret?: string;
}): boolean {
  const secret = (params.secret ?? getRazorpayConfig().keySecret).trim();
  if (!secret || !params.paymentId || !params.subscriptionId || !params.signature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${params.paymentId}|${params.subscriptionId}`)
    .digest('hex');
  return timingSafeEqualHex(expected, params.signature.trim());
}

/**
 * Verifies Razorpay Standard Orders checkout HMAC signature:
 * HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, keySecret)
 */
export function verifyRazorpayOrderSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret?: string;
}): boolean {
  const secret = (params.secret ?? getRazorpayConfig().keySecret).trim();
  if (!secret || !params.orderId || !params.paymentId || !params.signature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');
  return timingSafeEqualHex(expected, params.signature.trim());
}

export const TIER_PRICE_PAISE: Record<'plus' | 'pro', number> = {
  plus: 7900,
  pro: 19900,
};

/**
 * Verifies raw Razorpay webhook body HMAC signature against RAZORPAY_WEBHOOK_SECRET.
 */
export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signature: string;
  webhookSecret?: string;
}): boolean {
  const secret = (params.webhookSecret ?? getRazorpayConfig().webhookSecret).trim();
  if (!secret || !params.rawBody || !params.signature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(params.rawBody)
    .digest('hex');
  return timingSafeEqualHex(expected, params.signature.trim());
}

function getAuthHeader(cfg: RazorpayConfig): string {
  return `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64')}`;
}

export async function razorpayRequest<T = any>(
  path: string,
  init: { method?: 'GET' | 'POST'; body?: Record<string, any> } = {},
): Promise<T> {
  const cfg = getRazorpayConfig();
  if (!cfg.keyId || !cfg.keySecret) {
    throw new Error('Razorpay credentials are not configured.');
  }

  const res = await fetch(`${RAZORPAY_API_BASE}${path}`, {
    method: init.method || 'GET',
    headers: {
      Authorization: getAuthHeader(cfg),
      'Content-Type': 'application/json',
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error?.description || json?.error?.reason || `Razorpay API error (${res.status})`;
    throw new Error(msg);
  }
  return json as T;
}
