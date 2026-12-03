import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import { useStreakStore } from '@/store/useStreakStore';
import { sendNotification } from '@/lib/notifications';
import { soundscapeEngine } from '@/lib/soundscape';

export type TimerMode = 'focus' | 'break' | 'stopwatch';
export type AtmosphereId = 'emerald' | 'amber' | 'cobalt' | 'daylight';

export interface SessionDebrief {
  subject: string;
  topic: string;
  minutes: number;
  xpEarned: number;
  retentionScore: number;
  atmosphere: AtmosphereId;
  soundscape: string | null;
  timestamp: string;
}

export interface GrownTreeEntry {
  id: string;
  subject: string;
  topic: string;
  minutes: number;
  atmosphere: AtmosphereId;
  retentionScore: number;
  completedAt: string;
}

const GARDEN_KEY = 'workflow_focus_garden_v1';
const DEFAULT_SPOTIFY = 'https://open.spotify.com/embed/playlist/0vvXsWCC9xrXsKd4FyS8kM'; // Lofi Girl Beats

function readLocal(key: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function loadGarden(): GrownTreeEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(GARDEN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface TimerState {
  user: any | null;
  xp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  mode: TimerMode;
  initialTime: number;
  timeLeft: number;
  elapsedSeconds: number;
  isActive: boolean;
  selectedSubject: string;
  topic: string;
  atmosphere: AtmosphereId;
  activeSound: string | null;
  volume: number;
  spotifyOpen: boolean;
  spotifyUrl: string;
  zenMode: boolean;
  penalties: number;
  notification: { message: string; subtext?: string; type: 'success' | 'warning' | 'error'; id: number } | null;
  lastSessionSummary: SessionDebrief | null;
  focusGarden: GrownTreeEntry[];

  // Actions
  setUser: (user: any) => void;
  showNotification: (message: string, subtext?: string, type?: 'success' | 'warning' | 'error') => void;
  clearNotification: () => void;
  toggleTimer: () => void;
  toggleZenMode: () => void;
  setZenMode: (enabled: boolean) => void;
  addPenalty: () => void;
  resetTimer: () => void;
  setMode: (mode: TimerMode) => void;
  setPreset: (mins: number) => void;
  setSubject: (subject: string) => void;
  setTopic: (topic: string) => void;
  setAtmosphere: (atmosphere: AtmosphereId) => void;
  setSound: (soundId: string | null) => void;
  setVolume: (volume: number) => void;
  setSpotifyOpen: (open: boolean) => void;
  setSpotifyUrl: (url: string) => void;
  clearLastSessionSummary: () => void;
  hydrateSettings: () => void;
  tick: () => void;
  finishTimer: (customMinutes?: number) => Promise<void>;
  finishEarly: () => Promise<void>;
  fetchProfile: () => Promise<void>;
  updateXP: (gainedXP: number) => Promise<boolean>;
  updateStreak: () => Promise<void>;
}

export const useTimerStore = create<TimerState>((set, get) => ({
  user: null,
  xp: 0,
  level: 1,
  currentStreak: 0,
  longestStreak: 0,
  mode: 'focus',
  initialTime: 25 * 60,
  timeLeft: 25 * 60,
  elapsedSeconds: 0,
  isActive: false,
  selectedSubject: 'Physics',
  topic: '',
  atmosphere: 'emerald',
  activeSound: null,
  volume: 0.45,
  spotifyOpen: false,
  spotifyUrl: DEFAULT_SPOTIFY,
  zenMode: false,
  penalties: 0,
  notification: null,
  lastSessionSummary: null,
  focusGarden: [],

  hydrateSettings: () => {
    const rawAtmos = readLocal('workflow_atmosphere', 'emerald');
    const mapped = rawAtmos === 'crimson' ? 'amber' : rawAtmos;
    const validAtmos: AtmosphereId = ['emerald', 'amber', 'cobalt', 'daylight'].includes(mapped)
      ? (mapped as AtmosphereId)
      : 'emerald';
    const savedTopic = readLocal('workflow_topic', '');
    const savedVol = Number(readLocal('workflow_volume', '0.45'));
    const savedSpotify = readLocal('workflow_spotify_url', DEFAULT_SPOTIFY);
    set({
      atmosphere: validAtmos,
      topic: savedTopic,
      volume: Number.isFinite(savedVol) ? Math.max(0, Math.min(1, savedVol)) : 0.45,
      spotifyUrl: savedSpotify || DEFAULT_SPOTIFY,
      focusGarden: loadGarden(),
    });
  },

  setUser: (user: any) => {
    set({ user });
    if (user) {
      get().fetchProfile();
      get().hydrateSettings();
    }
  },

  showNotification: (message, subtext, type = 'success') => {
    const id = Date.now();
    set({ notification: { message, subtext, type, id } });
    setTimeout(() => {
      set((state) => (state.notification?.id === id ? { notification: null } : state));
    }, 4000);
  },

  clearNotification: () => set({ notification: null }),

  toggleTimer: () => set((state) => ({ isActive: !state.isActive })),
  toggleZenMode: () => set((state) => ({ zenMode: !state.zenMode })),
  setZenMode: (enabled: boolean) => set({ zenMode: enabled }),
  addPenalty: () => set((state) => ({ penalties: state.penalties + 1 })),

  resetTimer: () =>
    set((state) => ({
      isActive: false,
      timeLeft: state.mode === 'stopwatch' ? 0 : state.initialTime,
      elapsedSeconds: 0,
      penalties: 0,
    })),

  setMode: (mode: TimerMode) => {
    const defaultMins = mode === 'break' ? 5 : mode === 'focus' ? 25 : 0;
    set({
      mode,
      isActive: false,
      initialTime: defaultMins * 60,
      timeLeft: defaultMins * 60,
      elapsedSeconds: 0,
      penalties: 0,
    });
  },

  setPreset: (mins: number) =>
    set({
      mode: mins <= 15 && mins === 5 ? 'break' : 'focus',
      isActive: false,
      initialTime: mins * 60,
      timeLeft: mins * 60,
      elapsedSeconds: 0,
    }),

  setSubject: (subject: string) => set({ selectedSubject: subject }),

  setTopic: (topic: string) => {
    writeLocal('workflow_topic', topic);
    set({ topic });
  },

  setAtmosphere: (atmosphere: AtmosphereId) => {
    writeLocal('workflow_atmosphere', atmosphere);
    set({ atmosphere });
  },

  setSound: (soundId: string | null) => set({ activeSound: soundId }),

  setVolume: (volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    writeLocal('workflow_volume', String(clamped));
    soundscapeEngine.setVolume(clamped);
    set({ volume: clamped });
  },

  setSpotifyOpen: (open: boolean) => set({ spotifyOpen: open }),

  setSpotifyUrl: (url: string) => {
    writeLocal('workflow_spotify_url', url);
    set({ spotifyUrl: url });
  },

  clearLastSessionSummary: () => set({ lastSessionSummary: null }),

  tick: () => {
    const state = get();
    if (state.mode === 'stopwatch') {
      set({
        elapsedSeconds: state.elapsedSeconds + 1,
        timeLeft: state.elapsedSeconds + 1,
      });
      return;
    }

    if (state.timeLeft <= 1) {
      set({
        timeLeft: 0,
        elapsedSeconds: state.initialTime,
      });
      get().finishTimer();
      return;
    }

    set({
      timeLeft: state.timeLeft - 1,
      elapsedSeconds: state.elapsedSeconds + 1,
    });
  },

  finishEarly: async () => {
    const state = get();
    const minsStudied = Math.max(1, Math.round(state.elapsedSeconds / 60));
    if (state.mode === 'break') {
      get().resetTimer();
      return;
    }
    await get().finishTimer(minsStudied);
  },

  finishTimer: async (customMinutes?: number) => {
    const state = get();
    set({ isActive: false });

    soundscapeEngine.playCompletionChime();

    // Break sessions don't log study XP or plant trees
    if (state.mode === 'break') {
      get().showNotification('Break Complete', 'Ready for your next focus block!', 'success');
      sendNotification({
        title: 'Break Complete',
        body: 'Refreshed and ready — start your next Focus block!',
        tag: 'wf_timer_done',
        renotify: true,
      });
      set({ timeLeft: state.initialTime, elapsedSeconds: 0 });
      return;
    }

    const durationMinutes =
      typeof customMinutes === 'number'
        ? Math.max(1, customMinutes)
        : state.mode === 'stopwatch'
        ? Math.max(1, Math.round(state.elapsedSeconds / 60))
        : Math.max(1, Math.round(state.initialTime / 60));

    const penaltyCount = state.penalties;
    const baseXP = durationMinutes;
    const penaltyXP = penaltyCount * 5;
    const earnedXP = Math.max(0, baseXP - penaltyXP);
    const retentionScore = Math.max(25, Math.min(100, 100 - penaltyCount * 15));

    const debrief: SessionDebrief = {
      subject: state.selectedSubject,
      topic: state.topic.trim(),
      minutes: durationMinutes,
      xpEarned: earnedXP,
      retentionScore,
      atmosphere: state.atmosphere,
      soundscape: state.activeSound,
      timestamp: new Date().toISOString(),
    };

    // Plant completed tree in Focus Garden
    const newTree: GrownTreeEntry = {
      id: `tree_${Date.now()}`,
      subject: state.selectedSubject,
      topic: state.topic.trim() || 'Focused Study',
      minutes: durationMinutes,
      atmosphere: state.atmosphere,
      retentionScore,
      completedAt: new Date().toISOString(),
    };
    const updatedGarden = [newTree, ...state.focusGarden].slice(0, 50);
    writeLocal(GARDEN_KEY, JSON.stringify(updatedGarden));
    set({
      lastSessionSummary: debrief,
      focusGarden: updatedGarden,
      elapsedSeconds: 0,
      timeLeft: state.mode === 'stopwatch' ? 0 : state.initialTime,
      penalties: 0,
    });

    if (!state.user) {
      return;
    }

    if (earnedXP > 0) {
      get().updateXP(earnedXP);
      get().showNotification('Tree Grown & Session Complete!', `+${earnedXP} XP · ${retentionScore}% Focus Retention`, 'success');
      sendNotification({
        title: 'Focus Session Complete!',
        body: `+${earnedXP} XP earned (${state.selectedSubject}${state.topic ? ` · ${state.topic}` : ''})`,
        tag: 'wf_timer_done',
        renotify: true,
      });
    } else {
      get().showNotification('Session Saved', 'No XP earned due to Zen Lock distractions.', 'warning');
      sendNotification({
        title: 'Session Saved',
        body: 'No XP earned due to Zen Lock distractions.',
        tag: 'wf_timer_done',
      });
    }
    get().updateStreak();

    const streakResult = useStreakStore.getState().recordStudySession();
    if (streakResult.milestoneUnlocked) {
      const m = streakResult.milestoneUnlocked;
      setTimeout(() => {
        get().showNotification(
          `${m.icon} ${m.label} Unlocked!`,
          `${m.days}-day streak milestone — +${m.xpReward} XP Bonus!`,
          'success'
        );
      }, 1500);
    } else if (streakResult.streakBroken) {
      setTimeout(() => {
        get().showNotification('Streak Reset', 'You missed a day. Build it back today!', 'warning');
      }, 1200);
    }

    // Background sync to Supabase
    if (state.user && !state.user.id.startsWith('guest-')) {
      try {
        const cleanTopic = state.topic.trim();
        const sessionTag = cleanTopic ? `Focus · ${cleanTopic.slice(0, 60)}` : 'Focus';
        await supabase.from('study_sessions').insert([
          {
            user_id: state.user.id,
            subject: state.selectedSubject,
            duration_minutes: durationMinutes,
            session_type: sessionTag,
          },
        ]);
      } catch (err) {
        console.warn('Background Supabase session sync note:', err);
      }
    }
  },

  fetchProfile: async () => {
    const user = get().user;
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('xp, level, current_streak, longest_streak, last_study_date')
        .eq('id', user.id)
        .maybeSingle();

      if (data && !error) {
        let streak = data.current_streak || 0;
        if (data.last_study_date) {
          const lastStudy = new Date(data.last_study_date);
          const today = new Date();
          const diffDays = Math.floor((today.getTime() - lastStudy.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays > 1) streak = 0;
        }
        set({
          xp: data.xp || 0,
          level: data.level || 1,
          currentStreak: streak,
          longestStreak: data.longest_streak || 0,
        });
      }
    } catch (err) {
      console.error('Failed to fetch profile:', err);
    }
  },

  updateXP: async (gainedXP: number) => {
    const { user, xp, level } = get();
    if (!user) return false;
    const newXP = xp + gainedXP;
    const newLevel = Math.floor(newXP / 100) + 1;
    const leveledUp = newLevel > level;
    set({ xp: newXP, level: newLevel });

    try {
      await supabase.from('user_profiles').update({ xp: newXP, level: newLevel }).eq('id', user.id);
    } catch (err) {
      console.error('Failed to update XP:', err);
    }
    return leveledUp;
  },

  updateStreak: async () => {
    const { user, longestStreak } = get();
    if (!user) return;
    const today = new Date().toISOString().split('T')[0];

    try {
      const { data } = await supabase
        .from('user_profiles')
        .select('last_study_date, current_streak')
        .eq('id', user.id)
        .maybeSingle();

      let newStreak = 1;
      if (data?.last_study_date) {
        if (data.last_study_date === today) return;
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];
        if (data.last_study_date === yesterdayStr) {
          newStreak = (data.current_streak || 0) + 1;
        }
      }

      const newLongest = Math.max(newStreak, longestStreak);
      set({ currentStreak: newStreak, longestStreak: newLongest });

      await supabase
        .from('user_profiles')
        .update({
          current_streak: newStreak,
          longest_streak: newLongest,
          last_study_date: today,
        })
        .eq('id', user.id);
    } catch (err) {
      console.error('Failed to update streak:', err);
    }
  },
}));
