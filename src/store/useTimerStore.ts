import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import { getAuthedJsonHeaders } from '@/lib/auth-headers';
import { useStreakStore } from '@/store/useStreakStore';
import { sendNotification } from '@/lib/notifications';
import { soundscapeEngine } from '@/lib/soundscape';
import { triggerNovaCompletionAlarm, stopNovaAlarm } from '@/lib/nova-alarm';
import type { MistakeLog } from '@/store/useMistakeStore';

export type TimerMode = 'focus' | 'break' | 'stopwatch';
export type AtmosphereId = 'emerald' | 'amber' | 'cobalt' | 'daylight' | 'hearth' | 'dawn' | 'monsoon';

export interface StudySessionRecord {
  id: string;
  user_id: string;
  subject: string;
  topic?: string;
  duration_minutes: number;
  session_type: string;
  created_at: string;
}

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

const DEFAULT_SPOTIFY = 'https://open.spotify.com/embed/playlist/0vvXsWCC9xrXsKd4FyS8kM';

export function getLocalDateStr(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function userKey(prefix: string, userId?: string | null): string {
  return userId ? `${prefix}_${userId}` : prefix;
}

function readLocal(key: string, fallback: string, legacyKey?: string): string {
  if (typeof window === 'undefined') return fallback;
  try {
    const val = localStorage.getItem(key);
    if (val !== null) return val;
    if (legacyKey) {
      const legacy = localStorage.getItem(legacyKey);
      if (legacy !== null) return legacy;
    }
    return fallback;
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

function loadGarden(userId?: string | null): GrownTreeEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw =
      localStorage.getItem(userKey('workflow_focus_garden_v1', userId)) ??
      localStorage.getItem('workflow_focus_garden_v1');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadLocalSessions(userId?: string | null): StudySessionRecord[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const raw = localStorage.getItem(userKey('workflow_sessions_v1', userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mergeSessions(remote: StudySessionRecord[], local: StudySessionRecord[]): StudySessionRecord[] {
  const byId = new Map<string, StudySessionRecord>();
  const signatureSet = new Set<string>();

  for (const r of remote) {
    byId.set(r.id, r);
    const minuteBucket = Math.floor(new Date(r.created_at).getTime() / 60000);
    signatureSet.add(`${r.subject}:${r.duration_minutes}:${minuteBucket}`);
  }

  for (const l of local) {
    if (byId.has(l.id)) continue;
    const minuteBucket = Math.floor(new Date(l.created_at).getTime() / 60000);
    const sig = `${l.subject}:${l.duration_minutes}:${minuteBucket}`;
    if (l.id.startsWith('local_') && signatureSet.has(sig)) continue;
    byId.set(l.id, l);
  }

  return Array.from(byId.values())
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 150);
}

interface ActiveTimerSnapshot {
  mode: TimerMode;
  initialTime: number;
  accumulatedMs: number;
  runAnchorMs: number | null;
  isActive: boolean;
  selectedSubject: string;
  topic: string;
  penalties: number;
  savedAt: number;
}

const MAX_SNAPSHOT_AGE_MS = 12 * 60 * 60 * 1000;
let finishingTimerPromise: Promise<void> | null = null;

export function computeClockSnapshot(params: {
  mode: TimerMode;
  initialTime: number;
  accumulatedMs: number;
  runAnchorMs: number | null;
  isActive: boolean;
  nowMs?: number;
}): { totalElapsedMs: number; elapsedSeconds: number; timeLeft: number; isCompleted: boolean } {
  const now = params.nowMs ?? Date.now();
  const liveDeltaMs = params.isActive && params.runAnchorMs !== null ? Math.max(0, now - params.runAnchorMs) : 0;
  const totalElapsedMs = Math.max(0, params.accumulatedMs + liveDeltaMs);

  if (params.mode === 'stopwatch') {
    const elapsedSeconds = Math.floor(totalElapsedMs / 1000);
    return {
      totalElapsedMs,
      elapsedSeconds,
      timeLeft: elapsedSeconds,
      isCompleted: false,
    };
  }

  const targetMs = Math.max(1000, params.initialTime * 1000);
  const clampedElapsedMs = Math.min(targetMs, totalElapsedMs);
  const elapsedSeconds = Math.min(params.initialTime, Math.floor(clampedElapsedMs / 1000));
  const timeLeft = Math.max(0, params.initialTime - elapsedSeconds);
  return {
    totalElapsedMs,
    elapsedSeconds,
    timeLeft,
    isCompleted: totalElapsedMs >= targetMs,
  };
}

function readActiveTimerSnapshot(userId?: string | null): ActiveTimerSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      localStorage.getItem(userKey('workflow_active_timer_v1', userId)) ??
      (!userId ? localStorage.getItem('workflow_active_timer_v1') : null);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveTimerSnapshot>;
    if (!parsed || typeof parsed.savedAt !== 'number') return null;
    if (Date.now() - parsed.savedAt > MAX_SNAPSHOT_AGE_MS) {
      localStorage.removeItem(userKey('workflow_active_timer_v1', userId));
      return null;
    }
    if (
      (parsed.mode !== 'focus' && parsed.mode !== 'break' && parsed.mode !== 'stopwatch') ||
      typeof parsed.initialTime !== 'number' ||
      typeof parsed.accumulatedMs !== 'number'
    ) {
      return null;
    }
    return {
      mode: parsed.mode,
      initialTime: parsed.initialTime,
      accumulatedMs: Math.max(0, parsed.accumulatedMs),
      runAnchorMs: typeof parsed.runAnchorMs === 'number' ? parsed.runAnchorMs : null,
      isActive: Boolean(parsed.isActive),
      selectedSubject: typeof parsed.selectedSubject === 'string' && parsed.selectedSubject ? parsed.selectedSubject : 'Physics',
      topic: typeof parsed.topic === 'string' ? parsed.topic : '',
      penalties: typeof parsed.penalties === 'number' ? Math.max(0, parsed.penalties) : 0,
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

function saveActiveTimerSnapshot(userId: string | null | undefined, snap: ActiveTimerSnapshot | null): void {
  if (typeof window === 'undefined') return;
  const key = userKey('workflow_active_timer_v1', userId);
  try {
    if (!snap) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(snap));
    }
  } catch {}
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
  runAnchorMs: number | null;
  accumulatedMs: number;
  selectedSubject: string;
  topic: string;
  atmosphere: AtmosphereId;
  activeSound: string | null;
  layeredSound: string | null;
  volume: number;
  novaVoiceEnabled: boolean;
  softPeekNav: boolean;
  spotifyOpen: boolean;
  spotifyUrl: string;
  zenMode: boolean;
  penalties: number;
  notification: { message: string; subtext?: string; type: 'success' | 'warning' | 'error'; id: number } | null;
  lastSessionSummary: SessionDebrief | null;
  focusGarden: GrownTreeEntry[];
  sessions: StudySessionRecord[];
  sessionsLoaded: boolean;
  tutorMistakeDraft: MistakeLog | null;
  coopRoomCode: string | null;
  coopPeerCount: number;

  // Actions
  setCoopRoomCode: (code: string | null) => void;
  setCoopPeerCount: (count: number) => void;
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
  setLayeredSound: (soundId: string | null) => void;
  setVolume: (volume: number) => void;
  setNovaVoiceEnabled: (enabled: boolean) => void;
  setSoftPeekNav: (enabled: boolean) => void;
  setSpotifyOpen: (open: boolean) => void;
  setSpotifyUrl: (url: string) => void;
  clearLastSessionSummary: () => void;
  hydrateSettings: () => void;
  syncClock: () => void;
  tick: () => void;
  finishTimer: (customMinutes?: number) => Promise<void>;
  finishEarly: () => Promise<void>;
  fetchProfile: () => Promise<void>;
  fetchSessions: () => Promise<void>;
  recordCompletedSession: (opts: {
    subject: string;
    topic?: string;
    minutes: number;
    sessionType?: string;
    plantTree?: boolean;
  }) => Promise<void>;
  launchFocusTask: (opts: { title: string; subject?: string; minutes?: number }) => void;
  openTutorWithMistake: (mistake: MistakeLog | null) => void;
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
  runAnchorMs: null,
  accumulatedMs: 0,
  selectedSubject: 'Physics',
  topic: '',
  atmosphere: 'emerald',
  activeSound: null,
  layeredSound: null,
  volume: 0.45,
  novaVoiceEnabled: true,
  softPeekNav: false,
  spotifyOpen: false,
  spotifyUrl: DEFAULT_SPOTIFY,
  zenMode: false,
  penalties: 0,
  notification: null,
  lastSessionSummary: null,
  focusGarden: [],
  sessions: [],
  sessionsLoaded: false,
  tutorMistakeDraft: null,
  coopRoomCode: null,
  coopPeerCount: 0,

  setCoopRoomCode: (code: string | null) => set({ coopRoomCode: code }),
  setCoopPeerCount: (count: number) => set({ coopPeerCount: Math.max(0, count) }),

  hydrateSettings: () => {
    const uid = get().user?.id;
    const rawAtmos = readLocal(userKey('workflow_atmosphere', uid), 'emerald', 'workflow_atmosphere');
    const mapped = rawAtmos === 'crimson' ? 'amber' : rawAtmos;
    const validAtmos: AtmosphereId = ['emerald', 'amber', 'cobalt', 'daylight', 'hearth', 'dawn', 'monsoon'].includes(mapped)
      ? (mapped as AtmosphereId)
      : 'emerald';
    const savedTopic = readLocal(userKey('workflow_topic', uid), '', 'workflow_topic');
    const savedVol = Number(readLocal(userKey('workflow_volume', uid), '0.45', 'workflow_volume'));
    const savedNovaVoice = readLocal(userKey('workflow_nova_voice', uid), '1', 'workflow_nova_voice');
    const savedSoftPeek = readLocal(userKey('workflow_soft_peek_nav', uid), '0', 'workflow_soft_peek_nav');
    const savedSpotify = readLocal(userKey('workflow_spotify_url', uid), DEFAULT_SPOTIFY, 'workflow_spotify_url');
    const localSessions = loadLocalSessions(uid);
    const savedTimer = readActiveTimerSnapshot(uid);
    const localStatsRaw = uid ? readLocal(userKey('workflow_stats_v1', uid), '') : '';
    let fallbackXp = get().xp;
    let fallbackLevel = get().level;
    let fallbackStreak = get().currentStreak;
    let fallbackLongest = get().longestStreak;
    if (localStatsRaw) {
      try {
        const parsed = JSON.parse(localStatsRaw);
        fallbackXp = Math.max(fallbackXp, Number(parsed.xp) || 0);
        fallbackLevel = Math.max(fallbackLevel, Number(parsed.level) || 1);
        fallbackStreak = Math.max(fallbackStreak, Number(parsed.currentStreak) || 0);
        fallbackLongest = Math.max(fallbackLongest, Number(parsed.longestStreak) || 0);
      } catch {}
    }

    const clockPatch = savedTimer
      ? (() => {
          const snap = computeClockSnapshot({
            mode: savedTimer.mode,
            initialTime: savedTimer.initialTime,
            accumulatedMs: savedTimer.accumulatedMs,
            runAnchorMs: savedTimer.runAnchorMs,
            isActive: savedTimer.isActive,
          });
          return {
            mode: savedTimer.mode,
            initialTime: savedTimer.initialTime,
            accumulatedMs: savedTimer.accumulatedMs,
            runAnchorMs: savedTimer.runAnchorMs,
            isActive: savedTimer.isActive,
            selectedSubject: savedTimer.selectedSubject,
            topic: savedTimer.topic || savedTopic,
            penalties: savedTimer.penalties,
            elapsedSeconds: snap.elapsedSeconds,
            timeLeft: snap.timeLeft,
          };
        })()
      : {};

    set({
      atmosphere: validAtmos,
      topic: savedTopic,
      volume: Number.isFinite(savedVol) ? Math.max(0, Math.min(1, savedVol)) : 0.45,
      novaVoiceEnabled: savedNovaVoice !== '0',
      softPeekNav: savedSoftPeek === '1',
      spotifyUrl: savedSpotify || DEFAULT_SPOTIFY,
      focusGarden: loadGarden(uid),
      sessions: localSessions.length > 0 ? localSessions : get().sessions,
      xp: fallbackXp,
      level: fallbackLevel,
      currentStreak: fallbackStreak,
      longestStreak: fallbackLongest,
      ...clockPatch,
    });

    if (savedTimer?.isActive) {
      queueMicrotask(() => {
        get().syncClock();
      });
    }
  },

  setUser: (user: any) => {
    const prevId = get().user?.id;
    if (!user) {
      set({
        user: null,
        xp: 0,
        level: 1,
        currentStreak: 0,
        longestStreak: 0,
        focusGarden: [],
        sessions: [],
        sessionsLoaded: false,
        tutorMistakeDraft: null,
        lastSessionSummary: null,
        coopRoomCode: null,
        coopPeerCount: 0,
      });
      useStreakStore.getState().reset();
      return;
    }

    if (prevId !== user.id) {
      set({
        user,
        xp: 0,
        level: 1,
        currentStreak: 0,
        longestStreak: 0,
        sessions: [],
        sessionsLoaded: false,
        lastSessionSummary: null,
        coopRoomCode: null,
        coopPeerCount: 0,
      });
    } else {
      set({ user });
    }

    useStreakStore.getState()._load(user.id);
    get().hydrateSettings();
    get().fetchProfile();
    get().fetchSessions();
  },

  showNotification: (message, subtext, type = 'success') => {
    const id = Date.now();
    set({ notification: { message, subtext, type, id } });
    setTimeout(() => {
      set((state) => (state.notification?.id === id ? { notification: null } : state));
    }, 4000);
  },

  clearNotification: () => set({ notification: null }),

  toggleTimer: () => {
    const state = get();
    const uid = state.user?.id;
    const now = Date.now();
    stopNovaAlarm();

    if (!state.isActive) {
      soundscapeEngine.unlockAudio();
      const snap: ActiveTimerSnapshot = {
        mode: state.mode,
        initialTime: state.initialTime,
        accumulatedMs: state.accumulatedMs,
        runAnchorMs: now,
        isActive: true,
        selectedSubject: state.selectedSubject,
        topic: state.topic,
        penalties: state.penalties,
        savedAt: now,
      };
      saveActiveTimerSnapshot(uid, snap);
      set({ isActive: true, runAnchorMs: now });
      return;
    }

    const computed = computeClockSnapshot({
      mode: state.mode,
      initialTime: state.initialTime,
      accumulatedMs: state.accumulatedMs,
      runAnchorMs: state.runAnchorMs,
      isActive: true,
      nowMs: now,
    });

    const snap: ActiveTimerSnapshot | null =
      computed.totalElapsedMs > 0
        ? {
            mode: state.mode,
            initialTime: state.initialTime,
            accumulatedMs: computed.totalElapsedMs,
            runAnchorMs: null,
            isActive: false,
            selectedSubject: state.selectedSubject,
            topic: state.topic,
            penalties: state.penalties,
            savedAt: now,
          }
        : null;
    saveActiveTimerSnapshot(uid, snap);

    set({
      isActive: false,
      runAnchorMs: null,
      accumulatedMs: computed.totalElapsedMs,
      elapsedSeconds: computed.elapsedSeconds,
      timeLeft: computed.timeLeft,
    });
  },
  toggleZenMode: () => set((state) => ({ zenMode: !state.zenMode })),
  setZenMode: (enabled: boolean) => set({ zenMode: enabled }),
  addPenalty: () => set((state) => ({ penalties: state.penalties + 1 })),

  resetTimer: () => {
    stopNovaAlarm();
    saveActiveTimerSnapshot(get().user?.id, null);
    set((state) => ({
      isActive: false,
      runAnchorMs: null,
      accumulatedMs: 0,
      timeLeft: state.mode === 'stopwatch' ? 0 : state.initialTime,
      elapsedSeconds: 0,
      penalties: 0,
    }));
  },

  setMode: (mode: TimerMode) => {
    stopNovaAlarm();
    saveActiveTimerSnapshot(get().user?.id, null);
    const defaultMins = mode === 'break' ? 5 : mode === 'focus' ? 25 : 0;
    set({
      mode,
      isActive: false,
      runAnchorMs: null,
      accumulatedMs: 0,
      initialTime: defaultMins * 60,
      timeLeft: defaultMins * 60,
      elapsedSeconds: 0,
      penalties: 0,
    });
  },

  setPreset: (mins: number) => {
    stopNovaAlarm();
    saveActiveTimerSnapshot(get().user?.id, null);
    set({
      mode: mins <= 15 && mins === 5 ? 'break' : 'focus',
      isActive: false,
      runAnchorMs: null,
      accumulatedMs: 0,
      initialTime: mins * 60,
      timeLeft: mins * 60,
      elapsedSeconds: 0,
      penalties: 0,
    });
  },

  setSubject: (subject: string) => set({ selectedSubject: subject }),

  setTopic: (topic: string) => {
    writeLocal(userKey('workflow_topic', get().user?.id), topic);
    set({ topic });
  },

  setAtmosphere: (atmosphere: AtmosphereId) => {
    writeLocal(userKey('workflow_atmosphere', get().user?.id), atmosphere);
    set({ atmosphere });
  },

  setSound: (soundId: string | null) =>
    set((state) => ({
      activeSound: soundId,
      layeredSound: soundId && state.layeredSound !== soundId ? state.layeredSound : null,
    })),

  setLayeredSound: (soundId: string | null) => set({ layeredSound: soundId }),

  setVolume: (volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    writeLocal(userKey('workflow_volume', get().user?.id), String(clamped));
    soundscapeEngine.setVolume(clamped);
    set({ volume: clamped });
  },

  setNovaVoiceEnabled: (enabled: boolean) => {
    writeLocal(userKey('workflow_nova_voice', get().user?.id), enabled ? '1' : '0');
    if (!enabled) stopNovaAlarm();
    set({ novaVoiceEnabled: enabled });
  },

  setSoftPeekNav: (enabled: boolean) => {
    writeLocal(userKey('workflow_soft_peek_nav', get().user?.id), enabled ? '1' : '0');
    set({ softPeekNav: enabled });
  },

  setSpotifyOpen: (open: boolean) => set({ spotifyOpen: open }),

  setSpotifyUrl: (url: string) => {
    writeLocal(userKey('workflow_spotify_url', get().user?.id), url);
    set({ spotifyUrl: url });
  },

  clearLastSessionSummary: () => set({ lastSessionSummary: null }),

  launchFocusTask: ({ title, subject, minutes }) => {
    const cleanTitle = title.trim();
    const uid = get().user?.id;
    writeLocal(userKey('workflow_topic', uid), cleanTitle);
    const durMins = minutes && minutes > 0 ? minutes : 25;
    saveActiveTimerSnapshot(uid, null);
    set((state) => ({
      mode: 'focus',
      isActive: false,
      runAnchorMs: null,
      accumulatedMs: 0,
      selectedSubject: subject || state.selectedSubject,
      topic: cleanTitle,
      initialTime: durMins * 60,
      timeLeft: durMins * 60,
      elapsedSeconds: 0,
      penalties: 0,
    }));
  },

  openTutorWithMistake: (mistake) => {
    set({ tutorMistakeDraft: mistake });
  },

  syncClock: () => {
    const state = get();
    if (!state.isActive) return;

    const computed = computeClockSnapshot({
      mode: state.mode,
      initialTime: state.initialTime,
      accumulatedMs: state.accumulatedMs,
      runAnchorMs: state.runAnchorMs,
      isActive: true,
    });

    if (computed.isCompleted) {
      set({
        isActive: false,
        runAnchorMs: null,
        accumulatedMs: 0,
        timeLeft: 0,
        elapsedSeconds: state.initialTime,
      });
      void get().finishTimer();
      return;
    }

    if (
      computed.timeLeft !== state.timeLeft ||
      computed.elapsedSeconds !== state.elapsedSeconds
    ) {
      set({
        timeLeft: computed.timeLeft,
        elapsedSeconds: computed.elapsedSeconds,
      });
    }
  },

  tick: () => {
    get().syncClock();
  },

  finishEarly: async () => {
    const state = get();
    const computed = computeClockSnapshot({
      mode: state.mode,
      initialTime: state.initialTime,
      accumulatedMs: state.accumulatedMs,
      runAnchorMs: state.runAnchorMs,
      isActive: state.isActive,
    });
    const minsStudied = Math.max(1, Math.round(computed.elapsedSeconds / 60));
    if (state.mode === 'break') {
      get().resetTimer();
      return;
    }
    await get().finishTimer(minsStudied);
  },

  recordCompletedSession: async ({ subject, topic = '', minutes, sessionType = 'Focus', plantTree = true }) => {
    const state = get();
    const uid = state.user?.id || 'guest-local';
    const cleanDuration = Math.max(1, Math.round(minutes));
    const cleanTopic = topic.trim();
    const tag = cleanTopic ? `${sessionType} · ${cleanTopic.slice(0, 60)}` : sessionType;
    const nowIso = new Date().toISOString();

    const localRecord: StudySessionRecord = {
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      user_id: uid,
      subject,
      topic: cleanTopic,
      duration_minutes: cleanDuration,
      session_type: tag,
      created_at: nowIso,
    };

    const updatedSessions = [localRecord, ...state.sessions].slice(0, 150);
    writeLocal(userKey('workflow_sessions_v1', uid), JSON.stringify(updatedSessions));

    if (plantTree) {
      const retentionScore = Math.max(25, Math.min(100, 100 - state.penalties * 15));
      const newTree: GrownTreeEntry = {
        id: `tree_${Date.now()}`,
        subject,
        topic: cleanTopic || 'Focused Study',
        minutes: cleanDuration,
        atmosphere: state.atmosphere,
        retentionScore,
        completedAt: nowIso,
      };
      const updatedGarden = [newTree, ...state.focusGarden].slice(0, 80);
      writeLocal(userKey('workflow_focus_garden_v1', uid), JSON.stringify(updatedGarden));
      set({ focusGarden: updatedGarden, sessions: updatedSessions });
    } else {
      set({ sessions: updatedSessions });
    }

    if (state.user && !uid.startsWith('guest-')) {
      try {
        const { data } = await supabase
          .from('study_sessions')
          .insert([
            {
              user_id: uid,
              subject,
              duration_minutes: cleanDuration,
              session_type: tag,
            },
          ])
          .select()
          .single();

        if (data) {
          const merged = get().sessions.map((s) =>
            s.id === localRecord.id ? { ...data, topic: cleanTopic } : s
          );
          writeLocal(userKey('workflow_sessions_v1', uid), JSON.stringify(merged));
          set({ sessions: merged });
        }
      } catch (err) {
        console.warn('Background Supabase session sync note:', err);
      }
    }
  },

  finishTimer: async (customMinutes?: number) => {
    if (finishingTimerPromise) {
      return finishingTimerPromise;
    }

    finishingTimerPromise = (async () => {
      try {
        const state = get();
        const computed = computeClockSnapshot({
          mode: state.mode,
          initialTime: state.initialTime,
          accumulatedMs: state.accumulatedMs,
          runAnchorMs: state.runAnchorMs,
          isActive: state.isActive,
        });

        saveActiveTimerSnapshot(state.user?.id, null);
        set({ isActive: false, runAnchorMs: null, accumulatedMs: 0 });

        // Break sessions don't log study XP or plant trees
        if (state.mode === 'break') {
          triggerNovaCompletionAlarm(
            { kind: 'break', minutes: Math.max(1, Math.round(state.initialTime / 60)) },
            { voiceEnabled: state.novaVoiceEnabled }
          );
          get().showNotification('Break Complete', 'Ready for your next focus block!', 'success');
          sendNotification({
            title: 'Break Complete',
            body: 'Refreshed and ready — start your next Focus block!',
            tag: 'wf_timer_done',
            renotify: true,
            category: 'timer',
          });
          set({ timeLeft: state.initialTime, elapsedSeconds: 0 });
          return;
        }

        const effectiveElapsed = Math.max(state.elapsedSeconds, computed.elapsedSeconds);
        const durationMinutes =
          typeof customMinutes === 'number'
            ? Math.max(1, customMinutes)
            : state.mode === 'stopwatch'
            ? Math.max(1, Math.round(effectiveElapsed / 60))
            : Math.max(1, Math.round(state.initialTime / 60));

        const penaltyCount = state.penalties;
        const baseXP = durationMinutes;
        const penaltyXP = penaltyCount * 5;
        const earnedXP = Math.max(0, baseXP - penaltyXP);
        const retentionScore = Math.max(25, Math.min(100, 100 - penaltyCount * 15));

        triggerNovaCompletionAlarm(
          {
            kind: 'focus',
            subject: state.selectedSubject,
            topic: state.topic.trim(),
            minutes: durationMinutes,
            xpEarned: earnedXP,
            retentionScore,
          },
          { voiceEnabled: state.novaVoiceEnabled }
        );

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

        await get().recordCompletedSession({
          subject: state.selectedSubject,
          topic: state.topic,
          minutes: durationMinutes,
          sessionType: 'Focus',
          plantTree: true,
        });

        set({
          lastSessionSummary: debrief,
          elapsedSeconds: 0,
          timeLeft: state.mode === 'stopwatch' ? 0 : state.initialTime,
          penalties: 0,
        });

        if (!state.user) {
          return;
        }

        if (earnedXP > 0) {
          get().updateXP(earnedXP);
          get().showNotification('Session Logged & Plant Nurtured', `${durationMinutes}m recorded · ${retentionScore}% calm focus`, 'success');
          sendNotification({
            title: 'Focus Session Complete',
            body: `Well done! ${durationMinutes}m logged (${state.selectedSubject}${state.topic ? ` · ${state.topic}` : ''})`,
            tag: 'wf_timer_done',
            renotify: true,
            category: 'timer',
          });
        } else {
          get().showNotification('Session Saved', `${durationMinutes}m logged cleanly.`, 'warning');
          sendNotification({
            title: 'Session Saved',
            body: `${durationMinutes}m logged cleanly.`,
            tag: 'wf_timer_done',
            category: 'timer',
          });
        }
        get().updateStreak();

        const streakResult = useStreakStore.getState().recordStudySession();
        if (streakResult.milestoneUnlocked) {
          const m = streakResult.milestoneUnlocked;
          setTimeout(() => {
            get().showNotification(
              `${m.icon} ${m.label} Unlocked!`,
              `${m.days}-day streak milestone`,
              'success'
            );
          }, 1500);
        } else if (streakResult.streakBroken) {
          setTimeout(() => {
            get().showNotification('Streak Reset', 'Build your rhythm back today.', 'warning');
          }, 1200);
        }
      } finally {
        finishingTimerPromise = null;
      }
    })();

    return finishingTimerPromise;
  },

  fetchSessions: async () => {
    const user = get().user;
    if (!user) return;
    const local = loadLocalSessions(user.id);
    if (local.length > 0) {
      set({ sessions: local });
    }

    if (!user.id.startsWith('guest-')) {
      try {
        const { data, error } = await supabase
          .from('study_sessions')
          .select('id, user_id, subject, duration_minutes, session_type, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(100);

        if (!error && Array.isArray(data)) {
          const merged = mergeSessions(data as StudySessionRecord[], local);
          writeLocal(userKey('workflow_sessions_v1', user.id), JSON.stringify(merged));
          set({ sessions: merged, sessionsLoaded: true });
          return;
        }
      } catch (err) {
        console.warn('Sessions fetch note:', err);
      }
    }

    set({ sessionsLoaded: true });
  },

  fetchProfile: async () => {
    const user = get().user;
    if (!user || user.id.startsWith('guest-')) return;
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('xp, level, current_streak, longest_streak, last_study_date')
        .eq('id', user.id)
        .maybeSingle();

      if (data && !error) {
        let streak = data.current_streak || 0;
        if (data.last_study_date) {
          const todayStr = getLocalDateStr();
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const yesterdayStr = getLocalDateStr(yesterday);
          const lastStr = String(data.last_study_date).slice(0, 10);
          if (lastStr !== todayStr && lastStr !== yesterdayStr) {
            streak = 0;
          }
        }
        const nextXp = Math.max(get().xp, data.xp || 0);
        const nextLevel = Math.max(get().level, data.level || 1);
        const nextLongest = Math.max(get().longestStreak, data.longest_streak || 0);
        set({
          xp: nextXp,
          level: nextLevel,
          currentStreak: streak,
          longestStreak: nextLongest,
        });
        writeLocal(
          userKey('workflow_stats_v1', user.id),
          JSON.stringify({ xp: nextXp, level: nextLevel, currentStreak: streak, longestStreak: nextLongest })
        );
      }
    } catch (err) {
      console.error('Failed to fetch profile:', err);
    }
  },

  updateXP: async (gainedXP: number) => {
    const { user, xp, level, currentStreak, longestStreak } = get();
    if (!user) return false;
    const newXP = xp + gainedXP;
    const newLevel = Math.floor(newXP / 100) + 1;
    const leveledUp = newLevel > level;
    set({ xp: newXP, level: newLevel });
    writeLocal(
      userKey('workflow_stats_v1', user.id),
      JSON.stringify({ xp: newXP, level: newLevel, currentStreak, longestStreak })
    );

    if (!user.id.startsWith('guest-')) {
      try {
        const reqId = `xp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const headers = await getAuthedJsonHeaders(reqId);
        const res = await fetch('/api/progress/award', {
          method: 'POST',
          headers,
          body: JSON.stringify({ gainedXp: gainedXP, requestId: reqId }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && Number.isFinite(data?.xp)) {
          set({ xp: data.xp, level: data.level });
          writeLocal(
            userKey('workflow_stats_v1', user.id),
            JSON.stringify({ xp: data.xp, level: data.level, currentStreak, longestStreak })
          );
          return Boolean(data.leveledUp);
        }
      } catch (err) {
        console.error('Failed to update XP:', err);
      }
    }
    return leveledUp;
  },

  updateStreak: async () => {
    const { user, longestStreak, xp, level } = get();
    if (!user) return;
    const today = getLocalDateStr();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = getLocalDateStr(yesterday);

    if (user.id.startsWith('guest-')) {
      const nextStreak = Math.max(1, get().currentStreak);
      const nextLongest = Math.max(nextStreak, longestStreak);
      set({ currentStreak: nextStreak, longestStreak: nextLongest });
      return;
    }

    try {
      const headers = await getAuthedJsonHeaders();
      const res = await fetch('/api/progress/award', {
        method: 'POST',
        headers,
        body: JSON.stringify({ gainedXp: 0, markStudiedToday: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Number.isFinite(data?.currentStreak)) {
        set({ currentStreak: data.currentStreak, longestStreak: data.longestStreak });
        writeLocal(
          userKey('workflow_stats_v1', user.id),
          JSON.stringify({
            xp,
            level,
            currentStreak: data.currentStreak,
            longestStreak: data.longestStreak,
          })
        );
        return;
      }

      const { data: prof } = await supabase
        .from('user_profiles')
        .select('last_study_date, current_streak')
        .eq('id', user.id)
        .maybeSingle();

      let newStreak = 1;
      if (prof?.last_study_date) {
        const lastStr = String(prof.last_study_date).slice(0, 10);
        if (lastStr === today) return;
        if (lastStr === yesterdayStr) {
          newStreak = (prof.current_streak || 0) + 1;
        }
      }

      const newLongest = Math.max(newStreak, longestStreak);
      set({ currentStreak: newStreak, longestStreak: newLongest });
      writeLocal(
        userKey('workflow_stats_v1', user.id),
        JSON.stringify({ xp, level, currentStreak: newStreak, longestStreak: newLongest })
      );
    } catch (err) {
      console.error('Failed to update streak:', err);
    }
  },
}));
