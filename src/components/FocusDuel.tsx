'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Swords, 
  Flame, 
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
  ArrowRight, 
  Sparkles,
  AlertTriangle,
  RotateCcw
} from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';
import { supabase } from '@/lib/supabase';
import confetti from 'canvas-confetti';

interface FocusDuelProps {
  initialRoomCode?: string | null;
}

interface RivalProfile {
  name: string;
  title: string;
  level: number;
  avatarSeed: string;
  focusReliability: number; // 0.85 - 0.98
}

const AI_RIVALS: RivalProfile[] = [
  { name: 'Dev Patel', title: 'JEE Advanced Aspirant', level: 14, avatarSeed: 'dev', focusReliability: 0.95 },
  { name: 'Ananya Verma', title: 'AIIMS Target Scholar', level: 16, avatarSeed: 'ananya', focusReliability: 0.98 },
  { name: 'Kabir Sharma', title: 'Physics Olympiad Competitor', level: 12, avatarSeed: 'kabir', focusReliability: 0.92 },
  { name: 'Sarah Lin', title: 'Stanford CS Applicant', level: 15, avatarSeed: 'sarah', focusReliability: 0.96 },
];

export default function FocusDuel({ initialRoomCode }: FocusDuelProps) {
  const { user, xp, updateXP, showNotification } = useTimerStore();

  // Screen State: 'lobby' | 'countdown' | 'battle' | 'ended'
  const [battleState, setBattleState] = useState<'lobby' | 'countdown' | 'battle' | 'ended'>('lobby');

  // Match Configuration
  const [selectedDuration, setSelectedDuration] = useState<number>(25); // minutes
  const [selectedWager, setSelectedWager] = useState<number>(50); // XP
  const [selectedSubject, setSelectedSubject] = useState<string>('Physics');
  const [isBotMatch, setIsBotMatch] = useState<boolean>(true);
  const [selectedRival, setSelectedRival] = useState<RivalProfile>(AI_RIVALS[0]);
  
  // Room code for multiplayer invite
  const [roomCode, setRoomCode] = useState<string>(initialRoomCode || `FLOW-${Math.floor(1000 + Math.random() * 9000)}`);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Live Duel State
  const [timeLeft, setTimeLeft] = useState<number>(25 * 60);
  const [playerHearts, setPlayerHearts] = useState<number>(3);
  const [rivalHearts, setRivalHearts] = useState<number>(3);
  const [playerPenalties, setPlayerPenalties] = useState<number>(0);
  const [rivalPenalties, setRivalPenalties] = useState<number>(0);
  const [duelResult, setDuelResult] = useState<'win' | 'loss' | 'draw'>('draw');
  const [countdownNum, setCountdownNum] = useState<number>(3);
  const [screenFlash, setScreenFlash] = useState<boolean>(false);

  const opponentName = isBotMatch ? selectedRival.name : 'Challenger';

  // Handle URL preloaded room code
  useEffect(() => {
    if (initialRoomCode) {
      setRoomCode(initialRoomCode);
    }
  }, [initialRoomCode]);

  // Tab switching anti-cheat penalty detector
  useEffect(() => {
    if (battleState !== 'battle') return;

    const handleVisibility = () => {
      if (document.hidden) {
        // Tab switched!
        setScreenFlash(true);
        setTimeout(() => setScreenFlash(false), 800);

        setPlayerPenalties((prev) => prev + 1);
        setPlayerHearts((prev) => {
          const next = prev - 1;
          if (next <= 0) {
            handleMatchEnd('loss', 'Disqualified! Tab switched 3 times.');
          } else {
            showNotification('Warning: Focus Broken! ⚠️', 'Lost 1 Heart due to tab switching.', 'error');
          }
          return Math.max(0, next);
        });
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [battleState]);

  // Countdown transition
  useEffect(() => {
    if (battleState !== 'countdown') return;

    if (countdownNum > 1) {
      const t = setTimeout(() => setCountdownNum(prev => prev - 1), 1000);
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

  // Timer Tick & Bot Simulation
  useEffect(() => {
    if (battleState !== 'battle') return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          handleMatchEnd('win', 'Completed the full sprint in Flow State!');
          return 0;
        }

        // Random simulated event for bot rival
        if (isBotMatch && Math.random() < 0.005) {
          // 0.5% chance per second of bot incurring a distraction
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
  }, [battleState, isBotMatch, selectedRival]);

  const handleStartDuel = (asBot = true) => {
    setIsBotMatch(asBot);
    setCountdownNum(3);
    setBattleState('countdown');
  };

  const handleMatchEnd = (result: 'win' | 'loss' | 'draw', reasonText?: string) => {
    setDuelResult(result);
    setBattleState('ended');

    if (result === 'win') {
      const rewardXP = selectedWager * 2;
      updateXP(rewardXP);
      confetti({
        particleCount: 180,
        spread: 80,
        origin: { y: 0.5 },
        colors: ['#a855f7', '#06b6d4', '#eab308']
      });
      showNotification('VICTORY! 🏆', `Won the Focus Duel! +${rewardXP} XP claimed.`, 'success');
    } else if (result === 'loss') {
      showNotification('Defeat ⚔️', reasonText || 'Rival remained focused longer.', 'error');
    }
  };

  const handleCopyInvite = () => {
    const inviteUrl = `${window.location.origin}/?duel=${roomCode}`;
    const message = `⚔️ I challenge you to a ${selectedDuration}m Focus Duel on Work Flow AI! ${selectedWager} XP on the line. Bet you quit first.\n\nJoin here: ${inviteUrl}`;
    navigator.clipboard.writeText(message);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
    showNotification('Challenge Link Copied! ⚔️', 'Send it to your friend or group.', 'success');
  };

  const handleWhatsAppShare = () => {
    const inviteUrl = typeof window !== 'undefined' ? `${window.location.origin}/?duel=${roomCode}` : '';
    const message = `⚔️ I challenge you to a ${selectedDuration}m Focus Duel on Work Flow AI! ${selectedWager} XP on the line. Bet you quit first.\n\nJoin room: ${inviteUrl}`;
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
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full pb-24 md:pb-8 relative">
      
      {/* Screen Red Flash on Tab Switch / Disqualification */}
      {screenFlash && (
        <div className="fixed inset-0 bg-red-600/30 backdrop-blur-sm pointer-events-none z-[100] animate-pulse" />
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500 via-purple-600 to-indigo-600 flex items-center justify-center shadow-glow-md">
            <Swords size={24} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white to-white/70">
              Focus Duel Arena ⚔️
            </h1>
            <p className="text-white/50 text-xs md:text-sm">
              Live 1v1 deep-work battles. Wager XP, enforce Zen Lock, and out-focus your peers.
            </p>
          </div>
        </div>

        {/* Global XP Pill */}
        <div className="flex items-center gap-2 self-start md:self-auto px-4 py-2 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-amber-400">
          <Zap size={15} />
          <span>Your Bank: {xp} XP</span>
        </div>
      </div>

      {/* 1. LOBBY VIEW */}
      {battleState === 'lobby' && (
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
          
          {/* Quick Duel Setup Card */}
          <div className="glass-card p-6 md:p-8 border-purple-500/30 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-purple-600/15 via-rose-500/10 to-transparent rounded-full blur-3xl pointer-events-none"></div>

            <h2 className="text-lg md:text-xl font-bold text-white mb-6 flex items-center gap-2">
              <Sparkles size={20} className="text-purple-400" /> Configure Your Focus Match
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              
              {/* Duration Selector */}
              <div>
                <label className="text-xs uppercase font-extrabold tracking-wider text-white/50 mb-3 block">
                  Match Duration
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { mins: 15, label: '15m Blitz' },
                    { mins: 25, label: '25m Standard' },
                    { mins: 45, label: '45m Deep' },
                  ].map((d) => (
                    <button
                      key={d.mins}
                      onClick={() => setSelectedDuration(d.mins)}
                      className={`p-3 rounded-xl border text-xs font-bold transition-all ${
                        selectedDuration === d.mins
                          ? 'bg-purple-600/30 border-purple-400 text-white shadow-glow-sm'
                          : 'bg-white/5 border-white/5 text-white/60 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* XP Wager */}
              <div>
                <label className="text-xs uppercase font-extrabold tracking-wider text-white/50 mb-3 block">
                  XP Pot Wager (Winner Takes All)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[25, 50, 100].map((w) => (
                    <button
                      key={w}
                      onClick={() => setSelectedWager(w)}
                      className={`p-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                        selectedWager === w
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.2)]'
                          : 'bg-white/5 border-white/5 text-white/60 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Zap size={14} className={selectedWager === w ? 'text-amber-400' : 'text-white/40'} />
                      {w} XP
                    </button>
                  ))}
                </div>
              </div>

              {/* Subject */}
              <div>
                <label className="text-xs uppercase font-extrabold tracking-wider text-white/50 mb-3 block">
                  Battle Focus Discipline
                </label>
                <select
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="w-full p-3 rounded-xl bg-dark-900 border border-white/10 text-white text-xs font-bold outline-none focus:border-purple-400 transition-colors"
                >
                  <option value="Physics">Physics (Mechanics & Numerical)</option>
                  <option value="Mathematics">Mathematics (Calculus & Algebra)</option>
                  <option value="Chemistry">Chemistry (Organic & Physical)</option>
                  <option value="Biology">Biology (Theory & Botany)</option>
                  <option value="Deep Work">General Deep Work / Writing</option>
                </select>
              </div>
            </div>

            {/* Duel Actions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Option A: Play Against Elite AI Rival */}
              <div className="p-5 rounded-2xl bg-white/5 border border-white/10 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                      <Bot size={16} /> Instant Ranked Match
                    </span>
                    <span className="text-[10px] bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded-full font-bold">
                      Always Online
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white mb-1">
                    Duel Rival: {selectedRival.name}
                  </h3>
                  <p className="text-xs text-white/50 mb-4">
                    {selectedRival.title} • Level {selectedRival.level} • {Math.round(selectedRival.focusReliability * 100)}% Focus Retention Rate.
                  </p>
                </div>

                <button
                  onClick={() => handleStartDuel(true)}
                  className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 text-white font-extrabold text-sm shadow-glow-sm flex items-center justify-center gap-2 transition-all hover:scale-[1.02]"
                >
                  <Play size={16} />
                  Start Instant Duel ({selectedWager} XP)
                </button>
              </div>

              {/* Option B: Invite Real Classmate via WhatsApp */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-rose-950/20 to-purple-950/30 border border-rose-500/30 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                      <Users size={16} /> Multiplayer Room
                    </span>
                    <span className="text-[10px] bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded-full font-bold">
                      Code: {roomCode}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white mb-1">
                    Challenge a Friend / Classmate
                  </h3>
                  <p className="text-xs text-white/50 mb-4">
                    Generate an un-ignorable challenge link. Whoever stays locked in without switching tabs wins the pot!
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    onClick={handleWhatsAppShare}
                    className="flex-1 py-3 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 border border-emerald-500/30"
                  >
                    <Share2 size={14} /> WhatsApp Invite
                  </button>

                  <button
                    onClick={handleCopyInvite}
                    className="py-3 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 border border-white/10"
                  >
                    {copiedLink ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                    {copiedLink ? 'Copied!' : 'Copy Link'}
                  </button>

                  <button
                    onClick={() => handleStartDuel(false)}
                    className="py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Play size={14} /> Enter Room
                  </button>
                </div>
              </div>

            </div>
          </div>

          {/* Rules Banner */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-white/5 border border-white/5">
              <div className="flex items-center gap-2 text-rose-400 font-bold text-sm mb-1">
                <Heart size={16} /> 3 Hearts Policy
              </div>
              <p className="text-xs text-white/50 leading-relaxed">
                Both competitors start with 3 hearts. Each unauthorized tab-switch or distraction costs 1 Heart.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white/5 border border-white/5">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-sm mb-1">
                <ShieldAlert size={16} /> Anti-Cheat Zen Lock
              </div>
              <p className="text-xs text-white/50 leading-relaxed">
                Background switching is monitored in real time. Disqualification occurs immediately if hearts reach zero.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white/5 border border-white/5">
              <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm mb-1">
                <Trophy size={16} /> Winner Takes All
              </div>
              <p className="text-xs text-white/50 leading-relaxed">
                Survive the full timer or outlast your opponent to claim the 2x XP pot and climb the Global Arena.
              </p>
            </div>
          </div>

        </motion.div>
      )}

      {/* 2. COUNTDOWN VIEW */}
      {battleState === 'countdown' && (
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
          <motion.div
            key={countdownNum}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1.2, opacity: 1 }}
            exit={{ scale: 2, opacity: 0 }}
            transition={{ duration: 0.6 }}
            className="text-8xl md:text-9xl font-black bg-gradient-to-r from-purple-400 via-rose-500 to-amber-400 bg-clip-text text-transparent mb-4"
          >
            {countdownNum}
          </motion.div>
          <p className="text-white/60 font-medium tracking-widest uppercase text-sm">
            Entering Zen Lock • Prepare for Battle
          </p>
        </div>
      )}

      {/* 3. ACTIVE LIVE DUEL VIEW */}
      {battleState === 'battle' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          
          {/* Main Battle HUD Card */}
          <div className="glass-card p-6 md:p-8 border-rose-500/40 relative overflow-hidden bg-dark-950/90 shadow-2xl">
            
            {/* Ambient Pot Banner */}
            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-6">
              <div className="flex items-center gap-2 text-xs font-bold text-purple-300">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                Live Focus Duel • {selectedSubject}
              </div>

              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-xs font-extrabold text-amber-300">
                <Trophy size={14} /> Pot Prize: {selectedWager * 2} XP
              </div>
            </div>

            {/* Split Screen Battle */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative">
              
              {/* Center VS Badge */}
              <div className="hidden md:flex absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-gradient-to-br from-rose-600 to-purple-600 border-4 border-dark-950 items-center justify-center font-black text-white text-base shadow-glow-md z-20">
                VS
              </div>

              {/* LEFT: PLAYER (YOU) */}
              <div className="p-6 rounded-2xl bg-gradient-to-b from-purple-900/20 to-transparent border border-purple-500/30 flex flex-col items-center text-center relative">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center text-xl font-bold text-white shadow-glow-sm mb-3">
                  {user?.user_metadata?.full_name?.charAt(0) || user?.email?.charAt(0).toUpperCase() || 'Y'}
                </div>
                <h3 className="font-extrabold text-white text-base mb-1">
                  {user?.user_metadata?.full_name || 'You (Scholar)'}
                </h3>
                <span className="text-[10px] uppercase font-bold tracking-wider text-purple-300 bg-purple-500/20 px-2 py-0.5 rounded-full mb-4">
                  Player 1 • Locked In
                </span>

                {/* Hearts / Lives */}
                <div className="flex items-center gap-2 mb-4">
                  {[1, 2, 3].map((heart) => (
                    <motion.div key={heart} animate={playerHearts < heart ? { scale: [1, 0.7, 0] } : {}}>
                      {playerHearts >= heart ? (
                        <Heart size={22} className="text-rose-500 fill-rose-500 drop-shadow-[0_0_8px_rgba(244,63,94,0.6)]" />
                      ) : (
                        <HeartCrack size={22} className="text-white/20" />
                      )}
                    </motion.div>
                  ))}
                </div>

                <div className="text-xs text-white/50">
                  Tab Switches: <strong className={playerPenalties > 0 ? 'text-red-400' : 'text-emerald-400'}>{playerPenalties}</strong>
                </div>
              </div>

              {/* RIGHT: OPPONENT */}
              <div className="p-6 rounded-2xl bg-gradient-to-b from-rose-900/20 to-transparent border border-rose-500/30 flex flex-col items-center text-center relative">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-rose-500 to-amber-500 flex items-center justify-center text-xl font-bold text-white shadow-glow-sm mb-3">
                  {opponentName.charAt(0)}
                </div>
                <h3 className="font-extrabold text-white text-base mb-1">
                  {opponentName}
                </h3>
                <span className="text-[10px] uppercase font-bold tracking-wider text-rose-300 bg-rose-500/20 px-2 py-0.5 rounded-full mb-4">
                  {isBotMatch ? 'Ranked AI Challenger' : 'Player 2'}
                </span>

                {/* Hearts / Lives */}
                <div className="flex items-center gap-2 mb-4">
                  {[1, 2, 3].map((heart) => (
                    <motion.div key={heart} animate={rivalHearts < heart ? { scale: [1, 0.7, 0] } : {}}>
                      {rivalHearts >= heart ? (
                        <Heart size={22} className="text-rose-500 fill-rose-500 drop-shadow-[0_0_8px_rgba(244,63,94,0.6)]" />
                      ) : (
                        <HeartCrack size={22} className="text-white/20" />
                      )}
                    </motion.div>
                  ))}
                </div>

                <div className="text-xs text-white/50">
                  Tab Switches: <strong className={rivalPenalties > 0 ? 'text-red-400' : 'text-emerald-400'}>{rivalPenalties}</strong>
                </div>
              </div>

            </div>

            {/* Central Giant Timer */}
            <div className="mt-8 text-center">
              <div className="text-5xl md:text-6xl font-black text-white glow-text mb-2 tracking-wider">
                {formatTimer(timeLeft)}
              </div>
              <p className="text-xs text-white/40 uppercase tracking-widest font-bold">
                Time Remaining in Deep Flow State
              </p>
            </div>

            {/* Warning Message */}
            <div className="mt-6 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-center text-xs text-amber-200">
              ⚠️ <strong>Do NOT leave or switch tabs.</strong> Doing so immediately costs 1 Heart. 3 strikes = Disqualification.
            </div>

          </div>
        </motion.div>
      )}

      {/* 4. ENDED / REWARD VIEW */}
      {battleState === 'ended' && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="max-w-md mx-auto text-center glass-card p-8 border-purple-500/40 rounded-3xl shadow-2xl">
          
          <div className="w-20 h-20 rounded-full mx-auto flex items-center justify-center text-3xl mb-4 shadow-glow-md bg-gradient-to-br from-purple-500 to-cyan-500">
            {duelResult === 'win' ? '🏆' : '💀'}
          </div>

          <h2 className="text-2xl font-black text-white mb-2">
            {duelResult === 'win' ? 'DUEL VICTORY!' : 'MATCH DEFEATED'}
          </h2>

          <p className="text-sm text-white/60 mb-6">
            {duelResult === 'win' 
              ? `You out-focused ${opponentName} and claimed the 2x pot prize!`
              : `Your focus broke before ${opponentName}. Reset your mind and try again.`}
          </p>

          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 mb-6">
            <div className="text-xs text-white/40 uppercase tracking-wider mb-1">XP Result</div>
            <div className={`text-3xl font-extrabold ${duelResult === 'win' ? 'text-emerald-400' : 'text-red-400'}`}>
              {duelResult === 'win' ? `+${selectedWager * 2} XP` : `-${selectedWager} XP`}
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setBattleState('lobby')}
              className="flex-1 py-3 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm transition-colors"
            >
              Back to Lobby
            </button>
            <button
              onClick={() => handleStartDuel(isBotMatch)}
              className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 text-white font-bold text-sm transition-all flex items-center justify-center gap-2"
            >
              <RotateCcw size={16} /> Rematch
            </button>
          </div>
        </motion.div>
      )}

    </div>
  );
}
