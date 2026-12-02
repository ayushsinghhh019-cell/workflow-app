'use client';

import { useState, useEffect } from 'react';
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
  Zap,
  Users,
  Bot,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';
import confetti from 'canvas-confetti';

interface FocusDuelProps {
  initialRoomCode?: string | null;
}

interface RivalProfile {
  name: string;
  title: string;
  level: number;
  focusReliability: number;
}

const AI_RIVALS: RivalProfile[] = [
  { name: 'Dev Patel', title: 'JEE Advanced Aspirant', level: 14, focusReliability: 0.95 },
  { name: 'Ananya Verma', title: 'AIIMS Target Scholar', level: 16, focusReliability: 0.98 },
  { name: 'Kabir Sharma', title: 'Physics Olympiad Competitor', level: 12, focusReliability: 0.92 },
  { name: 'Sarah Lin', title: 'Stanford CS Applicant', level: 15, focusReliability: 0.96 },
];

export default function FocusDuel({ initialRoomCode }: FocusDuelProps) {
  const { user, xp, updateXP, showNotification } = useTimerStore();

  const [battleState, setBattleState] = useState<'lobby' | 'countdown' | 'battle' | 'ended'>('lobby');
  const [selectedDuration, setSelectedDuration] = useState<number>(25);
  const [selectedWager, setSelectedWager] = useState<number>(50);
  const [selectedSubject, setSelectedSubject] = useState<string>('Physics');
  const [isBotMatch, setIsBotMatch] = useState<boolean>(true);
  const [selectedRival] = useState<RivalProfile>(AI_RIVALS[0]);

  const [roomCode, setRoomCode] = useState<string>(initialRoomCode || `FLOW-${Math.floor(1000 + Math.random() * 9000)}`);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const [timeLeft, setTimeLeft] = useState<number>(25 * 60);
  const [playerHearts, setPlayerHearts] = useState<number>(3);
  const [rivalHearts, setRivalHearts] = useState<number>(3);
  const [playerPenalties, setPlayerPenalties] = useState<number>(0);
  const [rivalPenalties, setRivalPenalties] = useState<number>(0);
  const [duelResult, setDuelResult] = useState<'win' | 'loss' | 'draw'>('draw');
  const [countdownNum, setCountdownNum] = useState<number>(3);
  const [screenFlash, setScreenFlash] = useState<boolean>(false);

  const opponentName = isBotMatch ? selectedRival.name : 'Challenger';

  useEffect(() => {
    if (initialRoomCode) {
      setRoomCode(initialRoomCode);
    }
  }, [initialRoomCode]);

  const handleMatchEnd = (result: 'win' | 'loss' | 'draw', reasonText?: string) => {
    setDuelResult(result);
    setBattleState('ended');

    if (result === 'win') {
      const rewardXP = selectedWager * 2;
      updateXP(rewardXP);
      confetti({
        particleCount: 160,
        spread: 75,
        origin: { y: 0.5 },
        colors: ['#6366f1', '#0ea5e9', '#10b981'],
      });
      showNotification('Victory!', `Won the Focus Duel! +${rewardXP} XP claimed.`, 'success');
    } else if (result === 'loss') {
      showNotification('Match Ended', reasonText || 'Rival remained focused longer.', 'error');
    }
  };

  // Tab switching anti-cheat detector
  useEffect(() => {
    if (battleState !== 'battle') return;

    const handleVisibility = () => {
      if (document.hidden) {
        setScreenFlash(true);
        setTimeout(() => setScreenFlash(false), 700);
        setPlayerPenalties((prev) => prev + 1);
        setPlayerHearts((prev) => {
          const next = prev - 1;
          if (next <= 0) {
            handleMatchEnd('loss', 'Disqualified — tab switched 3 times.');
          } else {
            showNotification('Focus Broken', 'Lost 1 Heart due to leaving the tab.', 'error');
          }
          return Math.max(0, next);
        });
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battleState]);

  // Countdown
  useEffect(() => {
    if (battleState !== 'countdown') return;

    if (countdownNum > 1) {
      const t = setTimeout(() => setCountdownNum((prev) => prev - 1), 1000);
      return () => clearTimeout(t);
    } else {
      const t = setTimeout(() => {
        setTimeLeft(selectedDuration * 60);
        setPlayerHearts(3);
        setRivalHearts(3);
        setPlayerPenalties(0);
        setRivalPenalties(0);
        setBattleState('battle');
      }, 1000);
      return () => clearTimeout(t);
    }
  }, [battleState, countdownNum, selectedDuration]);

  // Battle timer tick
  useEffect(() => {
    if (battleState !== 'battle') return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          handleMatchEnd('win', 'Completed the full sprint in Flow State!');
          return 0;
        }

        if (isBotMatch && Math.random() < 0.005) {
          setRivalHearts((rPrev) => {
            const nextR = rPrev - 1;
            if (nextR <= 0) {
              handleMatchEnd('win', `${selectedRival.name} broke focus and forfeited!`);
              return 0;
            }
            setRivalPenalties((p) => p + 1);
            return nextR;
          });
        }

        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battleState, isBotMatch, selectedRival]);

  const handleStartDuel = (asBot = true) => {
    setIsBotMatch(asBot);
    setCountdownNum(3);
    setBattleState('countdown');
  };

  const handleCopyInvite = () => {
    const inviteUrl = `${window.location.origin}/?duel=${roomCode}`;
    const message = `I challenge you to a ${selectedDuration}m Focus Duel on Work Flow AI! ${selectedWager} XP on the line.\n\nJoin here: ${inviteUrl}`;
    navigator.clipboard.writeText(message);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
    showNotification('Challenge Link Copied', 'Send it to a friend to start dueling.', 'success');
  };

  const handleWhatsAppShare = () => {
    const inviteUrl = typeof window !== 'undefined' ? `${window.location.origin}/?duel=${roomCode}` : '';
    const message = `I challenge you to a ${selectedDuration}m Focus Duel on Work Flow AI! ${selectedWager} XP on the line. Join room: ${inviteUrl}`;
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
    if (typeof window !== 'undefined') {
      window.open(waUrl, '_blank');
    }
  };

  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto w-full space-y-6 relative">
      {screenFlash && (
        <div
          className="fixed inset-0 pointer-events-none z-[100]"
          style={{ background: 'rgba(220, 38, 38, 0.25)' }}
        />
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-11 md:pr-0">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
            style={{ background: 'linear-gradient(135deg, #e11d48 0%, #6366f1 100%)' }}
          >
            <Swords size={22} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-1)' }}>
              Focus Duel Arena
            </h1>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-3)' }}>
              1v1 deep-work sprints with XP wagers and Zen Lock tab monitoring.
            </p>
          </div>
        </div>

        <div
          className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3.5 py-1.5 rounded-full border text-xs font-bold tabular-nums"
          style={{
            background: 'var(--surface-2)',
            borderColor: 'var(--border-default)',
            color: 'var(--color-warning)',
          }}
        >
          <Zap size={14} />
          <span>Bank: {xp.toLocaleString()} XP</span>
        </div>
      </div>

      {/* 1. LOBBY VIEW */}
      {battleState === 'lobby' && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <div className="card p-5 sm:p-7 space-y-6">
            <h2 className="text-base sm:text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
              <Sparkles size={18} style={{ color: 'var(--accent)' }} />
              Configure Your Focus Match
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Duration */}
              <div>
                <label className="text-[11px] uppercase font-semibold tracking-wider mb-2 block" style={{ color: 'var(--text-3)' }}>
                  Match Duration
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { mins: 15, label: '15m' },
                    { mins: 25, label: '25m' },
                    { mins: 45, label: '45m' },
                  ].map((d) => {
                    const active = selectedDuration === d.mins;
                    return (
                      <button
                        key={d.mins}
                        onClick={() => setSelectedDuration(d.mins)}
                        className="py-2.5 px-3 rounded-xl border text-xs font-bold transition-colors"
                        style={{
                          background: active ? 'var(--accent-subtle)' : 'var(--surface-3)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-default)',
                          color: active ? 'var(--accent)' : 'var(--text-2)',
                        }}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* XP Wager */}
              <div>
                <label className="text-[11px] uppercase font-semibold tracking-wider mb-2 block" style={{ color: 'var(--text-3)' }}>
                  XP Pot Wager
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[25, 50, 100].map((w) => {
                    const active = selectedWager === w;
                    return (
                      <button
                        key={w}
                        onClick={() => setSelectedWager(w)}
                        className="py-2.5 px-2 rounded-xl border text-xs font-bold transition-colors flex items-center justify-center gap-1"
                        style={{
                          background: active ? 'rgba(217,119,6,0.10)' : 'var(--surface-3)',
                          borderColor: active ? 'var(--color-warning)' : 'var(--border-default)',
                          color: active ? 'var(--color-warning)' : 'var(--text-2)',
                        }}
                      >
                        <Zap size={13} /> {w}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Subject */}
              <div>
                <label className="text-[11px] uppercase font-semibold tracking-wider mb-2 block" style={{ color: 'var(--text-3)' }}>
                  Discipline
                </label>
                <select
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="input-premium text-base sm:text-sm"
                  style={{ height: 42 }}
                >
                  <option value="Physics">Physics (Mechanics &amp; Numerical)</option>
                  <option value="Mathematics">Mathematics (Calculus &amp; Algebra)</option>
                  <option value="Chemistry">Chemistry (Organic &amp; Physical)</option>
                  <option value="Biology">Biology (Theory &amp; Botany)</option>
                  <option value="Deep Work">General Deep Work</option>
                </select>
              </div>
            </div>

            {/* Duel Options */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Option A: AI Rival */}
              <div
                className="p-5 rounded-2xl border flex flex-col justify-between gap-4"
                style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)' }}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--color-info)' }}>
                      <Bot size={15} /> Instant Ranked Match
                    </span>
                    <span className="badge" style={{ background: 'rgba(2,132,199,0.10)', color: 'var(--color-info)' }}>
                      Online
                    </span>
                  </div>
                  <h3 className="text-base font-bold mb-1" style={{ color: 'var(--text-1)' }}>
                    Rival: {selectedRival.name}
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                    {selectedRival.title} · Level {selectedRival.level} · {Math.round(selectedRival.focusReliability * 100)}% consistency
                  </p>
                </div>

                <button
                  onClick={() => handleStartDuel(true)}
                  className="btn-primary w-full"
                  style={{ height: 46 }}
                >
                  <Play size={15} fill="currentColor" />
                  Start Instant Duel ({selectedWager} XP)
                </button>
              </div>

              {/* Option B: Multiplayer Invite */}
              <div
                className="p-5 rounded-2xl border flex flex-col justify-between gap-4"
                style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)' }}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: '#e11d48' }}>
                      <Users size={15} /> Multiplayer Room
                    </span>
                    <span className="badge" style={{ background: 'rgba(225,29,72,0.10)', color: '#e11d48' }}>
                      {roomCode}
                    </span>
                  </div>
                  <h3 className="text-base font-bold mb-1" style={{ color: 'var(--text-1)' }}>
                    Challenge a Classmate
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                    Share your room link. Whoever stays locked in without tab switching wins the pot.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    onClick={handleWhatsAppShare}
                    className="flex-1 py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 border transition-colors"
                    style={{
                      background: 'rgba(5,150,105,0.08)',
                      borderColor: 'rgba(5,150,105,0.25)',
                      color: 'var(--color-success)',
                    }}
                  >
                    <Share2 size={14} /> WhatsApp
                  </button>

                  <button
                    onClick={handleCopyInvite}
                    className="btn-secondary text-xs"
                    style={{ height: 40, padding: '0 14px' }}
                  >
                    {copiedLink ? <Check size={14} style={{ color: 'var(--color-success)' }} /> : <Copy size={14} />}
                    {copiedLink ? 'Copied' : 'Copy Link'}
                  </button>

                  <button
                    onClick={() => handleStartDuel(false)}
                    className="py-2.5 px-4 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-1.5"
                    style={{ background: '#e11d48' }}
                  >
                    <Play size={14} fill="currentColor" /> Enter
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Rules */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {[
              {
                icon: Heart,
                color: '#e11d48',
                title: '3 Hearts Policy',
                desc: 'Both competitors start with 3 hearts. Every tab switch costs 1 heart.',
              },
              {
                icon: ShieldAlert,
                color: 'var(--color-warning)',
                title: 'Anti-Cheat Monitoring',
                desc: 'Leaving the active duel tab is flagged immediately. 3 strikes disqualifies you.',
              },
              {
                icon: Trophy,
                color: 'var(--accent)',
                title: 'Winner Takes All',
                desc: 'Finish the sprint or outlast your rival to claim the 2x XP pot.',
              },
            ].map((rule) => (
              <div key={rule.title} className="card p-4 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-sm" style={{ color: rule.color }}>
                  <rule.icon size={15} /> {rule.title}
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-3)' }}>
                  {rule.desc}
                </p>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* 2. COUNTDOWN VIEW */}
      {battleState === 'countdown' && (
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
          <motion.div
            key={countdownNum}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1.15, opacity: 1 }}
            exit={{ scale: 1.8, opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="text-8xl sm:text-9xl font-black glow-text mb-4 tabular-nums"
          >
            {countdownNum}
          </motion.div>
          <p className="font-semibold tracking-widest uppercase text-xs sm:text-sm" style={{ color: 'var(--text-3)' }}>
            Entering Zen Lock · Prepare for Duel
          </p>
        </div>
      )}

      {/* 3. ACTIVE DUEL VIEW */}
      {battleState === 'battle' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="card p-5 sm:p-8 space-y-6">
            <div
              className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--accent)' }}>
                <span className="w-2 h-2 rounded-full animate-ping" style={{ background: 'var(--color-success)' }} />
                Live Focus Duel · {selectedSubject}
              </div>
              <span className="badge" style={{ background: 'rgba(217,119,6,0.10)', color: 'var(--color-warning)' }}>
                <Trophy size={12} /> Prize: {selectedWager * 2} XP
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 relative">
              {/* Player 1 */}
              <div
                className="p-5 rounded-2xl border flex flex-col items-center text-center"
                style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)' }}
              >
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center text-lg font-bold text-white mb-2.5"
                  style={{ background: 'var(--accent-grad)' }}
                >
                  {user?.user_metadata?.full_name?.charAt(0) || user?.email?.charAt(0).toUpperCase() || 'Y'}
                </div>
                <h3 className="font-bold text-base mb-1" style={{ color: 'var(--text-1)' }}>
                  {user?.user_metadata?.full_name || 'You'}
                </h3>
                <span className="badge mb-3.5" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
                  Locked In
                </span>

                <div className="flex items-center gap-2 mb-3">
                  {[1, 2, 3].map((heart) => (
                    <div key={heart}>
                      {playerHearts >= heart ? (
                        <Heart size={20} className="text-rose-500 fill-rose-500" />
                      ) : (
                        <HeartCrack size={20} style={{ color: 'var(--text-3)' }} />
                      )}
                    </div>
                  ))}
                </div>

                <div className="text-xs" style={{ color: 'var(--text-3)' }}>
                  Tab Switches:{' '}
                  <strong style={{ color: playerPenalties > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>
                    {playerPenalties}
                  </strong>
                </div>
              </div>

              {/* Opponent */}
              <div
                className="p-5 rounded-2xl border flex flex-col items-center text-center"
                style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)' }}
              >
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center text-lg font-bold text-white mb-2.5"
                  style={{ background: 'linear-gradient(135deg, #e11d48 0%, #f59e0b 100%)' }}
                >
                  {opponentName.charAt(0)}
                </div>
                <h3 className="font-bold text-base mb-1" style={{ color: 'var(--text-1)' }}>
                  {opponentName}
                </h3>
                <span className="badge mb-3.5" style={{ background: 'rgba(225,29,72,0.10)', color: '#e11d48' }}>
                  {isBotMatch ? 'Ranked AI Rival' : 'Challenger'}
                </span>

                <div className="flex items-center gap-2 mb-3">
                  {[1, 2, 3].map((heart) => (
                    <div key={heart}>
                      {rivalHearts >= heart ? (
                        <Heart size={20} className="text-rose-500 fill-rose-500" />
                      ) : (
                        <HeartCrack size={20} style={{ color: 'var(--text-3)' }} />
                      )}
                    </div>
                  ))}
                </div>

                <div className="text-xs" style={{ color: 'var(--text-3)' }}>
                  Tab Switches:{' '}
                  <strong style={{ color: rivalPenalties > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>
                    {rivalPenalties}
                  </strong>
                </div>
              </div>
            </div>

            <div className="text-center pt-2">
              <div className="text-5xl sm:text-6xl font-black glow-text timer-text mb-1">
                {formatTimer(timeLeft)}
              </div>
              <p className="text-xs uppercase tracking-widest font-semibold" style={{ color: 'var(--text-3)' }}>
                Remaining in Flow State
              </p>
            </div>

            <div
              className="p-3 rounded-xl border text-center text-xs font-medium"
              style={{
                background: 'rgba(217,119,6,0.08)',
                borderColor: 'rgba(217,119,6,0.25)',
                color: 'var(--color-warning)',
              }}
            >
              Stay on this tab — switching away costs 1 Heart (3 strikes = disqualification).
            </div>
          </div>
        </motion.div>
      )}

      {/* 4. ENDED VIEW */}
      {battleState === 'ended' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md mx-auto text-center card p-7 space-y-5"
        >
          <div
            className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center text-3xl text-white"
            style={{ background: 'var(--accent-grad)' }}
          >
            {duelResult === 'win' ? '🏆' : '⚔️'}
          </div>

          <div>
            <h2 className="text-2xl font-bold mb-1.5" style={{ color: 'var(--text-1)' }}>
              {duelResult === 'win' ? 'Duel Victory!' : 'Match Ended'}
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-3)' }}>
              {duelResult === 'win'
                ? `You out-focused ${opponentName} and claimed the 2x XP pot.`
                : `Your focus broke before ${opponentName}. Reset and run it back.`}
            </p>
          </div>

          <div
            className="p-4 rounded-2xl border"
            style={{ background: 'var(--surface-3)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="text-[11px] uppercase tracking-wider font-semibold mb-1" style={{ color: 'var(--text-3)' }}>
              XP Result
            </div>
            <div
              className="text-3xl font-extrabold tabular-nums"
              style={{ color: duelResult === 'win' ? 'var(--color-success)' : 'var(--color-danger)' }}
            >
              {duelResult === 'win' ? `+${selectedWager * 2} XP` : `-${selectedWager} XP`}
            </div>
          </div>

          <div className="flex gap-3">
            <button onClick={() => setBattleState('lobby')} className="btn-secondary flex-1">
              Lobby
            </button>
            <button onClick={() => handleStartDuel(isBotMatch)} className="btn-primary flex-1">
              <RotateCcw size={15} /> Rematch
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
