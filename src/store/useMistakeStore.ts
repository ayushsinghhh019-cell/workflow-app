import { create } from 'zustand';
import { supabase } from '@/lib/supabase';

export interface MistakeLog {
  id: string;
  user_id: string;
  subject: string;
  chapter: string;
  question_text: string;
  correct_answer?: string;
  error_reason: 'conceptual' | 'calculation' | 'time' | 'misread' | 'formula';
  ai_takeaway?: string;
  solution_notes?: string;
  review_stage: number;
  next_review_at: string;
  created_at: string;
}

export const ERROR_REASON_MAP: Record<string, { label: string; icon: string; desc: string; color: string }> = {
  conceptual: { label: 'Conceptual Error', icon: '🧠', desc: "Didn't fully understand the core concept or theory", color: 'from-purple-500/20 to-indigo-500/20 text-purple-400 border-purple-500/30' },
  calculation: { label: 'Silly / Math Error', icon: '🔢', desc: 'Calculation mistake, sign error, or unit conversion fail', color: 'from-amber-500/20 to-orange-500/20 text-amber-400 border-amber-500/30' },
  time: { label: 'Time Pressure', icon: '⏱', desc: 'Rushed the question or ran out of time', color: 'from-red-500/20 to-rose-500/20 text-red-400 border-red-500/30' },
  misread: { label: 'Misread Question', icon: '📖', desc: 'Missed keywords like "NOT", wrong values copied', color: 'from-blue-500/20 to-cyan-500/20 text-blue-400 border-blue-500/30' },
  formula: { label: 'Formula Recall Fail', icon: '❓', desc: 'Forgot or misremembered the exact formula', color: 'from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30' },
};

export const generateAiGoldenRule = (
  subject: string,
  chapter: string,
  question: string,
  reason: 'conceptual' | 'calculation' | 'time' | 'misread' | 'formula'
): string => {
  const cleanChapter = chapter.trim() || subject;
  switch (reason) {
    case 'conceptual':
      return `Golden Rule (${cleanChapter}): Write out fundamental boundary conditions and physical assumptions before substituting numbers.`;
    case 'calculation':
      return `Golden Rule (${cleanChapter}): Double-check arithmetic signs (+/-) and metric unit dimensions on the second-to-last step.`;
    case 'time':
      return `Golden Rule (${cleanChapter}): If algebraic simplification takes >90 seconds, inspect for geometric symmetry or dimensional elimination.`;
    case 'misread':
      return `Golden Rule (${cleanChapter}): Underline restrictive keywords ("NOT", "EXCEPT", "AT LEAST", "MINIMUM") before writing the first equation.`;
    case 'formula':
      return `Golden Rule (${cleanChapter}): Memorize the formula derivation anchor and verify standard limit cases (θ=0, θ=90°, t=0).`;
    default:
      return `Golden Rule (${cleanChapter}): Review this failure pattern during every 7-day spaced repetition cycle.`;
  }
};

interface MistakeState {
  mistakes: MistakeLog[];
  loading: boolean;
  fetchMistakes: (userId: string) => Promise<void>;
  addMistake: (userId: string, mistakeData: Omit<MistakeLog, 'id' | 'user_id' | 'review_stage' | 'next_review_at' | 'created_at'>) => Promise<void>;
  updateReviewStage: (id: string, gotItRight: boolean) => Promise<void>;
  deleteMistake: (id: string) => Promise<void>;
  reset: () => void;
}

// Spaced Repetition interval calculation (in days): Stage 0 -> 1d, Stage 1 -> 3d, Stage 2 -> 7d, Stage 3 -> 14d, Stage 4 -> 30d
const REVIEW_INTERVALS = [1, 3, 7, 14, 30];

const DEFAULT_SAMPLE_MISTAKES: MistakeLog[] = [
  {
    id: 'sample-mistake-1',
    user_id: 'sample-user',
    subject: 'Physics',
    chapter: 'Rotational Dynamics',
    question_text: 'A uniform solid sphere rolls without slipping down an inclined plane of inclination θ. Find the linear acceleration of its center of mass.',
    correct_answer: 'a = (5/7) g sin θ. For a solid sphere, I = (2/5)MR². Acceleration formula for rolling without slipping is a = (g sin θ) / (1 + I / (MR²)) = (5/7) g sin θ.',
    error_reason: 'calculation',
    ai_takeaway: 'Golden Rule: When setting up rolling equations, always verify if total kinetic energy is split into translational (½mv²) and rotational (½Iω²).',
    solution_notes: 'Denominator = 1 + (2/5) = 7/5. Hence a = (5/7) g sin θ.',
    review_stage: 1,
    next_review_at: new Date(Date.now() + 86400000).toISOString(),
    created_at: new Date(Date.now() - 86400000).toISOString()
  },
  {
    id: 'sample-mistake-2',
    user_id: 'sample-user',
    subject: 'Chemistry',
    chapter: 'Chemical Kinetics',
    question_text: 'For a first-order reaction A → B, the half-life is 20 minutes. What fraction of reactant remains after 60 minutes?',
    correct_answer: 'Fraction remaining = (1/2)^n where n = 60/20 = 3 half-lives. Fraction = (1/2)³ = 1/8 (12.5%).',
    error_reason: 'conceptual',
    ai_takeaway: 'Golden Rule: Do not confuse the amount reacted (7/8) with the amount remaining (1/8). Always double check the question constraint.',
    solution_notes: 'Total time t = n × t_half. Reacted fraction = 1 - (1/2)^n.',
    review_stage: 0,
    next_review_at: new Date().toISOString(),
    created_at: new Date(Date.now() - 172800000).toISOString()
  }
];

export const useMistakeStore = create<MistakeState>((set, get) => ({
  mistakes: [],
  loading: false,

  fetchMistakes: async (userId: string) => {
    set({ loading: true });
    try {
      let localList: MistakeLog[] = [];
      try {
        const local = localStorage.getItem(`workflow_mistakes_${userId}`);
        if (local) {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed)) {
            localList = parsed;
            set({ mistakes: parsed });
          }
        }
      } catch (e) {}

      if (!userId.startsWith('guest-')) {
        const { data, error } = await supabase
          .from('mistake_logs')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(data)) {
          const unsyncedLocal = localList.filter((m) => String(m.id).startsWith('mistake-'));
          const merged = [...unsyncedLocal, ...(data as MistakeLog[])];
          set({ mistakes: merged });
          try {
            localStorage.setItem(`workflow_mistakes_${userId}`, JSON.stringify(merged));
          } catch (e) {}
          return;
        }
        return;
      }

      if (get().mistakes.length === 0) {
        const initial = DEFAULT_SAMPLE_MISTAKES.map((m) => ({ ...m, user_id: userId }));
        set({ mistakes: initial });
        try {
          localStorage.setItem(`workflow_mistakes_${userId}`, JSON.stringify(initial));
        } catch (e) {}
      }
    } catch (err) {
      console.warn('Mistakes fetch note:', err);
    } finally {
      set({ loading: false });
    }
  },

  addMistake: async (userId, mistakeData) => {
    const nextReview = new Date();
    nextReview.setDate(nextReview.getDate() + 1);

    const newMistake: MistakeLog = {
      id: `mistake-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      user_id: userId,
      ...mistakeData,
      review_stage: 0,
      next_review_at: nextReview.toISOString(),
      created_at: new Date().toISOString()
    };

    // 1. Optimistic local update (guaranteed immediate save)
    const updated = [newMistake, ...get().mistakes];
    set({ mistakes: updated });
    try {
      localStorage.setItem(`workflow_mistakes_${userId}`, JSON.stringify(updated));
    } catch (e) {}

    // 2. Background sync to Supabase if authenticated real user
    if (!userId.startsWith('guest-')) {
      try {
        const { data } = await supabase
          .from('mistake_logs')
          .insert([{
            user_id: userId,
            ...mistakeData,
            review_stage: 0,
            next_review_at: nextReview.toISOString()
          }])
          .select()
          .single();

        if (data) {
          const synced = get().mistakes.map(m => m.id === newMistake.id ? data : m);
          set({ mistakes: synced });
          try {
            localStorage.setItem(`workflow_mistakes_${userId}`, JSON.stringify(synced));
          } catch (e) {}
        }
      } catch (err) {
        console.warn('Remote mistake sync note:', err);
      }
    }
  },

  updateReviewStage: async (id: string, gotItRight: boolean) => {
    const state = get();
    const mistake = state.mistakes.find(m => m.id === id);
    if (!mistake) return;

    let newStage = mistake.review_stage;
    if (gotItRight) {
      newStage = Math.min(newStage + 1, REVIEW_INTERVALS.length - 1);
    } else {
      newStage = 0;
    }

    const nextDays = REVIEW_INTERVALS[newStage];
    const nextReviewDate = new Date();
    nextReviewDate.setDate(nextReviewDate.getDate() + nextDays);

    const updated = state.mistakes.map(m =>
      m.id === id ? { ...m, review_stage: newStage, next_review_at: nextReviewDate.toISOString() } : m
    );

    set({ mistakes: updated });
    try {
      localStorage.setItem(`workflow_mistakes_${mistake.user_id}`, JSON.stringify(updated));
    } catch (e) {}

    if (!mistake.user_id.startsWith('guest-') && !id.startsWith('mistake-') && !id.startsWith('sample-')) {
      try {
        await supabase
          .from('mistake_logs')
          .update({
            review_stage: newStage,
            next_review_at: nextReviewDate.toISOString()
          })
          .eq('id', id);
      } catch (err) {
        console.warn('Error updating review stage on server:', err);
      }
    }
  },

  deleteMistake: async (id: string) => {
    const mistake = get().mistakes.find(m => m.id === id);
    if (!mistake) return;

    const updated = get().mistakes.filter(m => m.id !== id);
    set({ mistakes: updated });
    try {
      localStorage.setItem(`workflow_mistakes_${mistake.user_id}`, JSON.stringify(updated));
    } catch (e) {}

    if (!mistake.user_id.startsWith('guest-') && !id.startsWith('mistake-') && !id.startsWith('sample-')) {
      try {
        await supabase
          .from('mistake_logs')
          .delete()
          .eq('id', id);
      } catch (err) {
        console.warn('Error deleting mistake on server:', err);
      }
    }
  },

  reset: () => set({ mistakes: [], loading: false }),
}));
