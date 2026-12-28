import { create } from 'zustand';

// ── Types ─────────────────────────────────────────────────────────────────────
export interface StreakMilestone {
  days: number;
  label: string;
  xpReward: number;
  icon: string;
  achieved: boolean;
}

interface StreakState {
  userId: string | null;
  currentStreak: number;
  longestStreak: number;
  lastStudyDate: string | null;   // 'YYYY-MM-DD'
  freezeTokens: number;            // max 2
  milestones: StreakMilestone[];
  streakBroken: boolean;           // true for one session after a break
  todayStudied: boolean;           // already logged today?

  // Actions
  recordStudySession: () => { milestoneUnlocked: StreakMilestone | null; streakBroken: boolean; xpEarned: number };
  useFreezeToken: () => boolean;
  clearStreakBroken: () => void;
  _load: (userId?: string | null) => void;
  reset: () => void;
}

const STORAGE_KEY_PREFIX = 'workflow_streak_v1';

function getStreakStorageKey(userId?: string | null): string {
  return userId ? `${STORAGE_KEY_PREFIX}_${userId}` : STORAGE_KEY_PREFIX;
}

const DEFAULT_MILESTONES: StreakMilestone[] = [
  { days: 3,  label: '3-Day Spark',    xpReward: 30,  icon: '⚡', achieved: false },
  { days: 7,  label: 'Week Warrior',   xpReward: 70,  icon: '🔥', achieved: false },
  { days: 14, label: 'Fortnight Fire', xpReward: 150, icon: '🌟', achieved: false },
  { days: 30, label: 'Month Master',   xpReward: 400, icon: '👑', achieved: false },
  { days: 60, label: 'Legendary',      xpReward: 900, icon: '🏆', achieved: false },
];

function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getYesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function loadFromStorage(userId?: string | null) {
  try {
    const key = getStreakStorageKey(userId);
    const raw = localStorage.getItem(key) ?? (userId ? localStorage.getItem(STORAGE_KEY_PREFIX) : null);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveToStorage(data: object, userId?: string | null) {
  try {
    localStorage.setItem(getStreakStorageKey(userId), JSON.stringify(data));
  } catch { /* quota */ }
}

export const useStreakStore = create<StreakState>((set, get) => ({
  userId: null,
  currentStreak: 0,
  longestStreak: 0,
  lastStudyDate: null,
  freezeTokens: 1,         // everyone starts with 1 free freeze
  milestones: DEFAULT_MILESTONES,
  streakBroken: false,
  todayStudied: false,

  _load: (explicitUserId) => {
    const targetUserId = explicitUserId !== undefined ? explicitUserId : get().userId;
    const saved = loadFromStorage(targetUserId);
    if (!saved) {
      set({
        userId: targetUserId || null,
        currentStreak: 0,
        longestStreak: 0,
        lastStudyDate: null,
        freezeTokens: 1,
        milestones: DEFAULT_MILESTONES,
        streakBroken: false,
        todayStudied: false,
      });
      return;
    }

    const today = getTodayStr();
    const yesterday = getYesterdayStr();
    let { currentStreak, longestStreak, lastStudyDate, freezeTokens, milestones, todayStudied } = saved;

    // Check if streak is broken
    let streakBroken = false;
    if (lastStudyDate && lastStudyDate !== today && lastStudyDate !== yesterday) {
      // Missed at least one day — can we use a freeze token?
      if (freezeTokens > 0) {
        // Auto-use freeze to protect streak (only if streak > 0)
        if (currentStreak > 0) {
          freezeTokens = Math.max(0, freezeTokens - 1);
          // Streak survives
        }
      } else {
        // Streak broken
        streakBroken = true;
        currentStreak = 0;
      }
    }

    // If we already studied today, mark it
    if (lastStudyDate === today) {
      todayStudied = true;
    } else {
      todayStudied = false;
    }

    const mergedMilestones = (DEFAULT_MILESTONES).map(def => {
      const saved_m = (milestones || []).find((m: StreakMilestone) => m.days === def.days);
      return saved_m ? { ...def, achieved: saved_m.achieved } : def;
    });

    set({
      userId: targetUserId || null,
      currentStreak: currentStreak || 0,
      longestStreak: longestStreak || 0,
      lastStudyDate: lastStudyDate || null,
      freezeTokens: freezeTokens ?? 1,
      milestones: mergedMilestones,
      streakBroken,
      todayStudied,
    });
  },

  recordStudySession: () => {
    const state = get();
    const today = getTodayStr();
    const yesterday = getYesterdayStr();

    // Already recorded today — no-op
    if (state.lastStudyDate === today) {
      return { milestoneUnlocked: null, streakBroken: false, xpEarned: 0 };
    }

    let newStreak = 1;
    let wasStreakBroken = false;
    let xpEarned = 0;

    if (state.lastStudyDate === yesterday) {
      // Consecutive — streak continues
      newStreak = state.currentStreak + 1;
    } else if (state.lastStudyDate !== null) {
      // Gap detected
      wasStreakBroken = true;
      newStreak = 1;
    }

    const newLongest = Math.max(newStreak, state.longestStreak);

    // Check for milestone unlocks
    let milestoneUnlocked: StreakMilestone | null = null;
    const updatedMilestones = state.milestones.map(m => {
      if (!m.achieved && newStreak >= m.days) {
        milestoneUnlocked = { ...m, achieved: true };
        xpEarned += m.xpReward;
        return { ...m, achieved: true };
      }
      return m;
    });

    // Earn a freeze token every 7 days (max 2)
    const newFreezeTokens = newStreak % 7 === 0 && newStreak > 0
      ? Math.min(2, state.freezeTokens + 1)
      : state.freezeTokens;

    const nextState = {
      currentStreak: newStreak,
      longestStreak: newLongest,
      lastStudyDate: today,
      freezeTokens: newFreezeTokens,
      milestones: updatedMilestones,
      streakBroken: wasStreakBroken,
      todayStudied: true,
    };

    set(nextState);

    saveToStorage({
      currentStreak: newStreak,
      longestStreak: newLongest,
      lastStudyDate: today,
      freezeTokens: newFreezeTokens,
      milestones: updatedMilestones,
      todayStudied: true,
    }, state.userId);

    return { milestoneUnlocked, streakBroken: wasStreakBroken, xpEarned };
  },

  useFreezeToken: () => {
    const { freezeTokens, userId } = get();
    if (freezeTokens <= 0) return false;
    const next = freezeTokens - 1;
    set({ freezeTokens: next });
    saveToStorage({ ...loadFromStorage(userId), freezeTokens: next }, userId);
    return true;
  },

  clearStreakBroken: () => set({ streakBroken: false }),

  reset: () =>
    set({
      userId: null,
      currentStreak: 0,
      longestStreak: 0,
      lastStudyDate: null,
      freezeTokens: 1,
      milestones: DEFAULT_MILESTONES,
      streakBroken: false,
      todayStudied: false,
    }),
}));
