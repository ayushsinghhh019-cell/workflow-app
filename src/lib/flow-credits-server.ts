import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SubscriptionTierConfig {
  id: 'free' | 'plus' | 'pro' | string;
  name: string;
  price_inr: number;
  monthly_credits: number;
  yaar_daily_sessions: number;
  yaar_max_minutes: number;
  features: string[];
}

export interface CreditCostConfig {
  feature: string;
  credits: number;
  estimated_usd: number;
  description: string;
}

export interface SubscriptionSummary {
  tierId: string;
  status: string;
  razorpaySubscriptionId: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface WalletSnapshot {
  userId: string;
  tierId: string;
  tierName: string;
  creditsRemaining: number;
  creditsAllowance: number;
  yaarCallsToday: number;
  yaarDailyLimit: number;
  yaarMaxMinutes: number;
  aiImprovementConsent: boolean;
  isUnderageSafe: boolean;
  schemaReady: boolean;
  subscription?: SubscriptionSummary | null;
}

export const DEFAULT_TIERS: SubscriptionTierConfig[] = [
  {
    id: 'free',
    name: 'Free',
    price_inr: 0,
    monthly_credits: 60,
    yaar_daily_sessions: 3,
    yaar_max_minutes: 5,
    features: [
      'Focus Timer & Garden',
      'Basic Planner & Journal',
      '60 Flow Credits / month',
      'Up to 3 Nova Live calls/day (5m max)',
      'Mistake Vault',
    ],
  },
  {
    id: 'plus',
    name: 'Flow Plus',
    price_inr: 79,
    monthly_credits: 200,
    yaar_daily_sessions: 6,
    yaar_max_minutes: 8,
    features: [
      '200 Flow Credits / month',
      'Up to 6 Nova Live calls/day (8m max)',
      'Detailed AI Mistake Breakdown',
      'AI Study Planner Schedules',
      'Priority Nova Chat & Insights',
    ],
  },
  {
    id: 'pro',
    name: 'Flow Pro',
    price_inr: 199,
    monthly_credits: 600,
    yaar_daily_sessions: 15,
    yaar_max_minutes: 15,
    features: [
      '600 Flow Credits / month',
      'Up to 15 Nova Live calls/day (15m max)',
      'Extended Vision OCR & Coaching',
      'Personalized Learning Roadmaps',
      'Priority Access to New AI Releases',
    ],
  },
];

export const DEFAULT_COSTS: Record<string, CreditCostConfig> = {
  chat_tutor: {
    feature: 'chat_tutor',
    credits: 2,
    estimated_usd: 0.001,
    description: 'Academic AI Tutor doubt reply',
  },
  chat_counselor: {
    feature: 'chat_counselor',
    credits: 2,
    estimated_usd: 0.001,
    description: 'Study Counselor check-in reply',
  },
  generate_plan: {
    feature: 'generate_plan',
    credits: 4,
    estimated_usd: 0.002,
    description: 'AI daily study schedule generation',
  },
  scan_mistake: {
    feature: 'scan_mistake',
    credits: 6,
    estimated_usd: 0.004,
    description: 'Mistake Vault Vision OCR & root-cause scan',
  },
  yaar_start: {
    feature: 'yaar_start',
    credits: 10,
    estimated_usd: 0.005,
    description: 'Nova Live voice session start (includes 1st min)',
  },
  yaar_minute: {
    feature: 'yaar_minute',
    credits: 8,
    estimated_usd: 0.023,
    description: 'Nova Live additional active call minute',
  },
};

const DAILY_SPEND_CAP_USD = Number(process.env.DAILY_AI_SPEND_CAP_USD || '5.0');

// In-memory closed-beta fallback stores (used gracefully if Supabase SQL migration hasn't been applied yet)
const fallbackWallets = new Map<
  string,
  {
    creditsRemaining: number;
    yaarCallsToday: number;
    yaarDate: string;
    activeSessionId: string | null;
    activeExpiresAt: number;
    consent: boolean;
    underageSafe: boolean;
  }
>();
const fallbackLedger = new Map<string, number>();
let cachedConfig: {
  expiresAt: number;
  tiers: SubscriptionTierConfig[];
  costs: Record<string, CreditCostConfig>;
  schemaReady: boolean;
} | null = null;
let dailySpendTracker = { date: '', usd: 0 };

export function invalidateCreditsConfigCache() {
  cachedConfig = null;
}

export function getServiceSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey || serviceKey.length < 20 || url.includes('placeholder')) return null;
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function getIstDateStr(): string {
  return new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
}

function getOrCreateFallbackWallet(userId: string) {
  const today = getIstDateStr();
  let w = fallbackWallets.get(userId);
  if (!w) {
    w = {
      creditsRemaining: 60,
      yaarCallsToday: 0,
      yaarDate: today,
      activeSessionId: null,
      activeExpiresAt: 0,
      consent: false,
      underageSafe: true,
    };
    fallbackWallets.set(userId, w);
  }
  if (w.yaarDate !== today) {
    w.yaarCallsToday = 0;
    w.yaarDate = today;
  }
  return w;
}

export async function getCreditsConfig(): Promise<{
  tiers: SubscriptionTierConfig[];
  costs: Record<string, CreditCostConfig>;
  schemaReady: boolean;
}> {
  const now = Date.now();
  if (cachedConfig && cachedConfig.expiresAt > now) {
    return {
      tiers: cachedConfig.tiers,
      costs: cachedConfig.costs,
      schemaReady: cachedConfig.schemaReady,
    };
  }

  const db = getServiceSupabase();
  if (!db) {
    return { tiers: DEFAULT_TIERS, costs: { ...DEFAULT_COSTS }, schemaReady: false };
  }

  try {
    const [tiersRes, costsRes] = await Promise.all([
      db.from('subscription_tiers').select('*').order('price_inr', { ascending: true }),
      db.from('credit_action_costs').select('*'),
    ]);

    if (tiersRes.error || costsRes.error || !tiersRes.data?.length) {
      return { tiers: DEFAULT_TIERS, costs: { ...DEFAULT_COSTS }, schemaReady: false };
    }

    const tiers: SubscriptionTierConfig[] = tiersRes.data.map((t: any) => ({
      id: t.id,
      name: t.name,
      price_inr: Number(t.price_inr || 0),
      monthly_credits: Number(t.monthly_credits || 60),
      yaar_daily_sessions: Number(t.yaar_daily_sessions || 3),
      yaar_max_minutes: Number(t.yaar_max_minutes || 5),
      features: Array.isArray(t.features) ? t.features : [],
    }));

    const costs: Record<string, CreditCostConfig> = { ...DEFAULT_COSTS };
    for (const c of costsRes.data || []) {
      costs[c.feature] = {
        feature: c.feature,
        credits: Number(c.credits ?? 0),
        estimated_usd: Number(c.estimated_usd ?? 0.001),
        description: String(c.description || ''),
      };
    }

    cachedConfig = { expiresAt: now + 45_000, tiers, costs, schemaReady: true };
    return { tiers, costs, schemaReady: true };
  } catch {
    return { tiers: DEFAULT_TIERS, costs: { ...DEFAULT_COSTS }, schemaReady: false };
  }
}

export async function getUserWalletSnapshot(userId: string): Promise<WalletSnapshot> {
  const { tiers, schemaReady } = await getCreditsConfig();
  const db = getServiceSupabase();

  if (db && schemaReady) {
    try {
      await db
        .from('user_credit_wallets')
        .upsert(
          { user_id: userId, tier_id: 'free', credits_remaining: 60, credits_allowance: 60 },
          { onConflict: 'user_id', ignoreDuplicates: true },
        );

      const { data, error } = await db
        .from('user_credit_wallets')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (data && !error) {
        const tier = tiers.find((t) => t.id === data.tier_id) || tiers[0];
        const today = getIstDateStr();
        const callsToday = data.yaar_calls_date === today ? Number(data.yaar_calls_today || 0) : 0;

        let subscription: SubscriptionSummary | null = null;
        try {
          const { data: subRow } = await db
            .from('user_subscriptions')
            .select('tier_id, status, razorpay_subscription_id, current_period_end, cancel_at_period_end')
            .eq('user_id', userId)
            .in('status', ['active', 'authenticated', 'pending', 'cancelled'])
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          if (subRow) {
            subscription = {
              tierId: String(subRow.tier_id || tier.id),
              status: String(subRow.status || 'active'),
              razorpaySubscriptionId: subRow.razorpay_subscription_id || null,
              currentPeriodEnd: subRow.current_period_end || null,
              cancelAtPeriodEnd: Boolean(subRow.cancel_at_period_end),
            };
          }
        } catch {}

        return {
          userId,
          tierId: tier.id,
          tierName: tier.name,
          creditsRemaining: Number(data.credits_remaining ?? tier.monthly_credits),
          creditsAllowance: Number(data.credits_allowance ?? tier.monthly_credits),
          yaarCallsToday: callsToday,
          yaarDailyLimit: tier.yaar_daily_sessions,
          yaarMaxMinutes: tier.yaar_max_minutes,
          aiImprovementConsent: Boolean(data.ai_improvement_consent),
          isUnderageSafe: data.is_underage_safe !== false,
          schemaReady: true,
          subscription,
        };
      }
    } catch {}
  }

  const fb = getOrCreateFallbackWallet(userId);
  return {
    userId,
    tierId: 'free',
    tierName: 'Free',
    creditsRemaining: fb.creditsRemaining,
    creditsAllowance: 60,
    yaarCallsToday: fb.yaarCallsToday,
    yaarDailyLimit: 3,
    yaarMaxMinutes: 5,
    aiImprovementConsent: fb.consent,
    isUnderageSafe: fb.underageSafe,
    schemaReady: false,
  };
}

export async function consumeFlowCredits(params: {
  userId: string;
  requestId: string;
  feature: string;
  units?: number;
  latencyMs?: number;
  modelUsed?: string;
}): Promise<{
  ok: boolean;
  status: number;
  creditsRemaining: number;
  creditsSpent: number;
  tierId: string;
  error?: string;
}> {
  const { costs, schemaReady } = await getCreditsConfig();
  const costCfg = costs[params.feature] || { credits: 2, estimated_usd: 0.001 };
  const units = Math.max(1, Math.trunc(params.units ?? 1));
  const totalCredits = costCfg.credits * units;
  const totalUsd = Number((costCfg.estimated_usd * units).toFixed(6));

  // Global daily spend emergency fuse
  const today = getIstDateStr();
  if (dailySpendTracker.date !== today) {
    dailySpendTracker = { date: today, usd: 0 };
  }
  if (dailySpendTracker.usd >= DAILY_SPEND_CAP_USD) {
    return {
      ok: false,
      status: 503,
      creditsRemaining: 0,
      creditsSpent: 0,
      tierId: 'free',
      error: 'Daily AI capacity safety limit reached. Try again later.',
    };
  }
  dailySpendTracker.usd += totalUsd;

  const db = getServiceSupabase();
  if (!db) {
    if (process.env.NODE_ENV === 'production') {
      return {
        ok: false,
        status: 503,
        creditsRemaining: 0,
        creditsSpent: 0,
        tierId: 'free',
        error: 'Billing & Flow Credit service is not configured on this server.',
      };
    }
  }
  if (db && schemaReady) {
    try {
      const { data, error } = await db.rpc('consume_flow_credits', {
        p_user_id: params.userId,
        p_request_id: params.requestId,
        p_feature: params.feature,
        p_credits: totalCredits,
        p_estimated_usd: totalUsd,
        p_latency_ms: params.latencyMs ?? null,
        p_model_used: params.modelUsed ?? null,
      });

      if (!error && Array.isArray(data) && data[0]) {
        const row = data[0];
        if (!row.ok) {
          return {
            ok: false,
            status: 402,
            creditsRemaining: Number(row.credits_remaining ?? 0),
            creditsSpent: 0,
            tierId: String(row.tier_id || 'free'),
            error: `Insufficient Flow Credits (${row.credits_remaining ?? 0} FC left, needs ${totalCredits} FC).`,
          };
        }
        return {
          ok: true,
          status: 200,
          creditsRemaining: Number(row.credits_remaining ?? 0),
          creditsSpent: row.already_processed ? 0 : totalCredits,
          tierId: String(row.tier_id || 'free'),
        };
      }
      if (error && process.env.NODE_ENV === 'production') {
        console.error('[Credits RPC Error]:', error.message);
        return {
          ok: false,
          status: 503,
          creditsRemaining: 0,
          creditsSpent: 0,
          tierId: 'free',
          error: 'Credit verification temporarily unavailable. Please retry.',
        };
      }
    } catch (err) {
      if (process.env.NODE_ENV === 'production') {
        console.error('[Credits RPC Exception]:', err instanceof Error ? err.message : err);
        return {
          ok: false,
          status: 503,
          creditsRemaining: 0,
          creditsSpent: 0,
          tierId: 'free',
          error: 'Credit verification temporarily unavailable. Please retry.',
        };
      }
    }
  }

  // Fallback atomic in-memory idempotent check
  if (fallbackLedger.has(params.requestId)) {
    const w = getOrCreateFallbackWallet(params.userId);
    return { ok: true, status: 200, creditsRemaining: w.creditsRemaining, creditsSpent: 0, tierId: 'free' };
  }
  const fb = getOrCreateFallbackWallet(params.userId);
  if (fb.creditsRemaining < totalCredits) {
    return {
      ok: false,
      status: 402,
      creditsRemaining: fb.creditsRemaining,
      creditsSpent: 0,
      tierId: 'free',
      error: `Insufficient Flow Credits (${fb.creditsRemaining} FC left, needs ${totalCredits} FC).`,
    };
  }
  fb.creditsRemaining -= totalCredits;
  fallbackLedger.set(params.requestId, totalCredits);
  return {
    ok: true,
    status: 200,
    creditsRemaining: fb.creditsRemaining,
    creditsSpent: totalCredits,
    tierId: 'free',
  };
}

/**
 * Atomically refunds Flow Credits when an upstream AI call fails completely
 * before delivering a model response (idempotent via refund_<requestId>).
 */
export async function refundFlowCredits(params: {
  userId: string;
  requestId: string;
  feature: string;
  credits: number;
}): Promise<number | null> {
  const refundAmount = Math.max(0, Math.trunc(params.credits || 0));
  if (refundAmount <= 0) return null;

  const { costs, schemaReady } = await getCreditsConfig();
  const costCfg = costs[params.feature] || { estimated_usd: 0.001 };
  const refundKey = `refund_${params.requestId}`;

  const today = getIstDateStr();
  if (dailySpendTracker.date === today) {
    dailySpendTracker.usd = Math.max(0, Number((dailySpendTracker.usd - costCfg.estimated_usd).toFixed(6)));
  }

  const db = getServiceSupabase();
  if (!db && process.env.NODE_ENV === 'production') {
    return null;
  }
  if (db && schemaReady) {
    try {
      const { data, error } = await db.rpc('refund_flow_credits', {
        p_user_id: params.userId,
        p_request_id: refundKey,
        p_feature: `${params.feature}_refund`,
        p_credits: refundAmount,
      });
      if (!error && Array.isArray(data) && data[0] && data[0].ok) {
        return Number(data[0].credits_remaining ?? 0);
      }

      // Safe idempotent service_role fallback when refund_flow_credits SQL RPC isn't migrated yet
      const { data: walletRow } = await db
        .from('user_credit_wallets')
        .select('credits_remaining')
        .eq('user_id', params.userId)
        .maybeSingle();

      if (walletRow) {
        const nextBalance = Number(walletRow.credits_remaining || 0) + refundAmount;
        const { error: ledgerErr } = await db.from('credit_ledger').insert({
          request_id: refundKey,
          user_id: params.userId,
          feature: `${params.feature}_refund`,
          credits_delta: refundAmount,
          balance_after: nextBalance,
          estimated_usd: 0,
        });
        if (!ledgerErr) {
          await db
            .from('user_credit_wallets')
            .update({ credits_remaining: nextBalance, updated_at: new Date().toISOString() })
            .eq('user_id', params.userId);
          return nextBalance;
        }
        return Number(walletRow.credits_remaining || 0);
      }
    } catch (err) {
      console.warn('[Credits Refund Note]:', err instanceof Error ? err.message : err);
    }
    if (process.env.NODE_ENV === 'production') {
      return null;
    }
  }

  if (fallbackLedger.has(refundKey)) {
    return getOrCreateFallbackWallet(params.userId).creditsRemaining;
  }
  const fb = getOrCreateFallbackWallet(params.userId);
  fb.creditsRemaining += refundAmount;
  fallbackLedger.set(refundKey, -refundAmount);
  return fb.creditsRemaining;
}

export async function acquireYaarSlot(userId: string, sessionId: string) {
  const { schemaReady, tiers } = await getCreditsConfig();
  const db = getServiceSupabase();

  if (!db && process.env.NODE_ENV === 'production') {
    return {
      ok: false,
      callsToday: 0,
      dailyLimit: 0,
      maxMinutes: 0,
      creditsRemaining: 0,
      reason: 'Nova Live voice service is not configured on this server.',
    };
  }

  if (db && schemaReady) {
    try {
      const { data, error } = await db.rpc('acquire_yaar_session_slot', {
        p_user_id: userId,
        p_session_id: sessionId,
        p_max_seconds: null,
      });
      if (!error && Array.isArray(data) && data[0]) {
        const r = data[0];
        return {
          ok: Boolean(r.ok),
          callsToday: Number(r.calls_today || 0),
          dailyLimit: Number(r.daily_limit || 3),
          maxMinutes: Number(r.max_minutes || 5),
          creditsRemaining: Number(r.credits_remaining || 0),
          reason: String(r.reason || ''),
        };
      }
    } catch {}
  }

  const fb = getOrCreateFallbackWallet(userId);
  const now = Date.now();
  const freeTier = tiers[0];
  if (fb.activeSessionId && fb.activeExpiresAt > now) {
    return {
      ok: false,
      callsToday: fb.yaarCallsToday,
      dailyLimit: freeTier.yaar_daily_sessions,
      maxMinutes: freeTier.yaar_max_minutes,
      creditsRemaining: fb.creditsRemaining,
      reason: 'Another StudyFlow Yaar call is already active. End it first.',
    };
  }
  if (fb.yaarCallsToday >= freeTier.yaar_daily_sessions) {
    return {
      ok: false,
      callsToday: fb.yaarCallsToday,
      dailyLimit: freeTier.yaar_daily_sessions,
      maxMinutes: freeTier.yaar_max_minutes,
      creditsRemaining: fb.creditsRemaining,
      reason: `Daily limit reached (${freeTier.yaar_daily_sessions}/${freeTier.yaar_daily_sessions} calls today).`,
    };
  }

  fb.yaarCallsToday += 1;
  fb.activeSessionId = sessionId;
  fb.activeExpiresAt = now + (freeTier.yaar_max_minutes * 60 + 30) * 1000;
  return {
    ok: true,
    callsToday: fb.yaarCallsToday,
    dailyLimit: freeTier.yaar_daily_sessions,
    maxMinutes: freeTier.yaar_max_minutes,
    creditsRemaining: fb.creditsRemaining,
    reason: 'OK',
  };
}

export async function releaseYaarSlot(userId: string, sessionId: string): Promise<{
  elapsedSeconds: number | null;
  maxMinutes: number;
}> {
  const db = getServiceSupabase();
  let serverElapsed: number | null = null;
  let maxMinutes = 5;

  if (db) {
    try {
      const { data, error } = await db.rpc('close_yaar_session_slot', {
        p_user_id: userId,
        p_session_id: sessionId,
      });
      if (!error && Array.isArray(data) && data[0]?.closed) {
        serverElapsed = Number(data[0].elapsed_seconds ?? 0);
        maxMinutes = Number(data[0].max_minutes ?? 5);
      } else {
        await db
          .from('user_credit_wallets')
          .update({
            active_yaar_session_id: null,
            active_yaar_started_at: null,
            active_yaar_expires_at: null,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', userId)
          .eq('active_yaar_session_id', sessionId);
      }
    } catch {}
  }
  const fb = fallbackWallets.get(userId);
  if (fb && fb.activeSessionId === sessionId) {
    fb.activeSessionId = null;
    fb.activeExpiresAt = 0;
  }
  return { elapsedSeconds: serverElapsed, maxMinutes };
}

export async function setWalletPrivacyPrefs(
  userId: string,
  consent: boolean,
  isUnderageSafe: boolean,
) {
  const db = getServiceSupabase();
  const fb = getOrCreateFallbackWallet(userId);
  fb.consent = consent;
  fb.underageSafe = isUnderageSafe;

  if (db) {
    await db
      .from('user_credit_wallets')
      .upsert(
        {
          user_id: userId,
          ai_improvement_consent: consent,
          is_underage_safe: isUnderageSafe,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      )
      .then(() => null, () => null);
  }
}

/**
 * Applies subscription lifecycle state atomically via Postgres RPC so wallets,
 * subscriptions, and positive credit ledger cycles remain consistent.
 */
export async function syncSubscriptionState(params: {
  userId: string;
  tierId: string;
  subscriptionId: string;
  planId: string;
  status: string;
  periodStartIso?: string | null;
  periodEndIso?: string | null;
  cancelAtPeriodEnd?: boolean;
  creditGrantRequestId?: string | null;
  grantMonthlyCredits?: boolean;
  isRenewal?: boolean;
}) {
  const db = getServiceSupabase();
  if (!db) {
    throw new Error('Billing database connection is not configured.');
  }
  const { data, error } = await db.rpc('apply_subscription_state', {
    p_user_id: params.userId,
    p_tier_id: params.tierId,
    p_subscription_id: params.subscriptionId,
    p_plan_id: params.planId,
    p_status: params.status,
    p_period_start: params.periodStartIso ?? null,
    p_period_end: params.periodEndIso ?? null,
    p_cancel_at_period_end: Boolean(params.cancelAtPeriodEnd),
    p_credit_grant_request_id: params.creditGrantRequestId ?? null,
    p_grant_monthly_credits: Boolean(params.grantMonthlyCredits),
    p_is_renewal: Boolean(params.isRenewal),
  });
  if (error) {
    throw new Error(error.message || 'Failed to sync subscription state.');
  }
  invalidateCreditsConfigCache();
  return Array.isArray(data) && data[0] ? data[0] : null;
}

/**
 * Strips emails, phone numbers, URLs, and long numeric identifiers before storing
 * any user-consented evaluation text.
 */
export function sanitizeForDataset(raw: string, maxLen = 400): string {
  return String(raw || '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/https?:\/\/\S+/gi, '[link]')
    .replace(/\b(?:\+?\d[\d\s-]{7,}\d)\b/g, '[number]')
    .trim()
    .slice(0, maxLen);
}
