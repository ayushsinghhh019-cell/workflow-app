import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import { getLocalDateStr } from '@/store/useTimerStore';

export const JOURNAL_MOODS = ['Calm', 'Focused', 'Reflective', 'Tired', 'Overwhelmed', 'Idea'] as const;
export type JournalMood = (typeof JOURNAL_MOODS)[number] | '';

export interface JournalEntry {
  id: string;
  user_id: string;
  title: string;
  content: string;
  entry_date: string | null; // YYYY-MM-DD for dated daily entries, null for free notes
  mood: string;
  pinned: boolean;
  created_at: string;
  updated_at: string;
}

export type JournalSyncStatus = 'idle' | 'saving' | 'synced' | 'local';

function storageKey(userId: string) {
  return `workflow_journal_v1_${userId}`;
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function loadLocalEntries(userId: string): JournalEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(storageKey(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalEntries(userId: string, entries: JournalEntry[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(entries));
  } catch {}
}

function sortEntries(entries: JournalEntry[]): JournalEntry[] {
  return [...entries].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
  });
}

function mergeEntries(remote: JournalEntry[], local: JournalEntry[]): JournalEntry[] {
  const map = new Map<string, JournalEntry>();
  for (const r of remote) map.set(r.id, r);
  for (const l of local) {
    const existing = map.get(l.id);
    if (!existing || new Date(l.updated_at).getTime() >= new Date(existing.updated_at).getTime()) {
      map.set(l.id, l);
    }
  }
  return sortEntries(Array.from(map.values()));
}

function formatTodayTitle(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
  });
}

const syncTimers = new Map<string, ReturnType<typeof setTimeout>>();

async function pushEntryRemote(entry: JournalEntry): Promise<boolean> {
  if (!entry.user_id || entry.user_id.startsWith('guest-')) return false;
  try {
    const { error } = await supabase.from('journal_entries').upsert(
      {
        id: entry.id,
        user_id: entry.user_id,
        title: entry.title,
        content: entry.content,
        entry_date: entry.entry_date,
        mood: entry.mood,
        pinned: entry.pinned,
        created_at: entry.created_at,
        updated_at: entry.updated_at,
      },
      { onConflict: 'id' },
    );
    return !error;
  } catch {
    return false;
  }
}

interface JournalState {
  entries: JournalEntry[];
  loadedForUser: string | null;
  syncStatus: JournalSyncStatus;

  fetchEntries: (userId: string) => Promise<void>;
  openOrCreateTodayEntry: (userId: string) => JournalEntry;
  createNote: (userId: string, initial?: { title?: string; content?: string; mood?: string }) => JournalEntry;
  appendThoughtToToday: (userId: string, thought: string) => Promise<JournalEntry>;
  updateEntry: (
    userId: string,
    id: string,
    patch: Partial<Pick<JournalEntry, 'title' | 'content' | 'mood' | 'pinned'>>,
  ) => void;
  deleteEntry: (userId: string, id: string) => Promise<void>;
  reset: () => void;
}

export const useJournalStore = create<JournalState>((set, get) => ({
  entries: [],
  loadedForUser: null,
  syncStatus: 'idle',

  fetchEntries: async (userId: string) => {
    if (!userId) return;
    const local = sortEntries(loadLocalEntries(userId));
    set({ entries: local, loadedForUser: userId });

    if (userId.startsWith('guest-')) {
      set({ syncStatus: 'local' });
      return;
    }

    try {
      const { data, error } = await supabase
        .from('journal_entries')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(200);

      if (error) {
        set({ syncStatus: 'local' });
        return;
      }

      const merged = mergeEntries((data || []) as JournalEntry[], local);
      saveLocalEntries(userId, merged);
      set({ entries: merged, syncStatus: 'synced' });
    } catch {
      set({ syncStatus: 'local' });
    }
  },

  openOrCreateTodayEntry: (userId: string) => {
    const today = getLocalDateStr();
    const existing = get().entries.find((e) => e.entry_date === today);
    if (existing) return existing;

    const nowIso = new Date().toISOString();
    const entry: JournalEntry = {
      id: generateUuid(),
      user_id: userId,
      title: formatTodayTitle(today),
      content: '',
      entry_date: today,
      mood: '',
      pinned: false,
      created_at: nowIso,
      updated_at: nowIso,
    };
    const next = sortEntries([entry, ...get().entries]);
    saveLocalEntries(userId, next);
    set({ entries: next, syncStatus: userId.startsWith('guest-') ? 'local' : 'saving' });
    void pushEntryRemote(entry).then((ok) => {
      set({ syncStatus: ok ? 'synced' : 'local' });
    });
    return entry;
  },

  createNote: (userId: string, initial) => {
    const nowIso = new Date().toISOString();
    const entry: JournalEntry = {
      id: generateUuid(),
      user_id: userId,
      title: initial?.title ?? '',
      content: initial?.content ?? '',
      entry_date: null,
      mood: initial?.mood ?? '',
      pinned: false,
      created_at: nowIso,
      updated_at: nowIso,
    };
    const next = sortEntries([entry, ...get().entries]);
    saveLocalEntries(userId, next);
    set({ entries: next, syncStatus: userId.startsWith('guest-') ? 'local' : 'saving' });
    void pushEntryRemote(entry).then((ok) => {
      set({ syncStatus: ok ? 'synced' : 'local' });
    });
    return entry;
  },

  appendThoughtToToday: async (userId: string, thought: string) => {
    const clean = thought.trim();
    if (!get().loadedForUser || get().loadedForUser !== userId) {
      await get().fetchEntries(userId);
    }
    const base = get().openOrCreateTodayEntry(userId);
    if (!clean) return base;

    const timeLabel = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const line = `• [${timeLabel}] ${clean}`;
    const updatedContent = base.content.trim()
      ? `${base.content.replace(/\s+$/, '')}\n${line}`
      : line;

    const updated: JournalEntry = {
      ...base,
      content: updatedContent,
      updated_at: new Date().toISOString(),
    };
    const next = sortEntries(get().entries.map((e) => (e.id === updated.id ? updated : e)));
    saveLocalEntries(userId, next);
    set({ entries: next, syncStatus: userId.startsWith('guest-') ? 'local' : 'saving' });
    const ok = await pushEntryRemote(updated);
    set({ syncStatus: ok ? 'synced' : 'local' });
    return updated;
  },

  updateEntry: (userId, id, patch) => {
    const current = get().entries;
    const target = current.find((e) => e.id === id);
    if (!target) return;

    const updated: JournalEntry = {
      ...target,
      ...patch,
      updated_at: new Date().toISOString(),
    };

    const next = sortEntries(current.map((e) => (e.id === id ? updated : e)));
    saveLocalEntries(userId, next);
    set({ entries: next, syncStatus: userId.startsWith('guest-') ? 'local' : 'saving' });

    const prevTimer = syncTimers.get(id);
    if (prevTimer) clearTimeout(prevTimer);
    syncTimers.set(
      id,
      setTimeout(async () => {
        syncTimers.delete(id);
        const latest = get().entries.find((e) => e.id === id);
        if (!latest) return;
        const ok = await pushEntryRemote(latest);
        set({ syncStatus: ok ? 'synced' : 'local' });
      }, 650),
    );
  },

  deleteEntry: async (userId, id) => {
    const prevTimer = syncTimers.get(id);
    if (prevTimer) {
      clearTimeout(prevTimer);
      syncTimers.delete(id);
    }
    const next = get().entries.filter((e) => e.id !== id);
    saveLocalEntries(userId, next);
    set({ entries: next });

    if (!userId.startsWith('guest-')) {
      try {
        await supabase.from('journal_entries').delete().eq('id', id).eq('user_id', userId);
      } catch {}
    }
  },

  reset: () => set({ entries: [], loadedForUser: null, syncStatus: 'idle' }),
}));
