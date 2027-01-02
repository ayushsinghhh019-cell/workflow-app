import { create } from 'zustand';
import { getAuthedJsonHeaders } from '@/lib/auth-headers';

export interface SubscriptionInfo {
  tierId: string;
  status: string;
  razorpaySubscriptionId: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface WalletInfo {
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
  hasSanctuaryAccess?: boolean;
  isTrialActive?: boolean;
  trialDaysLeft?: number;
  subscription?: SubscriptionInfo | null;
}

export interface TierInfo {
  id: string;
  name: string;
  price_inr: number;
  monthly_credits: number;
  yaar_daily_sessions: number;
  yaar_max_minutes: number;
  features: string[];
}

export interface FeatureCostInfo {
  feature: string;
  credits: number;
  description: string;
}

interface CreditsState {
  wallet: WalletInfo | null;
  subscription: SubscriptionInfo | null;
  tiers: TierInfo[];
  costs: Record<string, FeatureCostInfo>;
  loading: boolean;
  paymentsEnabled: boolean;
  checkoutMode: 'subscription' | 'order' | 'disabled';
  paymentMode: 'test' | 'live';
  billingModalOpen: boolean;
  setBillingModalOpen: (open: boolean) => void;
  refreshWallet: () => Promise<void>;
  applyCreditBalance: (remaining: number) => void;
  resetWallet: () => void;
}

export const useCreditsStore = create<CreditsState>((set, get) => ({
  wallet: null,
  subscription: null,
  tiers: [],
  costs: {},
  loading: false,
  paymentsEnabled: false,
  checkoutMode: 'disabled',
  paymentMode: 'test',
  billingModalOpen: false,

  setBillingModalOpen: (open: boolean) => set({ billingModalOpen: open }),

  refreshWallet: async () => {
    set({ loading: true });
    try {
      const headers = await getAuthedJsonHeaders();
      if (!headers.Authorization) {
        set({ loading: false });
        return;
      }
      const res = await fetch('/api/credits/wallet', { headers, cache: 'no-store' });
      if (!res.ok) {
        set({ loading: false });
        return;
      }
      const data = await res.json();
      set({
        wallet: data.wallet || null,
        subscription: data.subscription || data.wallet?.subscription || null,
        tiers: Array.isArray(data.tiers) ? data.tiers : [],
        costs: data.costs || {},
        paymentsEnabled: Boolean(data.paymentsEnabled),
        checkoutMode:
          data.checkoutMode === 'subscription' || data.checkoutMode === 'order'
            ? data.checkoutMode
            : 'disabled',
        paymentMode: data.paymentMode === 'live' ? 'live' : 'test',
        loading: false,
      });
    } catch {
      set({ loading: false });
    }
  },

  applyCreditBalance: (remaining: number) => {
    const cur = get().wallet;
    if (!cur || !Number.isFinite(remaining)) return;
    set({ wallet: { ...cur, creditsRemaining: Math.max(0, Math.trunc(remaining)) } });
  },

  resetWallet: () =>
    set({
      wallet: null,
      subscription: null,
      loading: false,
      billingModalOpen: false,
    }),
}));
