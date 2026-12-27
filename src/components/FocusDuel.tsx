'use client';

import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Swords,
  Trophy,
  Heart,
  HeartCrack,
  ShieldAlert,
  Copy,
  Check,
  Share2,
  Play,
  Users,
  Bot,
  RotateCcw,
  ArrowLeft,
  Clock,
  Lock,
} from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';
import { supabase } from '@/lib/supabase';
import { soundscapeEngine } from '@/lib/soundscape';
import { triggerNovaCompletionAlarm } from '@/lib/nova-alarm';
import StudyLibraryRoom from '@/components/StudyLibraryRoom';
import confetti from 'canvas-confetti';

interface FocusDuelProps {
  initialRoomCode?: string | null;
  initialLibraryRoom?: string | null;
}

type ArenaTab = 'library' | 'duel';
type Stage = 'configure' | 'wait' | 'live' | 'ended';
type MatchMode = 'friend' | 'pacer';

const PACER_PROFILES = [
  { name: 'Dev Patel', title: 'JEE Study Pacer · 95% focus' },
  { name: 'Ananya Verma', title: 'NEET Study Pacer · 98% focus' },
];

export default function FocusDuel({ initialRoomCode, initialLibraryRoom }: FocusDuelProps) {
  const { user, xp, updateXP, recordCompletedSession, updateStreak, showNotification } = useTimerStore();

  const [arenaTab, setArenaTab] = useState<ArenaTab>(
    initialRoomCode && !initialLibraryRoom ? 'duel' : 'library',
  );
  const [stage, setStage] = useState<Stage>('configure');
  const [matchMode, setMatchMode] = useState<MatchMode>(initialRoomCode ? 'friend' : 'friend');
  const [selectedDuration, setSelectedDuration] = useState<number>(25);
  const [selectedWager, setSelectedWager] = useState<number>(50);
  const [selectedSubject, setSelectedSubject] = useState<string>('Physics');

  const [roomCode, setRoomCode] = useState<string>(
    initialRoomCode || `FLOW-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [joinCodeInput, setJoinCodeInput] = useState<string>(initialRoomCode || '');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Realtime Waiting Room & Live Match Sync
  const [friendName, setFriendName] = useState<string | null>(null);
  const [friendJoined, setFriendJoined] = useState<boolean>(false);
  const channelRef = useRef<any>(null);

  // Live Match state
  const [countdownNum, setCountdownNum] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(25 * 60);
  const [playerHearts, setPlayerHearts] = useState<number>(3);
  const [rivalHearts, setRivalHearts] = useState<number>(3);
  const [playerPenalties, setPlayerPenalties] = useState<number>(0);
  const [rivalPenalties, setRivalPenalties] = useState<number>(0);
  const [duelResult, setDuelResult] = useState<'win' | 'loss'>('win');
  const [screenFlash, setScreenFlash] = useState<boolean>(false);
  const matchSettledRef = useRef<boolean>(false);
  const duelEndAtMsRef = useRef<number | null>(null);
  const duelDurationSecRef = useRef<number>(25 * 60);

  const playerDisplayName =
    (typeof window !== 'undefined' && localStorage.getItem('workflow_name')) ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'You';

  const activePacer = PACER_PROFILES[0];
  const opponentName = matchMode === 'pacer' ? activePacer.name : friendName || 'Waiting Friend';

  useEffect(() => {
    if (initialLibraryRoom) {
      setArenaTab('library');
    } else if (initialRoomCode) {
      const normalized = initialRoomCode.trim().toUpperCase();
      setArenaTab('duel');
      setRoomCode(normalized);
      setJoinCodeInput(normalized);
      setMatchMode('friend');
      setStage('wait');
      try {
        sessionStorage.removeItem('workflow_pending_duel');
      } catch {}
    }
  }, [initialRoomCode, initialLibraryRoom]);

  // Supabase Realtime private room synchronization during Wait & Live stages
  useEffect(() => {
    if ((stage !== 'wait' && stage !== 'live') || matchMode !== 'friend' || !roomCode) {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      return;
    }

    const clientKey = user?.id || `anon_${playerDisplayName}_${Math.random().toString(36).slice(2, 6)}`;
    const channel = supabase.channel(`duel_room_${roomCode}`, {
      config: { presence: { key: clientKey } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState() as Record<string, any[]>;
        const others: any[] = [];
        Object.entries(state).forEach(([k, entries]) => {
          if (k !== clientKey && Array.isArray(entries) && entries.length > 0) {
            others.push(entries[0]);
          }
        });
        if (others.length > 0) {
          setFriendJoined(true);
          setFriendName(others[0]?.name || 'Classmate');
        } else {
          setFriendJoined(false);
          setFriendName(null);
        }
      })
      .on('broadcast', { event: 'start_match' }, ({ payload }: any) => {
        if (payload?.duration) setSelectedDuration(Number(payload.duration));
        if (payload?.subject) setSelectedSubject(String(payload.subject));
        beginLiveCountdown(Number(payload?.duration) || selectedDuration);
      })
      .on('broadcast', { event: 'heart_lost' }, ({ payload }: any) => {
        if (payload?.sender !== clientKey) {
          setRivalPenalties((p) => p + 1);
          setRivalHearts((prev) => {
            const next = Math.max(0, prev - 1);
            if (next <= 0) {
              finalizeMatch('win', 'Your friend lost focus 3 times!');
            }
            return next;
          });
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            name: playerDisplayName,
            duration: selectedDuration,
            subject: selectedSubject,
          });
        }
      });

    channelRef.current = channel;
    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, matchMode, roomCode]);

  const beginLiveCountdown = (mins: number) => {
    soundscapeEngine.unlockAudio();
    matchSettledRef.current = false;
    duelEndAtMsRef.current = null;
    duelDurationSecRef.current = mins * 60;
    setTimeLeft(mins * 60);
    setPlayerHearts(3);
    setRivalHearts(3);
    setPlayerPenalties(0);
    setRivalPenalties(0);
    setCountdownNum(3);
    setStage('live');
  };

  const finalizeMatch = async (result: 'win' | 'loss', reasonText?: string) => {
    if (matchSettledRef.current) return;
    matchSettledRef.current = true;
    duelEndAtMsRef.current = null;
    setStage('ended');
    setDuelResult(result);

    if (result === 'win') {
      const rewardXP = selectedWager * 2;
      triggerNovaCompletionAlarm(
        {
          kind: 'duel',
          subject: selectedSubject,
          minutes: selectedDuration,
          xpEarned: rewardXP,
        },
        { voiceEnabled: useTimerStore.getState().novaVoiceEnabled }
      );
      await updateXP(rewardXP);
      await recordCompletedSession({
        subject: selectedSubject,
        topic: matchMode === 'friend' ? `Private Duel · ${roomCode}` : `Focus Duel vs ${opponentName}`,
        minutes: selectedDuration,
        sessionType: 'Duel',
        plantTree: true,
      });
      await updateStreak();
      confetti({
        particleCount: 110,
        spread: 65,
        origin: { y: 0.55 },
        colors: ['#312e81', '#4f46e5', '#059669'],
      });
      showNotification('Focus Sprint Complete', `+${rewardXP} XP · ${selectedDuration}m logged.`, 'success');
    } else {
      showNotification('Focus Broken', reasonText || 'Stay locked on the study tab next sprint.', 'warning');
    }
  };

  // Live Match Countdown -> Wall-clock accurate timer
  useEffect(() => {
    if (stage !== 'live') return;

    if (countdownNum > 0) {
      const t = setTimeout(() => setCountdownNum((n) => n - 1), 900);
      return () => clearTimeout(t);
    }

    if (!duelEndAtMsRef.current) {
      duelEndAtMsRef.current = Date.now() + duelDurationSecRef.current * 1000;
    }

    const syncDuelClock = () => {
      const endAt = duelEndAtMsRef.current;
      if (!endAt) return;
      const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining <= 0) {
        void finalizeMatch('win');
        return;
      }
      if (matchMode === 'pacer' && Math.random() < 0.002) {
        setRivalHearts((rPrev) => {
          const nextR = Math.max(0, rPrev - 1);
          setRivalPenalties((p) => p + 1);
          if (nextR <= 0) {
            void finalizeMatch('win', `${activePacer.name} broke focus first!`);
          }
          return nextR;
        });
      }
    };

    syncDuelClock();
    const interval = setInterval(syncDuelClock, 500);
    document.addEventListener('visibilitychange', syncDuelClock);
    window.addEventListener('focus', syncDuelClock);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', syncDuelClock);
      window.removeEventListener('focus', syncDuelClock);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, countdownNum, matchMode]);

  // Anti-cheat tab switch detector during active Live Match
  useEffect(() => {
    if (stage !== 'live' || countdownNum > 0) return;

    const handleVisibility = () => {
      if (document.hidden) {
        setScreenFlash(true);
        setTimeout(() => setScreenFlash(false), 600);
        setPlayerPenalties((prev) => prev + 1);

        if (matchMode === 'friend' && channelRef.current) {
          const clientKey = user?.id || `anon_${playerDisplayName}`;
          channelRef.current.send({
            type: 'broadcast',
            event: 'heart_lost',
            payload: { sender: clientKey },
          });
        }

        setPlayerHearts((prev) => {
          const next = prev - 1;
          if (next <= 0) {
            finalizeMatch('loss', 'Left focus tab 3 times.');
          } else {
            showNotification('Tab Switch Noted', '1 heart lost — stay focused on the sprint.', 'warning');
          }
          return Math.max(0, next);
        });
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, countdownNum, matchMode]);

  const handleEnterWaitStage = () => {
    if (matchMode === 'pacer') {
      setStage('wait');
      return;
    }
    const cleanJoin = joinCodeInput.trim().toUpperCase();
    if (cleanJoin) {
      setRoomCode(cleanJoin);
    } else {
      const fresh = `FLOW-${Math.floor(1000 + Math.random() * 9000)}`;
      setRoomCode(fresh);
    }
    setStage('wait');
  };

  const handleLaunchLiveMatch = async () => {
    if (matchMode === 'friend' && channelRef.current) {
      await channelRef.current.send({
        type: 'broadcast',
        event: 'start_match',
        payload: { duration: selectedDuration, subject: selectedSubject },
      });
    }
    beginLiveCountdown(selectedDuration);
  };

  const handleCopyInvite = () => {
    const inviteUrl = `${window.location.origin}/?duel=${roomCode}`;
    navigator.clipboard.writeText(
      `Join my ${selectedDuration}m Focus Duel (${selectedSubject}) on Study Flow AI!\nRoom: ${roomCode}\nLink: ${inviteUrl}`
    );
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2400);
    showNotification('Private Invite Copied', `Room ${roomCode} link copied.`, 'success');
  };

  const handleWhatsAppShare = () => {
    const inviteUrl = `${window.location.origin}/?duel=${roomCode}`;
    const msg = `Join my ${selectedDuration}m Focus Duel on Study Flow AI! Room ${roomCode}: ${inviteUrl}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const currentStageIndex = stage === 'configure' ? 1 : stage === 'wait' ? 2 : 3;

  return (
    <div className="page-shell space-y-6 relative">
      {screenFlash && (
        <div
          className="fixed inset-0 pointer-events-none z-[100]"
          style={{ background: 'rgba(220, 38, 38, 0.22)' }}
        />
      )}

      {/* Header + Mode Switcher */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pr-11 md:pr-0">
        <div>
          <p className="section-eyebrow">Live Co-Focus &amp; Arena</p>
          <h1 className="page-title mt-1">
            {arenaTab === 'library' ? 'Virtual Study Library' : '1v1 Deep-Work Sprints'}
          </h1>
          <p className="page-subtitle">
            {arenaTab === 'library'
              ? 'Study alongside friends in real time with Streak Pact accountability.'
              : 'Stay locked in with a private classmate room or solo study pacer.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-end">
          {/* Library vs 1v1 Duel Toggle */}
          <div
            className="inline-flex items-center p-1 rounded-full border"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
          >
            <button
              type="button"
              onClick={() => setArenaTab('library')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors"
              style={{
                background: arenaTab === 'library' ? 'var(--accent)' : 'transparent',
                color: arenaTab === 'library' ? '#FFFFFF' : 'var(--text-3)',
              }}
            >
              <Users size={13} />
              Study Rooms
            </button>
            <button
              type="button"
              onClick={() => setArenaTab('duel')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors"
              style={{
                background: arenaTab === 'duel' ? 'var(--accent)' : 'transparent',
                color: arenaTab === 'duel' ? '#FFFFFF' : 'var(--text-3)',
              }}
            >
              <Swords size={13} />
              1v1 Duel
            </button>
          </div>

          {/* 1v1 Stage Indicator */}
          {arenaTab === 'duel' && (
            <div
              className="inline-flex items-center gap-1.5 p-1.5 rounded-full border"
              style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
            >
              {[
                { num: 1, label: 'Configure' },
                { num: 2, label: 'Wait' },
                { num: 3, label: 'Live Match' },
              ].map((step) => {
                const active = currentStageIndex === step.num;
                const done = currentStageIndex > step.num;
                return (
                  <div
                    key={step.num}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors"
                    style={{
                      background: active ? 'var(--accent)' : done ? 'var(--accent-subtle)' : 'transparent',
                      color: active ? '#FFFFFF' : done ? 'var(--accent)' : 'var(--text-3)',
                    }}
                  >
                    <span>{step.num}.</span>
                    <span>{step.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {arenaTab === 'library' ? (
        <StudyLibraryRoom initialRoomCode={initialLibraryRoom} />
      ) : (
        <>
      {/* STAGE 1: CONFIGURE */}
      {stage === 'configure' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
          <div className="card p-5 sm:p-7 space-y-6">
            {/* Challenge Type Selector */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider block mb-2.5" style={{ color: 'var(--text-3)' }}>
                1. Challenge Mode
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setMatchMode('friend')}
                  className="p-4 rounded-2xl border text-left flex items-start gap-3 transition-all"
                  style={{
                    background: matchMode === 'friend' ? 'var(--accent-subtle)' : 'var(--surface-3)',
                    borderColor: matchMode === 'friend' ? 'var(--accent)' : 'var(--border-default)',
                  }}
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: matchMode === 'friend' ? 'var(--accent)' : 'var(--surface-2)',
                      color: matchMode === 'friend' ? '#fff' : 'var(--text-2)',
                    }}
                  >
                    <Users size={18} />
                  </div>
                  <div>
                    <div className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--text-1)' }}>
                      Private Friend Challenge <Lock size={12} style={{ color: 'var(--accent)' }} />
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-2)' }}>
                      Create a private room link or enter a friend’s code to sprint together live.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMatchMode('pacer')}
                  className="p-4 rounded-2xl border text-left flex items-start gap-3 transition-all"
                  style={{
                    background: matchMode === 'pacer' ? 'var(--accent-subtle)' : 'var(--surface-3)',
                    borderColor: matchMode === 'pacer' ? 'var(--accent)' : 'var(--border-default)',
                  }}
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: matchMode === 'pacer' ? 'var(--accent)' : 'var(--surface-2)',
                      color: matchMode === 'pacer' ? '#fff' : 'var(--text-2)',
                    }}
                  >
                    <Bot size={18} />
                  </div>
                  <div>
                    <div className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                      Study Pacer Match
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-2)' }}>
                      Start right away paired against a steady simulated scholar ({activePacer.name}).
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Match Parameters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-2" style={{ color: 'var(--text-3)' }}>
                  2. Duration
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[15, 25, 45].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setSelectedDuration(mins)}
                      className="py-2.5 rounded-xl border text-xs font-bold transition-colors"
                      style={{
                        background: selectedDuration === mins ? 'var(--accent)' : 'var(--surface-3)',
                        borderColor: selectedDuration === mins ? 'var(--accent)' : 'var(--border-default)',
                        color: selectedDuration === mins ? '#FFFFFF' : 'var(--text-2)',
                      }}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-2" style={{ color: 'var(--text-3)' }}>
                  3. Subject
                </label>
                <select
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="input-premium text-base sm:text-sm"
                  style={{ height: 42 }}
                >
                  <option value="Physics">Physics</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Biology">Biology</option>
                  <option value="Deep Work">Deep Work</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-2" style={{ color: 'var(--text-3)' }}>
                  XP Stake (Bank: {xp})
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[25, 50, 100].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setSelectedWager(w)}
                      className="py-2.5 rounded-xl border text-xs font-bold transition-colors"
                      style={{
                        background: selectedWager === w ? 'rgba(217,119,6,0.12)' : 'var(--surface-3)',
                        borderColor: selectedWager === w ? 'var(--color-warning)' : 'var(--border-default)',
                        color: selectedWager === w ? 'var(--color-warning)' : 'var(--text-2)',
                      }}
                    >
                      {w} XP
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Optional Join Room Code + Continue to Wait Room */}
            <div
              className="pt-5 border-t flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {matchMode === 'friend' ? (
                <div className="flex-1 flex items-center gap-2 max-w-sm">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="Have a friend code? e.g. FLOW-4821"
                    className="input-premium text-base sm:text-xs font-mono uppercase"
                    style={{ height: 44 }}
                  />
                </div>
              ) : (
                <p className="text-xs" style={{ color: 'var(--text-2)' }}>
                  Ready to sprint against {activePacer.name} ({selectedDuration}m · {selectedSubject}).
                </p>
              )}

              <button onClick={handleEnterWaitStage} className="btn-primary h-11 px-6 shrink-0">
                <Swords size={15} />
                {matchMode === 'friend'
                  ? joinCodeInput.trim()
                    ? 'Join Private Room'
                    : 'Create Private Room'
                  : 'Continue to Lobby'}
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* STAGE 2: WAIT ROOM */}
      {stage === 'wait' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => setStage('configure')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border"
              style={{ borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
            >
              <ArrowLeft size={14} /> Edit Settings
            </button>

            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--text-2)' }}>
              <Clock size={14} style={{ color: 'var(--accent)' }} />
              {selectedDuration}m · {selectedSubject}
              {matchMode === 'friend' && (
                <span
                  className="ml-1 px-2.5 py-0.5 rounded-full font-mono font-bold"
                  style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                >
                  {roomCode}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Host / Player */}
            <div
              className="p-5 rounded-2xl border flex items-center gap-4"
              style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)' }}
            >
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-base font-bold text-white shrink-0"
                style={{ background: 'var(--accent)' }}
              >
                {playerDisplayName.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                  {playerDisplayName}
                </div>
                <div className="text-xs font-semibold mt-0.5" style={{ color: 'var(--color-success)' }}>
                  Ready in room
                </div>
              </div>
            </div>

            {/* Friend / Pacer Slot */}
            <div
              className="p-5 rounded-2xl border flex items-center gap-4"
              style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)' }}
            >
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-base font-bold shrink-0"
                style={{
                  background: friendJoined || matchMode === 'pacer' ? 'var(--accent-light)' : 'var(--surface-4)',
                  color: friendJoined || matchMode === 'pacer' ? '#fff' : 'var(--text-3)',
                }}
              >
                {matchMode === 'pacer'
                  ? activePacer.name.charAt(0)
                  : friendJoined && friendName
                  ? friendName.charAt(0).toUpperCase()
                  : '?'}
              </div>
              <div>
                <div className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                  {matchMode === 'pacer'
                    ? activePacer.name
                    : friendJoined
                    ? friendName
                    : 'Waiting for friend...'}
                </div>
                <div className="text-xs mt-0.5" style={{ color: friendJoined || matchMode === 'pacer' ? 'var(--color-success)' : 'var(--text-3)' }}>
                  {matchMode === 'pacer'
                    ? activePacer.title
                    : friendJoined
                    ? 'Connected live · ready to start'
                    : 'Share the room link or start solo'}
                </div>
              </div>
            </div>
          </div>

          {matchMode === 'friend' && (
            <div
              className="p-4 rounded-2xl border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
              style={{ background: 'var(--surface-0)', borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <div className="text-xs font-bold" style={{ color: 'var(--text-1)' }}>
                  Invite your friend to room <span className="font-mono">{roomCode}</span>
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--text-2)' }}>
                  When they open your link, both screens sync into the live match together.
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleWhatsAppShare}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5"
                  style={{
                    background: 'rgba(5,150,105,0.08)',
                    borderColor: 'rgba(5,150,105,0.25)',
                    color: 'var(--color-success)',
                  }}
                >
                  <Share2 size={14} /> WhatsApp
                </button>
                <button onClick={handleCopyInvite} className="btn-secondary h-9 px-3.5 text-xs">
                  {copiedLink ? <Check size={14} style={{ color: 'var(--color-success)' }} /> : <Copy size={14} />}
                  {copiedLink ? 'Copied' : 'Copy Link'}
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button onClick={handleLaunchLiveMatch} className="btn-primary h-12 px-7 text-sm">
              <Play size={16} fill="currentColor" />
              Start Live Match
            </button>
          </div>
        </motion.div>
      )}

      {/* STAGE 3: LIVE MATCH */}
      {stage === 'live' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card p-6 sm:p-8 space-y-6">
          {countdownNum > 0 ? (
            <div className="py-12 text-center space-y-3">
              <motion.div
                key={countdownNum}
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1.05, opacity: 1 }}
                className="text-7xl sm:text-8xl font-black tabular-nums"
                style={{ color: 'var(--accent)' }}
              >
                {countdownNum}
              </motion.div>
              <p className="text-xs uppercase tracking-widest font-semibold" style={{ color: 'var(--text-3)' }}>
                Entering Locked Focus Sprint
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--accent)' }}>
                  <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--color-success)' }} />
                  Live Focus Duel · {selectedSubject}
                </div>
                <span className="badge">
                  <Trophy size={12} style={{ color: 'var(--color-warning)' }} /> +{selectedWager * 2} XP Pot
                </span>
              </div>

              <div className="text-center py-2">
                <div className="text-5xl sm:text-6xl font-black timer-text tracking-tight" style={{ color: 'var(--text-1)' }}>
                  {formatTimer(timeLeft)}
                </div>
                <p className="text-xs mt-1 font-medium" style={{ color: 'var(--text-3)' }}>
                  Stay on this tab until the sprint ends
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    label: playerDisplayName,
                    role: 'You',
                    hearts: playerHearts,
                    switches: playerPenalties,
                  },
                  {
                    label: opponentName,
                    role: matchMode === 'pacer' ? 'Study Pacer' : 'Private Challenger',
                    hearts: rivalHearts,
                    switches: rivalPenalties,
                  },
                ].map((side, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl border flex items-center justify-between gap-3"
                    style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)' }}
                  >
                    <div>
                      <div className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                        {side.label}
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>
                        {side.role} · {side.switches} switch{side.switches === 1 ? '' : 'es'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3].map((h) =>
                        side.hearts >= h ? (
                          <Heart key={h} size={18} className="text-rose-500 fill-rose-500" />
                        ) : (
                          <HeartCrack key={h} size={18} style={{ color: 'var(--text-3)' }} />
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div
                className="p-3 rounded-xl border text-center text-xs font-medium flex items-center justify-center gap-2"
                style={{
                  background: 'rgba(217,119,6,0.08)',
                  borderColor: 'rgba(217,119,6,0.22)',
                  color: 'var(--color-warning)',
                }}
              >
                <ShieldAlert size={14} /> Switching tabs costs 1 Heart (3 strikes ends the duel).
              </div>
            </>
          )}
        </motion.div>
      )}

      {/* POST-MATCH SUMMARY */}
      {stage === 'ended' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md mx-auto card p-7 text-center space-y-5"
        >
          <div
            className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center text-white"
            style={{ background: 'var(--accent)' }}
          >
            {duelResult === 'win' ? <Trophy size={26} /> : <Swords size={26} />}
          </div>
          <div>
            <h2 className="text-xl font-bold" style={{ color: 'var(--text-1)' }}>
              {duelResult === 'win' ? 'Focus Sprint Complete' : 'Match Ended Early'}
            </h2>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-2)' }}>
              {duelResult === 'win'
                ? `${selectedDuration}m of ${selectedSubject} logged to your study record (+${selectedWager * 2} XP).`
                : 'Reset, silence notifications, and start another focused sprint.'}
            </p>
          </div>
          <div className="flex gap-3">
            <button onClick={() => setStage('configure')} className="btn-secondary flex-1">
              Configure
            </button>
            <button onClick={() => beginLiveCountdown(selectedDuration)} className="btn-primary flex-1">
              <RotateCcw size={15} /> Rematch
            </button>
          </div>
        </motion.div>
      )}
        </>
      )}
    </div>
  );
}
