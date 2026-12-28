const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export interface SanctuaryEntitlement {
  hasSanctuaryAccess: boolean;
  isTrialActive: boolean;
  trialDaysLeft: number;
  reason: 'paid' | 'trial' | 'expired';
}

const PAID_TIERS = new Set(['plus', 'pro']);
const ACTIVE_SUB_STATUSES = new Set(['active', 'authenticated']);

/**
 * Computes whether a student can use premium Focus Studio realistic scenes
 * (such as the Cozy Rainy Study Window): always true for Flow Plus/Pro or active
 * subscriptions, and free for the first 7 days from account creation.
 */
export function computeSanctuaryEntitlement(params: {
  userCreatedAt?: string | null;
  tierId?: string | null;
  subscriptionStatus?: string | null;
  isExempt?: boolean;
  nowMs?: number;
}): SanctuaryEntitlement {
  const tier = String(params.tierId || 'free').trim().toLowerCase();
  const subStatus = String(params.subscriptionStatus || '').trim().toLowerCase();

  if (params.isExempt || PAID_TIERS.has(tier) || ACTIVE_SUB_STATUSES.has(subStatus)) {
    return {
      hasSanctuaryAccess: true,
      isTrialActive: false,
      trialDaysLeft: 0,
      reason: 'paid',
    };
  }

  const createdMs = params.userCreatedAt ? new Date(params.userCreatedAt).getTime() : NaN;
  if (!Number.isFinite(createdMs)) {
    // Graceful fallback when signup timestamp is unavailable (e.g. guest preview)
    return {
      hasSanctuaryAccess: true,
      isTrialActive: true,
      trialDaysLeft: 7,
      reason: 'trial',
    };
  }

  const now = params.nowMs ?? Date.now();
  const elapsedMs = Math.max(0, now - createdMs);
  if (elapsedMs <= TRIAL_DURATION_MS) {
    const remainingMs = Math.max(0, TRIAL_DURATION_MS - elapsedMs);
    const trialDaysLeft = Math.max(1, Math.min(7, Math.ceil(remainingMs / (24 * 60 * 60 * 1000))));
    return {
      hasSanctuaryAccess: true,
      isTrialActive: true,
      trialDaysLeft,
      reason: 'trial',
    };
  }

  return {
    hasSanctuaryAccess: false,
    isTrialActive: false,
    trialDaysLeft: 0,
    reason: 'expired',
  };
}
