import { create } from 'zustand';
import { supabase } from '@/lib/supabase';

export interface AttendanceSubject {
  id: string;
  user_id: string;
  subject_name: string;
  classes_attended: number;
  classes_conducted: number;
  target_percentage: number;
}

interface AttendanceState {
  subjects: AttendanceSubject[];
  loading: boolean;
  fetchSubjects: (userId: string) => Promise<void>;
  addSubject: (userId: string, name: string, target?: number) => Promise<void>;
  updateAttendance: (id: string, attendedDelta: number, conductedDelta: number) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;
  reset: () => void;
}

// Sample starter subjects so new or guest students never see a blank screen
const DEFAULT_SAMPLE_SUBJECTS: AttendanceSubject[] = [
  {
    id: 'sample-sub-1',
    user_id: 'sample-user',
    subject_name: 'Physics (Mechanics & Electrodynamics)',
    classes_attended: 38,
    classes_conducted: 45,
    target_percentage: 75
  },
  {
    id: 'sample-sub-2',
    user_id: 'sample-user',
    subject_name: 'Mathematics (Calculus & Vectors)',
    classes_attended: 42,
    classes_conducted: 50,
    target_percentage: 75
  },
  {
    id: 'sample-sub-3',
    user_id: 'sample-user',
    subject_name: 'Chemistry (Organic & Physical)',
    classes_attended: 28,
    classes_conducted: 40,
    target_percentage: 75
  }
];

export const useAttendanceStore = create<AttendanceState>((set, get) => ({
  subjects: [],
  loading: false,

  fetchSubjects: async (userId: string) => {
    set({ loading: true });
    try {
      let localList: AttendanceSubject[] = [];
      try {
        const local = localStorage.getItem(`workflow_attendance_${userId}`);
        if (local) {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed)) {
            localList = parsed;
            set({ subjects: parsed });
          }
        }
      } catch (e) {}

      if (!userId.startsWith('guest-')) {
        const { data, error } = await supabase
          .from('attendance_subjects')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: true });

        if (!error && Array.isArray(data)) {
          const unsyncedLocal = localList.filter((s) => String(s.id).startsWith('sub-'));
          const merged = [...(data as AttendanceSubject[]), ...unsyncedLocal];
          set({ subjects: merged });
          try {
            localStorage.setItem(`workflow_attendance_${userId}`, JSON.stringify(merged));
          } catch (e) {}
          return;
        }
        return;
      }

      if (get().subjects.length === 0) {
        const initial = DEFAULT_SAMPLE_SUBJECTS.map((s) => ({ ...s, user_id: userId }));
        set({ subjects: initial });
        try {
          localStorage.setItem(`workflow_attendance_${userId}`, JSON.stringify(initial));
        } catch (e) {}
      }
    } catch (err) {
      console.warn('Attendance fetch note:', err);
    } finally {
      set({ loading: false });
    }
  },

  addSubject: async (userId: string, name: string, target = 75) => {
    const newSubject: AttendanceSubject = {
      id: `sub-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      user_id: userId,
      subject_name: name,
      target_percentage: target,
      classes_attended: 0,
      classes_conducted: 0
    };

    // 1. Optimistic local update (always works)
    const updated = [...get().subjects, newSubject];
    set({ subjects: updated });
    try {
      localStorage.setItem(`workflow_attendance_${userId}`, JSON.stringify(updated));
    } catch (e) {}

    // 2. Background sync to Supabase if authenticated real user
    if (!userId.startsWith('guest-')) {
      try {
        const { data } = await supabase
          .from('attendance_subjects')
          .insert([{
            user_id: userId,
            subject_name: name,
            target_percentage: target,
            classes_attended: 0,
            classes_conducted: 0
          }])
          .select()
          .single();

        if (data) {
          // Replace optimistic ID with server ID and persist so future edits sync cleanly
          const synced = get().subjects.map(s => s.id === newSubject.id ? data : s);
          set({ subjects: synced });
          try {
            localStorage.setItem(`workflow_attendance_${userId}`, JSON.stringify(synced));
          } catch (e) {}
        }
      } catch (err) {
        console.warn('Remote attendance sync note:', err);
      }
    }
  },

  updateAttendance: async (id: string, attendedDelta: number, conductedDelta: number) => {
    const state = get();
    const subject = state.subjects.find(s => s.id === id);
    if (!subject) return;

    const newAttended = Math.max(0, subject.classes_attended + attendedDelta);
    const newConducted = Math.max(0, subject.classes_conducted + conductedDelta);
    
    if (newAttended > newConducted) return;

    const updated = state.subjects.map(s => 
      s.id === id ? { ...s, classes_attended: newAttended, classes_conducted: newConducted } : s
    );

    set({ subjects: updated });
    try {
      localStorage.setItem(`workflow_attendance_${subject.user_id}`, JSON.stringify(updated));
    } catch (e) {}

    if (!subject.user_id.startsWith('guest-') && !id.startsWith('sub-') && !id.startsWith('sample-')) {
      try {
        await supabase
          .from('attendance_subjects')
          .update({ classes_attended: newAttended, classes_conducted: newConducted })
          .eq('id', id);
      } catch (err) {
        console.warn('Error updating attendance on server:', err);
      }
    }
  },

  deleteSubject: async (id: string) => {
    const subject = get().subjects.find(s => s.id === id);
    if (!subject) return;

    const updated = get().subjects.filter(s => s.id !== id);
    set({ subjects: updated });
    try {
      localStorage.setItem(`workflow_attendance_${subject.user_id}`, JSON.stringify(updated));
    } catch (e) {}

    if (!subject.user_id.startsWith('guest-') && !id.startsWith('sub-') && !id.startsWith('sample-')) {
      try {
        await supabase
          .from('attendance_subjects')
          .delete()
          .eq('id', id);
      } catch (err) {
        console.warn('Error deleting subject on server:', err);
      }
    }
  },

  reset: () => set({ subjects: [], loading: false }),
}));
