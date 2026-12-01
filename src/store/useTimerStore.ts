import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import { useStreakStore } from '@/store/useStreakStore';
import { sendNotification } from '@/lib/notifications';

interface TimerState {
  user: any | null;
  xp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  initialTime: number; // in seconds
  timeLeft: number; // in seconds
  isActive: boolean;
  selectedSubject: string;
  activeSound: string | null;
  zenMode: boolean;
  penalties: number;
  notification: { message: string; subtext?: string; type: 'success' | 'warning' | 'error'; id: number } | null;
  
  // Actions
  setUser: (user: any) => void;
  showNotification: (message: string, subtext?: string, type?: 'success' | 'warning' | 'error') => void;
  clearNotification: () => void;
  toggleTimer: () => void;
  toggleZenMode: () => void;
  addPenalty: () => void;
  resetTimer: () => void;
  setPreset: (mins: number) => void;
  setSubject: (subject: string) => void;
  setSound: (soundId: string | null) => void;
  tick: () => void;
  finishTimer: () => void;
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
  initialTime: 25 * 60,
  timeLeft: 25 * 60,
  isActive: false,
  selectedSubject: 'Physics',
  activeSound: null,
  zenMode: false,
  penalties: 0,
  notification: null,

  setUser: (user: any) => {
    set({ user });
    if (user) {
      get().fetchProfile();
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
  addPenalty: () => set((state) => ({ penalties: state.penalties + 1 })),
  
  resetTimer: () => set((state) => ({ 
    isActive: false, 
    timeLeft: state.initialTime,
    penalties: 0
  })),
  
  setPreset: (mins: number) => set(() => ({
    isActive: false,
    initialTime: mins * 60,
    timeLeft: mins * 60
  })),
  
  setSubject: (subject: string) => set({ selectedSubject: subject }),
  
  setSound: (soundId: string | null) => set({ activeSound: soundId }),
  
  tick: () => set((state) => {
    if (state.timeLeft <= 1) {
      get().finishTimer();
      return { timeLeft: 0 };
    }
    return { timeLeft: state.timeLeft - 1 };
  }),
  
  finishTimer: async () => {
    const state = get();
    set({ isActive: false });
    
    // Play a browser native beep or audio element
    try {
      console.log('Timer finished! Beep beep!');
    } catch (e) {
      console.error(e);
    }

    // Save session to Supabase
    if (!state.user) {
      console.warn('User not authenticated. Session not saved.');
      return;
    }

    const durationMinutes = Math.max(1, Math.round(state.initialTime / 60));
    const penaltyCount = get().penalties;
    const baseXP = durationMinutes;
    const penaltyXP = penaltyCount * 5;
    const earnedXP = Math.max(0, baseXP - penaltyXP);

    // 1. Immediate local gamification update (guaranteed to work for all users including demo)
    if (earnedXP > 0) {
      get().updateXP(earnedXP);
      get().showNotification('Focus Session Complete! 🎉', `+${earnedXP} XP Earned. Keep it up!`, 'success');
      // Native browser notification (fires even if tab is backgrounded)
      sendNotification({
        title: '🎉 Focus Session Complete!',
        body: `+${earnedXP} XP earned for ${state.selectedSubject}. Great work!`,
        tag: 'wf_timer_done',
        renotify: true,
      });
    } else {
      get().showNotification('Session Saved', 'No XP earned due to Zen Lock penalties.', 'warning');
      sendNotification({
        title: '⏱️ Session Saved',
        body: 'No XP earned due to Zen Lock penalties this session.',
        tag: 'wf_timer_done',
      });
    }
    get().updateStreak();

    // 2. Record streak via streak store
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
        get().showNotification('Streak Reset 💔', 'You missed a day. Build it back — you got this!', 'warning');
      }, 1200);
    }

    // 2. Background sync to Supabase if authenticated
    if (state.user && !state.user.id.startsWith('guest-')) {
      try {
        await supabase
          .from('study_sessions')
          .insert([
            {
              user_id: state.user.id,
              subject: state.selectedSubject,
              duration_minutes: durationMinutes,
              session_type: 'Focus'
            }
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
        // Check if streak is still alive (studied yesterday or today)
        let streak = data.current_streak || 0;
        if (data.last_study_date) {
          const lastStudy = new Date(data.last_study_date);
          const today = new Date();
          const diffDays = Math.floor((today.getTime() - lastStudy.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays > 1) {
            streak = 0; // Streak broken
          }
        }
        set({ 
          xp: data.xp || 0, 
          level: data.level || 1,
          currentStreak: streak,
          longestStreak: data.longest_streak || 0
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
    // Level formula: 100 XP per level
    const newLevel = Math.floor(newXP / 100) + 1;
    const leveledUp = newLevel > level;

    set({ xp: newXP, level: newLevel });

    try {
      await supabase
        .from('user_profiles')
        .update({ xp: newXP, level: newLevel })
        .eq('id', user.id);
    } catch (err) {
      console.error('Failed to update XP:', err);
    }

    return leveledUp;
  },

  updateStreak: async () => {
    const { user, currentStreak, longestStreak } = get();
    if (!user) return;

    const today = new Date().toISOString().split('T')[0];

    try {
      // Get the last study date
      const { data } = await supabase
        .from('user_profiles')
        .select('last_study_date, current_streak')
        .eq('id', user.id)
        .maybeSingle();

      let newStreak = 1;

      if (data?.last_study_date) {
        const lastDate = data.last_study_date;
        if (lastDate === today) {
          // Already studied today, streak stays the same
          return;
        }
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];
        
        if (lastDate === yesterdayStr) {
          // Studied yesterday — streak continues!
          newStreak = (data.current_streak || 0) + 1;
        }
        // Otherwise streak resets to 1
      }

      const newLongest = Math.max(newStreak, longestStreak);

      set({ currentStreak: newStreak, longestStreak: newLongest });

      await supabase
        .from('user_profiles')
        .update({ 
          current_streak: newStreak, 
          longest_streak: newLongest,
          last_study_date: today
        })
        .eq('id', user.id);

    } catch (err) {
      console.error('Failed to update streak:', err);
    }
  }
}));
