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
}

export const useAttendanceStore = create<AttendanceState>((set, get) => ({
  subjects: [],
  loading: false,

  fetchSubjects: async (userId: string) => {
    set({ loading: true });
    try {
      const { data, error } = await supabase
        .from('attendance_subjects')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      set({ subjects: data || [] });
    } catch (err) {
      console.error('Error fetching attendance:', err);
    } finally {
      set({ loading: false });
    }
  },

  addSubject: async (userId: string, name: string, target = 75) => {
    try {
      const { data, error } = await supabase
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

      if (error) throw error;
      if (data) {
        set((state) => ({ subjects: [...state.subjects, data] }));
      }
    } catch (err) {
      console.error('Error adding subject:', err);
    }
  },

  updateAttendance: async (id: string, attendedDelta: number, conductedDelta: number) => {
    const state = get();
    const subject = state.subjects.find(s => s.id === id);
    if (!subject) return;

    // Optimistic update
    const newAttended = Math.max(0, subject.classes_attended + attendedDelta);
    const newConducted = Math.max(0, subject.classes_conducted + conductedDelta);
    
    // Ensure attended doesn't exceed conducted
    if (newAttended > newConducted) return;

    set((state) => ({
      subjects: state.subjects.map(s => 
        s.id === id ? { ...s, classes_attended: newAttended, classes_conducted: newConducted } : s
      )
    }));

    try {
      const { error } = await supabase
        .from('attendance_subjects')
        .update({ classes_attended: newAttended, classes_conducted: newConducted })
        .eq('id', id);

      if (error) throw error;
    } catch (err) {
      console.error('Error updating attendance:', err);
      // Revert on error (simple re-fetch)
      get().fetchSubjects(subject.user_id);
    }
  },

  deleteSubject: async (id: string) => {
    const subject = get().subjects.find(s => s.id === id);
    if (!subject) return;

    // Optimistic update
    set((state) => ({
      subjects: state.subjects.filter(s => s.id !== id)
    }));

    try {
      const { error } = await supabase.from('attendance_subjects').delete().eq('id', id);
      if (error) throw error;
    } catch (err) {
      console.error('Error deleting subject:', err);
      get().fetchSubjects(subject.user_id);
    }
  }
}));
