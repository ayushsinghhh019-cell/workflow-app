'use client';

import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Pause, RotateCcw, CloudRain, Coffee, Flame, Trees, Plus, Minus } from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';

const subjects = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Custom'];

// Custom presets in minutes
const presets = [25, 45, 60, 90, 120];

export default function StudyTimer() {
  const {
    initialTime, timeLeft, isActive, selectedSubject, activeSound,
    toggleTimer, resetTimer, setPreset, setSubject, setSound, tick
  } = useTimerStore();

  // Tick is managed globally in page.tsx — timer persists across page navigation

  // ── Format as HH:MM:SS ──
  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return {
      h: h.toString().padStart(2, '0'),
      m: m.toString().padStart(2, '0'),
      s: s.toString().padStart(2, '0'),
    };
  };

  // ── Custom duration controls ──
  const adjustTime = (deltaMins: number) => {
    if (isActive) return; // don't adjust while running
    const newTime = Math.max(60, Math.min(7200, initialTime + deltaMins * 60));
    setPreset(Math.round(newTime / 60));
  };

  const { h, m, s } = formatTime(timeLeft);
  const progress = initialTime > 0 ? ((initialTime - timeLeft) / initialTime) * 100 : 0;

  // Urgency colour — turns red in last 5 minutes
  const isUrgent = timeLeft <= 300 && isActive;
  const ringColour = isUrgent
    ? ['#ef4444', '#f97316']
    : ['#7c3aed', '#06b6d4'];

  const circumference = 2 * Math.PI * 46; // r=46

  return (
    <div className="p-6 md:p-10 max-w-2xl mx-auto w-full flex flex-col items-center gap-8">

      {/* ── Subject Selector ── */}
      <div className="flex flex-wrap justify-center gap-2">
        {subjects.map((sub) => (
          <button
            key={sub}
            onClick={() => setSubject(sub)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ${
              selectedSubject === sub
                ? 'bg-purple-500 text-white shadow-[0_0_12px_rgba(124,58,237,0.5)]'
                : 'bg-white/5 text-white/60 hover:bg-white/10 hover:text-white/90 border border-white/10'
            }`}
          >
            {sub}
          </button>
        ))}
      </div>

      {/* ── Main Timer Ring ── */}
      <div className="relative w-72 h-72 md:w-80 md:h-80 flex items-center justify-center">
        {/* Outer glow ring when active */}
        {isActive && (
          <motion.div
            className="absolute inset-0 rounded-full pointer-events-none"
            animate={{
              boxShadow: isUrgent
                ? ['0 0 0px rgba(239,68,68,0)', '0 0 40px rgba(239,68,68,0.35)', '0 0 0px rgba(239,68,68,0)']
                : ['0 0 0px rgba(124,58,237,0)', '0 0 40px rgba(124,58,237,0.3)', '0 0 0px rgba(124,58,237,0)'],
            }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}

        {/* SVG progress ring */}
        <svg className="absolute w-full h-full -rotate-90" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={ringColour[0]} />
              <stop offset="100%" stopColor={ringColour[1]} />
            </linearGradient>
          </defs>
          {/* Track */}
          <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="3" />
          {/* Progress */}
          <motion.circle
            cx="50" cy="50" r="46"
            fill="none"
            stroke="url(#ring-grad)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference - (circumference * progress) / 100}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          />
        </svg>

        {/* ── Time Display: HH : MM : SS ── */}
        <div className="z-10 flex flex-col items-center gap-1 select-none">
          <div className="flex items-end gap-1">
            {/* Hours */}
            <div className="flex flex-col items-center">
              <AnimatePresence mode="popLayout">
                <motion.span
                  key={h}
                  initial={{ y: -12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 12, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="text-5xl md:text-6xl font-extrabold text-white timer-text leading-none"
                  style={{ textShadow: isUrgent ? '0 0 30px rgba(239,68,68,0.6)' : '0 0 30px rgba(124,58,237,0.4)' }}
                >
                  {h}
                </motion.span>
              </AnimatePresence>
              <span className="text-white/30 text-[10px] tracking-widest uppercase mt-1">HR</span>
            </div>

            <span className="text-white/40 text-4xl font-bold pb-5">:</span>

            {/* Minutes */}
            <div className="flex flex-col items-center">
              <AnimatePresence mode="popLayout">
                <motion.span
                  key={m}
                  initial={{ y: -12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 12, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="text-5xl md:text-6xl font-extrabold text-white timer-text leading-none"
                  style={{ textShadow: isUrgent ? '0 0 30px rgba(239,68,68,0.6)' : '0 0 30px rgba(124,58,237,0.4)' }}
                >
                  {m}
                </motion.span>
              </AnimatePresence>
              <span className="text-white/30 text-[10px] tracking-widest uppercase mt-1">MIN</span>
            </div>

            <span className="text-white/40 text-4xl font-bold pb-5">:</span>

            {/* Seconds — bigger pulse to show urgency */}
            <div className="flex flex-col items-center">
              <AnimatePresence mode="popLayout">
                <motion.span
                  key={s}
                  initial={{ scale: 1.3, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.7, opacity: 0 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  className={`text-5xl md:text-6xl font-extrabold timer-text leading-none ${isUrgent ? 'text-red-400' : 'text-purple-300'}`}
                  style={{ textShadow: isUrgent ? '0 0 20px rgba(239,68,68,0.8)' : '0 0 20px rgba(168,85,247,0.5)' }}
                >
                  {s}
                </motion.span>
              </AnimatePresence>
              <span className="text-white/30 text-[10px] tracking-widest uppercase mt-1">SEC</span>
            </div>
          </div>

          {/* Subject label */}
          <p className="text-white/40 text-xs tracking-widest uppercase mt-2">{selectedSubject} Focus</p>

          {/* Urgency label */}
          {isUrgent && (
            <motion.p
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-red-400 text-xs font-bold tracking-wider animate-pulse mt-1"
            >
              ⚡ FINAL STRETCH
            </motion.p>
          )}
        </div>
      </div>

      {/* ── Duration Controls ── */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4 w-full">
        <button
          onClick={() => adjustTime(-5)}
          disabled={isActive || initialTime <= 300}
          className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/60 hover:bg-white/10 hover:text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
        >
          <Minus size={16} />
        </button>

        <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
          {presets.map(mins => (
            <button
              key={mins}
              onClick={() => setPreset(mins)}
              disabled={isActive}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                initialTime === mins * 60
                  ? 'bg-purple-500 text-white shadow-[0_0_10px_rgba(124,58,237,0.4)]'
                  : 'bg-white/5 border border-white/10 text-white/60 hover:bg-white/10 hover:text-white'
              }`}
            >
              {mins >= 60 ? `${mins / 60}h` : `${mins}m`}
            </button>
          ))}
        </div>

        <button
          onClick={() => adjustTime(5)}
          disabled={isActive || initialTime >= 7200}
          className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/60 hover:bg-white/10 hover:text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <Plus size={16} />
        </button>
      </div>

      {/* ── Play / Reset Controls ── */}
      <div className="flex items-center gap-6">
        <button
          onClick={resetTimer}
          className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/70 hover:bg-white/10 hover:text-white transition-all hover:rotate-[-30deg] duration-300"
        >
          <RotateCcw size={20} />
        </button>

        <motion.button
          onClick={toggleTimer}
          whileTap={{ scale: 0.92 }}
          whileHover={{ scale: 1.06 }}
          className="w-20 h-20 rounded-full flex items-center justify-center text-white shadow-[0_0_30px_rgba(124,58,237,0.5)] transition-all"
          style={{
            background: isUrgent
              ? 'linear-gradient(135deg,#ef4444,#f97316)'
              : 'linear-gradient(135deg,#7c3aed,#06b6d4)',
          }}
        >
          {isActive
            ? <Pause size={32} fill="currentColor" />
            : <Play size={32} fill="currentColor" className="ml-1" />
          }
        </motion.button>

        {/* Spacer to balance layout */}
        <div className="w-12 h-12" />
      </div>

      {/* ── Ambient Sounds ── */}
      <div className="glass-card p-4 w-full max-w-xs flex justify-around">
        {[
          { id: 'rain', icon: CloudRain, label: 'Rain' },
          { id: 'cafe', icon: Coffee, label: 'Café' },
          { id: 'fire', icon: Flame, label: 'Fire' },
          { id: 'nature', icon: Trees, label: 'Nature' },
        ].map(sound => (
          <button
            key={sound.id}
            onClick={() => setSound(activeSound === sound.id ? null : sound.id)}
            className={`flex flex-col items-center gap-1.5 p-2 rounded-xl transition-all hover:scale-110 active:scale-95 ${
              activeSound === sound.id
                ? 'text-purple-400'
                : 'text-white/40 hover:text-white/70'
            }`}
          >
            <sound.icon size={22} />
            <span className="text-[11px] font-medium">{sound.label}</span>
            {activeSound === sound.id && (
              <motion.div
                layoutId="sound-active"
                className="w-1 h-1 rounded-full bg-purple-400"
              />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
