import { create } from 'zustand';
import { getAuthedJsonHeaders } from '@/lib/auth-headers';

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
  tiers: TierInfo[];
  costs: Record<string, FeatureCostInfo>;
  loading: boolean;
  paymentsEnabled: boolean;
  refreshWallet: () => Promise<void>;
  applyCreditBalance: (remaining: number) => void;
  resetWallet: () => void;
}

export const useCreditsStore = create<CreditsState>((set, get) => ({
  wallet: null,
  tiers: [],
  costs: {},
  loading: false,
  paymentsEnabled: false,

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
        tiers: Array.isArray(data.tiers) ? data.tiers : [],
        costs: data.costs || {},
        paymentsEnabled: Boolean(data.paymentsEnabled),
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

  resetWallet: () => set({ wallet: null, tiers: [], costs: {}, loading: false }),
}));
