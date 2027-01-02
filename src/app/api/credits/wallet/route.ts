import { NextResponse } from 'next/server';
import { requireSupabaseUser } from '@/lib/api-security';
import {
  getCreditsConfig,
  getUserWalletSnapshot,
  setWalletPrivacyPrefs,
} from '@/lib/flow-credits-server';
import { getRazorpayConfig } from '@/lib/razorpay-server';
import { isSanctuaryExemptUser } from '@/lib/founder-auth';
import { computeSanctuaryEntitlement } from '@/lib/sanctuary-entitlement';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireSupabaseUser(req);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const [wallet, config] = await Promise.all([
    getUserWalletSnapshot(auth.user.id),
    getCreditsConfig(),
  ]);
  const rzp = getRazorpayConfig();
  const sanctuary = computeSanctuaryEntitlement({
    userCreatedAt: auth.user.created_at,
    tierId: wallet.tierId,
    subscriptionStatus: wallet.subscription?.status,
    isExempt: isSanctuaryExemptUser(auth.user.email, auth.user.email_confirmed_at),
  });

  return NextResponse.json({
    wallet: {
      ...wallet,
      hasSanctuaryAccess: sanctuary.hasSanctuaryAccess,
      isTrialActive: sanctuary.isTrialActive,
      trialDaysLeft: sanctuary.trialDaysLeft,
    },
    subscription: wallet.subscription || null,
    tiers: config.tiers,
    costs: config.costs,
    paymentsEnabled: rzp.enabled || rzp.ordersEnabled,
    checkoutMode: rzp.checkoutMode,
    paymentMode: rzp.mode,
  });
}

export async function POST(req: Request) {
  const auth = await requireSupabaseUser(req);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json().catch(() => ({}));
  const consent = Boolean(body?.aiImprovementConsent);
  const underageSafe = body?.isUnderageSafe !== false;

  await setWalletPrivacyPrefs(auth.user.id, consent, underageSafe);
  const wallet = await getUserWalletSnapshot(auth.user.id);
  return NextResponse.json({ ok: true, wallet });
}
