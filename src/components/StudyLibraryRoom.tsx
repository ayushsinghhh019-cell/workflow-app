'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Users,
  ShieldCheck,
  ShieldAlert,
  Play,
  Square,
  Copy,
  Check,
  Share2,
  Flame,
  Zap,
  Sparkles,
  LogOut,
  Plus,
  BookOpen,
  Clock,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useTimerStore } from '@/store/useTimerStore';
import {
  sanitizeRoomCode,
  generateBatchRoomCode,
  buildStudyInviteUrl,
  buildStudyInviteMessage,
  shareStudyInvite,
  readPendingInviteMeta,
  clearPendingInviteMeta,
} from '@/lib/study-invite';
import confetti from 'canvas-confetti';

interface StudyLibraryRoomProps {
  initialRoomCode?: string | null;
}

interface PeerPresence {
  clientKey: string;
  name: string;
  exam: string;
  subject: string;
  goal: string;
  status: 'lobby' | 'focusing' | 'completed';
  startedAtMs: number | null;
  durationMins: number;
  strictPact: boolean;
  tabSlips: number;
}

interface FeedEvent {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warn' | 'nudge';
  timeLabel: string;
}

const PRESET_HALLS = [
  { id: 'JEE-GRIND', title: 'JEE Physics & Maths Hall', tag: 'Silent Deep Work' },
  { id: 'NEET-BIO', title: 'NEET NCERT & Bio Hall', tag: 'Silent Deep Work' },
  { id: 'NIGHT-LIB', title: 'All-India Midnight Library', tag: 'Late Night Sprint' },
];

const SUBJECT_LIST = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'NCERT Revision', 'Deep Work'];
const DURATION_OPTIONS = [25, 45, 60, 90];

function formatRemaining(startedAtMs: number | null, durationMins: number, nowMs: number): string {
  if (!startedAtMs) return `${durationMins}:00`;
  const totalSec = Math.max(0, Math.ceil((startedAtMs + durationMins * 60_000 - nowMs) / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function StudyLibraryRoom({ initialRoomCode }: StudyLibraryRoomProps) {
  const { user, coopRoomCode, setCoopRoomCode, updateXP, recordCompletedSession, updateStreak, showNotification } = useTimerStore();

  const playerName =
    (typeof window !== 'undefined' &&
      (localStorage.getItem(user?.id ? `workflow_name_${user.id}` : 'workflow_name') ||
        localStorage.getItem('workflow_name'))) ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Scholar';

  const playerExam =
    (typeof window !== 'undefined' &&
      (localStorage.getItem(user?.id ? `workflow_exam_${user.id}` : 'workflow_exam') ||
        localStorage.getItem('workflow_exam'))) ||
    user?.user_metadata?.target_exam ||
    '';

  const [activeRoom, setActiveRoom] = useState<string | null>(() => {
    const seed = initialRoomCode || coopRoomCode;
    if (seed) return sanitizeRoomCode(seed);
    return null;
  });
  const [customRoomInput, setCustomRoomInput] = useState('');
  const [subject, setSubject] = useState('Physics');
  const [goal, setGoal] = useState('');
  const [durationMins, setDurationMins] = useState(45);
  const [strictPact, setStrictPact] = useState(true);

  useEffect(() => {
    const meta = readPendingInviteMeta();
    if (!meta || meta.kind !== 'room') return;
    if (meta.subject && SUBJECT_LIST.includes(meta.subject)) {
      setSubject(meta.subject);
    }
    if (meta.durationMins && DURATION_OPTIONS.includes(meta.durationMins)) {
      setDurationMins(meta.durationMins);
    }
    clearPendingInviteMeta();
  }, []);

  useEffect(() => {
    setCoopRoomCode(activeRoom);
  }, [activeRoom, setCoopRoomCode]);

  const [status, setStatus] = useState<'lobby' | 'focusing' | 'completed'>('lobby');
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [tabSlips, setTabSlips] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedInvite, setCopiedInvite] = useState(false);

  const [peers, setPeers] = useState<PeerPresence[]>([]);
  const [feed, setFeed] = useState<FeedEvent[]>([]);

  const channelRef = useRef<any>(null);
  const completedRef = useRef(false);
  const lastNudgeSentRef = useRef(0);
  const clientKeyRef = useRef<string>(
    user?.id || `guest_${Math.random().toString(36).slice(2, 8)}`,
  );

  useEffect(() => {
    if (user?.id) clientKeyRef.current = user.id;
  }, [user?.id]);

  useEffect(() => {
    if (initialRoomCode) {
      setActiveRoom(sanitizeRoomCode(initialRoomCode));
      clearPendingInviteMeta();
    }
  }, [initialRoomCode]);

  const pushFeed = useCallback((text: string, tone: FeedEvent['tone'] = 'info') => {
    const timeLabel = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setFeed((prev) => [
      { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, text, tone, timeLabel },
      ...prev.slice(0, 7),
    ]);
  }, []);

  const buildMyPresence = useCallback(
    (override?: Partial<PeerPresence>): PeerPresence => ({
      clientKey: clientKeyRef.current,
      name: playerName,
      exam: playerExam ? playerExam.toUpperCase() : 'ASPIRANT',
      subject,
      goal: goal.trim(),
      status,
      startedAtMs,
      durationMins,
      strictPact,
      tabSlips,
      ...override,
    }),
    [playerName, playerExam, subject, goal, status, startedAtMs, durationMins, strictPact, tabSlips],
  );

  const broadcastEvent = useCallback(
    (event: string, payload: Record<string, any>) => {
      if (!channelRef.current) return;
      void channelRef.current.send({ type: 'broadcast', event, payload });
    },
    [],
  );

  const finishStudySprint = useCallback(
    async (completedFully: boolean) => {
      if (completedRef.current) return;
      completedRef.current = true;

      const elapsedMins =
        startedAtMs && !completedFully
          ? Math.max(1, Math.floor((Date.now() - startedAtMs) / 60_000))
          : durationMins;

      setStatus(completedFully ? 'completed' : 'lobby');
      setStartedAtMs(null);

      const cleanPact = completedFully && strictPact && tabSlips === 0;
      const bonusXP = cleanPact ? 25 : 0;

      if (completedFully) {
        await recordCompletedSession({
          subject,
          topic: goal.trim() || `Study Room · ${activeRoom}`,
          minutes: elapsedMins,
          sessionType: 'Study Room',
          plantTree: true,
        });
        if (bonusXP > 0) await updateXP(bonusXP);
        await updateStreak();

        confetti({
          particleCount: 95,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#312e81', '#059669', '#d97706'],
        });

        showNotification(
          cleanPact ? 'Clean Streak Pact Completed!' : 'Study Room Sprint Done',
          `${elapsedMins}m ${subject} logged${bonusXP > 0 ? ` (+${bonusXP} Pact XP)` : ''}.`,
          'success',
        );
        broadcastEvent('room_activity', {
          text: `${playerName} finished ${elapsedMins}m of ${subject}${cleanPact ? ' with Clean Pact!' : '.'}`,
          tone: 'success',
        });
        pushFeed(
          `You finished ${elapsedMins}m of ${subject}${cleanPact ? ' (+25 Pact XP)' : '.'}`,
          'success',
        );
      } else {
        showNotification(
          'Left Active Sprint',
          elapsedMins >= 5 ? `${elapsedMins}m logged before stopping.` : 'Stopped under 5m — zero distraction.',
          'warning',
        );
        broadcastEvent('room_activity', {
          text: `${playerName} stepped out of sprint.`,
          tone: 'warn',
        });
      }

      if (channelRef.current) {
        void channelRef.current.track(
          buildMyPresence({
            status: completedFully ? 'completed' : 'lobby',
            startedAtMs: null,
          }),
        );
      }
    },
    [
      startedAtMs,
      durationMins,
      strictPact,
      tabSlips,
      recordCompletedSession,
      subject,
      goal,
      activeRoom,
      updateXP,
      updateStreak,
      showNotification,
      broadcastEvent,
      playerName,
      pushFeed,
      buildMyPresence,
    ],
  );

  // Local 1-second timer tick while inside a live room
  useEffect(() => {
    if (!activeRoom) return;
    const id = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (status === 'focusing' && startedAtMs && now >= startedAtMs + durationMins * 60_000) {
        void finishStudySprint(true);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [activeRoom, status, startedAtMs, durationMins, finishStudySprint]);

  // Strict Streak Pact tab-switch monitor
  useEffect(() => {
    if (!activeRoom || status !== 'focusing' || !strictPact) return;

    const onVisibility = () => {
      if (document.hidden) {
        setTabSlips((prev) => {
          const next = prev + 1;
          broadcastEvent('room_activity', {
            text: `${playerName} broke focus tab (Streak Pact alert #${next})`,
            tone: 'warn',
          });
          pushFeed(`Tab slip #${next} noted under Strict Pact.`, 'warn');
          if (channelRef.current) {
            void channelRef.current.track(buildMyPresence({ tabSlips: next }));
          }
          return next;
        });
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [activeRoom, status, strictPact, broadcastEvent, playerName, pushFeed, buildMyPresence]);

  // Subscribe to Supabase Realtime Presence + Nudge/Activity broadcasts
  useEffect(() => {
    if (!activeRoom) {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      setPeers([]);
      return;
    }

    const myKey = clientKeyRef.current;
    const channel = supabase.channel(`library_room_${activeRoom}`, {
      config: { presence: { key: myKey } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState() as Record<string, PeerPresence[]>;
        const list: PeerPresence[] = [];
        Object.entries(state).forEach(([key, arr]) => {
          if (Array.isArray(arr) && arr.length > 0 && key !== myKey) {
            list.push(arr[0]);
          }
        });
        setPeers(list);
      })
      .on('broadcast', { event: 'nudge' }, ({ payload }: any) => {
        if (!payload || typeof payload !== 'object') return;
        const fromName = String(payload.fromName || 'A classmate').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 32) || 'A classmate';
        const toName = payload.toName ? String(payload.toName).replace(/[\r\n\t]+/g, ' ').trim().slice(0, 32) : null;
        const label = String(payload.label || 'Lock in — stay off distractions!').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80);
        const targetMatch = !payload.toKey || payload.toKey === myKey;
        if (targetMatch && payload.fromKey !== myKey) {
          showNotification(`${fromName} nudged you`, label, 'success');
        }
        if (payload.fromKey !== myKey) {
          pushFeed(
            toName
              ? `${fromName} sent "${label}" to ${toName}`
              : `${fromName} pulsed the room: "${label}"`,
            'nudge',
          );
        }
      })
      .on('broadcast', { event: 'room_activity' }, ({ payload }: any) => {
        if (payload?.text) {
          const cleanText = String(payload.text).replace(/[\r\n\t]+/g, ' ').trim().slice(0, 140);
          const allowedTone = ['info', 'success', 'warn', 'nudge'].includes(payload.tone) ? payload.tone : 'info';
          if (cleanText) pushFeed(cleanText, allowedTone);
        }
      })
      .subscribe(async (subStatus) => {
        if (subStatus === 'SUBSCRIBED') {
          await channel.track(buildMyPresence());
          pushFeed(`Entered Study Hall ${activeRoom}`, 'info');
        }
      });

    channelRef.current = channel;

    return () => {
      void channel.untrack();
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoom]);

  // Debounce Realtime metadata broadcasts (400ms) so typing goals never causes N^2 WebSocket storms
  useEffect(() => {
    if (!channelRef.current || !activeRoom) return;
    const t = setTimeout(() => {
      if (channelRef.current) {
        void channelRef.current.track(buildMyPresence());
      }
    }, 400);
    return () => clearTimeout(t);
  }, [subject, goal, durationMins, strictPact, activeRoom, buildMyPresence]);

  const handleJoinRoom = (id: string) => {
    const clean = sanitizeRoomCode(id);
    if (!clean) return;
    setStatus('lobby');
    setStartedAtMs(null);
    setTabSlips(0);
    completedRef.current = false;
    setFeed([]);
    setActiveRoom(clean);
  };

  const handleCreateCustomRoom = () => {
    const typed = sanitizeRoomCode(customRoomInput);
    const nextCode = typed || generateBatchRoomCode(subject);
    setCustomRoomInput('');
    handleJoinRoom(nextCode);
  };

  const handleStartSprint = () => {
    const now = Date.now();
    completedRef.current = false;
    setTabSlips(0);
    setStartedAtMs(now);
    setNowMs(now);
    setStatus('focusing');
    if (channelRef.current) {
      void channelRef.current.track(
        buildMyPresence({
          status: 'focusing',
          startedAtMs: now,
          tabSlips: 0,
        }),
      );
      if (peers.length <= 25) {
        broadcastEvent('room_activity', {
          text: `${playerName} locked in for ${durationMins}m (${subject})`,
          tone: 'info',
        });
      }
    }
    pushFeed(`Locked in for ${durationMins}m · ${subject}`, 'info');
  };

  const handleSendNudge = (label: string, target?: PeerPresence) => {
    const now = Date.now();
    if (now - lastNudgeSentRef.current < 3000) {
      showNotification('Easy on nudges', 'Wait 3 seconds before sending another nudge.', 'warning');
      return;
    }
    lastNudgeSentRef.current = now;
    broadcastEvent('nudge', {
      fromKey: clientKeyRef.current,
      fromName: playerName,
      toKey: target?.clientKey || null,
      toName: target?.name || null,
      label,
    });
    pushFeed(
      target ? `Sent "${label}" to ${target.name}` : `Sent "${label}" to the room`,
      'nudge',
    );
  };

  const handleCopyInvite = () => {
    if (!activeRoom || typeof window === 'undefined') return;
    const url = buildStudyInviteUrl({
      origin: window.location.origin,
      roomCode: activeRoom,
      hostName: playerName,
      subject,
      durationMins,
    });
    const msg = buildStudyInviteMessage({
      roomCode: activeRoom,
      url,
      hostName: playerName,
      subject,
      durationMins,
    });
    void navigator.clipboard?.writeText(msg);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2200);
    showNotification('Room Invite Copied', `Share ${activeRoom} with classmates.`, 'success');
  };

  const handleNativeShare = async () => {
    if (!activeRoom) return;
    const result = await shareStudyInvite({
      roomCode: activeRoom,
      hostName: playerName,
      subject,
      durationMins,
    });
    if (result.outcome === 'shared') {
      showNotification('Invite Shared', `Batchmates can tap your link to enter ${activeRoom}.`, 'success');
    } else if (result.outcome === 'copied') {
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2200);
      showNotification('Room Invite Copied', `Share ${activeRoom} in WhatsApp, Telegram, or Instagram.`, 'success');
    }
  };

  const handleWhatsAppInvite = () => {
    if (!activeRoom || typeof window === 'undefined') return;
    const url = buildStudyInviteUrl({
      origin: window.location.origin,
      roomCode: activeRoom,
      hostName: playerName,
      subject,
      durationMins,
    });
    const msg = buildStudyInviteMessage({
      roomCode: activeRoom,
      url,
      hostName: playerName,
      subject,
      durationMins,
    });
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
  };

  if (!activeRoom) {
    return (
      <div className="space-y-5">
        {/* Preset Halls */}
        <div className="card p-5 sm:p-7 space-y-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
              Open Co-Focus Halls
            </p>
            <h2 className="text-lg font-bold mt-1" style={{ color: 'var(--text-1)' }}>
              Drop Into a Live Study Room
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--text-2)' }}>
              Silent accountability with fellow aspirants—see live timers, send silent nudges, and earn bonus XP for zero tab switches.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PRESET_HALLS.map((hall) => (
              <button
                key={hall.id}
                type="button"
                onClick={() => handleJoinRoom(hall.id)}
                className="p-4 rounded-2xl border text-left transition-all hover:scale-[1.01] active:scale-[0.99]"
                style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)' }}
              >
                <div className="flex items-center justify-between mb-2">
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                    style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                  >
                    {hall.tag}
                  </span>
                  <Users size={15} style={{ color: 'var(--accent)' }} />
                </div>
                <div className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                  {hall.title}
                </div>
                <div className="text-[11px] font-mono mt-1" style={{ color: 'var(--text-3)' }}>
                  Room: {hall.id}
                </div>
              </button>
            ))}
          </div>

          {/* Custom / Coaching Cohort Room */}
          <div
            className="pt-5 border-t flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <input
              type="text"
              value={customRoomInput}
              onChange={(e) => setCustomRoomInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateCustomRoom()}
              placeholder="Enter batch code (e.g. ALLEN-B2) or leave blank for new room"
              className="input-premium flex-1 text-base sm:text-xs font-mono uppercase"
              style={{ height: 44 }}
            />
            <button onClick={handleCreateCustomRoom} className="btn-primary h-11 px-5 shrink-0">
              <Plus size={16} />
              {customRoomInput.trim() ? 'Join / Create Room' : 'New Private Room'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const allDeskOccupants: PeerPresence[] = [buildMyPresence(), ...peers];
  const focusingCount = allDeskOccupants.filter((p) => p.status === 'focusing').length;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      {/* Room Header & Invite Bar */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
            >
              <BookOpen size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base" style={{ color: 'var(--text-1)' }}>
                  Room {activeRoom}
                </span>
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full"
                  style={{ background: 'rgba(5,150,105,0.12)', color: 'var(--color-success)' }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {allDeskOccupants.length} Online · {focusingCount} Locked In
                </span>
              </div>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>
                Zero noisy chat — share this link in your coaching group to study live together.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="btn-primary h-9 px-3.5 text-xs"
            >
              <Share2 size={14} /> 1-Tap Share
            </button>
            <button
              type="button"
              onClick={handleWhatsAppInvite}
              className="px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5"
              style={{
                background: 'rgba(5,150,105,0.08)',
                borderColor: 'rgba(5,150,105,0.25)',
                color: 'var(--color-success)',
              }}
            >
              WhatsApp
            </button>
            <button type="button" onClick={handleCopyInvite} className="btn-secondary h-9 px-3 text-xs">
              {copiedInvite ? <Check size={14} style={{ color: 'var(--color-success)' }} /> : <Copy size={14} />}
              {copiedInvite ? 'Copied' : 'Copy Link'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (status === 'focusing') void finishStudySprint(false);
                setActiveRoom(null);
              }}
              className="px-3 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1"
              style={{ borderColor: 'var(--border-default)', color: 'var(--text-3)' }}
            >
              <LogOut size={13} /> Leave
            </button>
          </div>
        </div>

        {/* My Desk Controls */}
        <div
          className="pt-4 border-t grid grid-cols-1 lg:grid-cols-12 gap-3 items-end"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-3)' }}>
              Subject
            </label>
            <select
              value={subject}
              disabled={status === 'focusing'}
              onChange={(e) => setSubject(e.target.value)}
              className="input-premium text-sm"
              style={{ height: 42 }}
            >
              {SUBJECT_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4">
            <label className="block text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-3)' }}>
              Desk Goal (Visible to peers)
            </label>
            <input
              type="text"
              value={goal}
              disabled={status === 'focusing'}
              onChange={(e) => setGoal(e.target.value.slice(0, 60))}
              placeholder="e.g. Electrostatics 25 PYQs"
              className="input-premium text-sm"
              style={{ height: 42 }}
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-3)' }}>
              Sprint Length
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {DURATION_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={status === 'focusing'}
                  onClick={() => setDurationMins(m)}
                  className="py-2 rounded-xl border text-xs font-bold transition-colors disabled:opacity-60"
                  style={{
                    background: durationMins === m ? 'var(--accent)' : 'var(--surface-3)',
                    borderColor: durationMins === m ? 'var(--accent)' : 'var(--border-default)',
                    color: durationMins === m ? '#fff' : 'var(--text-2)',
                  }}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 flex items-center gap-2">
            {status === 'focusing' ? (
              <button
                type="button"
                onClick={() => void finishStudySprint(false)}
                className="w-full h-[42px] rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 border"
                style={{
                  background: 'rgba(220,38,38,0.08)',
                  borderColor: 'rgba(220,38,38,0.25)',
                  color: 'var(--color-danger)',
                }}
              >
                <Square size={13} fill="currentColor" /> Stop
              </button>
            ) : (
              <button type="button" onClick={handleStartSprint} className="btn-primary w-full h-[42px] text-xs">
                <Play size={14} fill="currentColor" /> Lock In
              </button>
            )}
          </div>
        </div>

        {/* Streak Pact + Quick Room Nudges */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={status === 'focusing'}
            onClick={() => setStrictPact((v) => !v)}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors disabled:opacity-70"
            style={{
              background: strictPact ? 'rgba(5,150,105,0.08)' : 'var(--surface-3)',
              borderColor: strictPact ? 'rgba(5,150,105,0.28)' : 'var(--border-default)',
              color: strictPact ? 'var(--color-success)' : 'var(--text-2)',
            }}
          >
            <ShieldCheck size={14} />
            Streak Pact: {strictPact ? 'ON (+25 Bonus XP · Tab-Switch Tracked)' : 'OFF'}
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold mr-1" style={{ color: 'var(--text-3)' }}>
              Silent Room Nudge:
            </span>
            {[
              { label: 'Lock In 🔥', icon: Flame },
              { label: 'Stay Awake ⚡', icon: Zap },
              { label: 'Great Pace 👏', icon: Sparkles },
            ].map(({ label, icon: Icon }) => (
              <button
                key={label}
                type="button"
                onClick={() => handleSendNudge(label)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-transform active:scale-95"
                style={{
                  background: 'var(--surface-2)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-2)',
                }}
              >
                <Icon size={11} style={{ color: 'var(--accent)' }} />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Study Desks Grid + Activity Pulse */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {allDeskOccupants.map((desk) => {
            const isMe = desk.clientKey === clientKeyRef.current;
            const remaining = formatRemaining(desk.startedAtMs, desk.durationMins, nowMs);
            const cleanPact = desk.strictPact && desk.tabSlips === 0;

            return (
              <div
                key={desk.clientKey}
                className="card p-4 flex flex-col justify-between gap-3 relative"
                style={{
                  borderColor: isMe ? 'var(--accent)' : 'var(--border-default)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0"
                      style={{ background: isMe ? 'var(--accent)' : '#4f46e5' }}
                    >
                      {desk.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate" style={{ color: 'var(--text-1)' }}>
                        {desk.name} {isMe && <span className="text-[11px] font-semibold opacity-70">(You)</span>}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--text-3)' }}>
                        {desk.subject} {desk.exam ? `· ${desk.exam}` : ''}
                      </div>
                    </div>
                  </div>

                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0 inline-flex items-center gap-1"
                    style={{
                      background:
                        desk.status === 'focusing'
                          ? 'rgba(5,150,105,0.12)'
                          : desk.status === 'completed'
                          ? 'var(--accent-subtle)'
                          : 'var(--surface-3)',
                      color:
                        desk.status === 'focusing'
                          ? 'var(--color-success)'
                          : desk.status === 'completed'
                          ? 'var(--accent)'
                          : 'var(--text-3)',
                    }}
                  >
                    <Clock size={10} />
                    {desk.status === 'focusing'
                      ? remaining
                      : desk.status === 'completed'
                      ? 'Done ✓'
                      : 'In Lobby'}
                  </span>
                </div>

                {desk.goal && (
                  <div
                    className="text-xs px-2.5 py-1.5 rounded-xl truncate"
                    style={{ background: 'var(--surface-0)', color: 'var(--text-2)' }}
                  >
                    🎯 {desk.goal}
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <span
                    className="text-[11px] font-semibold inline-flex items-center gap-1"
                    style={{
                      color: !desk.strictPact
                        ? 'var(--text-3)'
                        : cleanPact
                        ? 'var(--color-success)'
                        : 'var(--color-warning)',
                    }}
                  >
                    {cleanPact ? <ShieldCheck size={12} /> : <ShieldAlert size={12} />}
                    {!desk.strictPact
                      ? 'Casual Mode'
                      : cleanPact
                      ? 'Pact Intact'
                      : `${desk.tabSlips} tab slip${desk.tabSlips === 1 ? '' : 's'}`}
                  </span>

                  {!isMe && (
                    <button
                      type="button"
                      onClick={() => handleSendNudge('Lock In 🔥', desk)}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg border"
                      style={{
                        background: 'var(--surface-3)',
                        borderColor: 'var(--border-default)',
                        color: 'var(--accent)',
                      }}
                    >
                      Nudge 🔥
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Room Activity Pulse */}
        <div className="card p-4 space-y-3 h-fit">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
              Room Activity Feed
            </span>
            <span className="text-[10px] font-semibold" style={{ color: 'var(--accent)' }}>
              Realtime
            </span>
          </div>

          {feed.length === 0 ? (
            <p className="text-xs py-4 text-center" style={{ color: 'var(--text-3)' }}>
              Tap <strong>Lock In</strong> or share the room link to see live activity.
            </p>
          ) : (
            <div className="space-y-2">
              {feed.map((item) => (
                <div
                  key={item.id}
                  className="text-xs p-2.5 rounded-xl border flex items-start justify-between gap-2"
                  style={{
                    background: 'var(--surface-0)',
                    borderColor:
                      item.tone === 'warn'
                        ? 'rgba(217,119,6,0.28)'
                        : item.tone === 'success'
                        ? 'rgba(5,150,105,0.25)'
                        : 'var(--border-subtle)',
                    color: 'var(--text-2)',
                  }}
                >
                  <span className="leading-snug">{item.text}</span>
                  <span className="text-[10px] shrink-0 opacity-60 tabular-nums">{item.timeLabel}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
