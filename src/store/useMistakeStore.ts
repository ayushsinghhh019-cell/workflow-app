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

interface MistakeState {
  mistakes: MistakeLog[];
  loading: boolean;
  fetchMistakes: (userId: string) => Promise<void>;
  addMistake: (userId: string, mistakeData: Omit<MistakeLog, 'id' | 'user_id' | 'review_stage' | 'next_review_at' | 'created_at'>) => Promise<void>;
  updateReviewStage: (id: string, gotItRight: boolean) => Promise<void>;
  deleteMistake: (id: string) => Promise<void>;
}

// Spaced Repetition interval calculation (in days): Stage 0 -> 1d, Stage 1 -> 3d, Stage 2 -> 7d, Stage 3 -> 14d, Stage 4 -> 30d
const REVIEW_INTERVALS = [1, 3, 7, 14, 30];

export const useMistakeStore = create<MistakeState>((set, get) => ({
  mistakes: [],
  loading: false,

  fetchMistakes: async (userId: string) => {
    set({ loading: true });
    try {
      const { data, error } = await supabase
        .from('mistake_logs')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      set({ mistakes: data || [] });
    } catch (err) {
      console.error('Error fetching mistakes:', err);
    } finally {
      set({ loading: false });
    }
  },

  addMistake: async (userId, mistakeData) => {
    const nextReview = new Date();
    nextReview.setDate(nextReview.getDate() + 1); // First review in 1 day

    try {
      const { data, error } = await supabase
        .from('mistake_logs')
        .insert([{
          user_id: userId,
          ...mistakeData,
          review_stage: 0,
          next_review_at: nextReview.toISOString()
        }])
        .select()
        .single();

      if (error) throw error;
      if (data) {
        set((state) => ({ mistakes: [data, ...state.mistakes] }));
      }
    } catch (err) {
      console.error('Error adding mistake:', err);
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
      newStage = 0; // Reset back to stage 0 if failed
    }

    const nextDays = REVIEW_INTERVALS[newStage];
    const nextReviewDate = new Date();
    nextReviewDate.setDate(nextReviewDate.getDate() + nextDays);

    // Optimistic update
    set((state) => ({
      mistakes: state.mistakes.map(m =>
        m.id === id ? { ...m, review_stage: newStage, next_review_at: nextReviewDate.toISOString() } : m
      )
    }));

    try {
      const { error } = await supabase
        .from('mistake_logs')
        .update({ review_stage: newStage, next_review_at: nextReviewDate.toISOString() })
        .eq('id', id);

      if (error) throw error;
    } catch (err) {
      console.error('Error updating review stage:', err);
      get().fetchMistakes(mistake.user_id);
    }
  },

  deleteMistake: async (id: string) => {
    const mistake = get().mistakes.find(m => m.id === id);
    if (!mistake) return;

    // Optimistic update
    set((state) => ({
      mistakes: state.mistakes.filter(m => m.id !== id)
    }));

    try {
      const { error } = await supabase.from('mistake_logs').delete().eq('id', id);
      if (error) throw error;
    } catch (err) {
      console.error('Error deleting mistake:', err);
      get().fetchMistakes(mistake.user_id);
    }
  }
}));

// Helper to synthesize a instant golden takeaway rule based on subject and error reason
export function generateAiGoldenRule(subject: string, chapter: string, question: string, reason: string): string {
  const reasonText = ERROR_REASON_MAP[reason]?.label || 'Mistake';
  
  if (reason === 'calculation') {
    return `Golden Rule for ${subject} (${chapter}): Double check physical units and algebra steps before marking the final answer. Avoid skipping intermediate steps in scratch work.`;
  }
  if (reason === 'formula') {
    return `Golden Rule for ${subject} (${chapter}): Write down the fundamental governing equation derived from first principles before substituting given numerical values.`;
  }
  if (reason === 'misread') {
    return `Golden Rule for ${subject} (${chapter}): Highlight/circle key modifiers in the question prompt such as "NOT", "INCORRECT", or specific boundary conditions.`;
  }
  if (reason === 'time') {
    return `Golden Rule for ${subject} (${chapter}): If a problem requires more than 2 minutes of brute force calculation, skip and flag for second pass.`;
  }
  return `Golden Rule for ${subject} (${chapter}): Review the theoretical fundamentals of ${chapter}. Focus on understanding edge cases and assumptions of the main theorem.`;
}
