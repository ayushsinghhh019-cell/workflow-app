'use client';

import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Shield, Trophy, Zap, Star } from 'lucide-react';
import { useStreakStore } from '@/store/useStreakStore';

// Flame size based on streak count
function getFlameScale(streak: number) {
  if (streak >= 30) return 2.0;
  if (streak >= 14) return 1.7;
  if (streak >= 7)  return 1.4;
  if (streak >= 3)  return 1.2;
  return 1.0;
}

// Flame color based on streak
function getFlameColor(streak: number) {
  if (streak >= 30) return { from: '#f59e0b', to: '#ef4444', glow: 'rgba(239,68,68,0.5)' };  // Red legend
  if (streak >= 14) return { from: '#f97316', to: '#f59e0b', glow: 'rgba(245,158,11,0.4)' }; // Orange hot
  if (streak >= 7)  return { from: '#eab308', to: '#f97316', glow: 'rgba(249,115,22,0.35)' }; // Warm
  if (streak >= 3)  return { from: '#a3e635', to: '#eab308', glow: 'rgba(234,179,8,0.3)' };   // Yellow-green
  return { from: '#60a5fa', to: '#818cf8', glow: 'rgba(96,165,250,0.2)' }; // Cool blue default
}

export default function StreakWidget() {
  const {
    currentStreak,
    longestStreak,
    freezeTokens,
    milestones,
    streakBroken,
    todayStudied,
    _load,
    clearStreakBroken,
  } = useStreakStore();

  useEffect(() => {
    _load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (streakBroken) {
      const t = setTimeout(() => clearStreakBroken(), 6000);
      return () => clearTimeout(t);
    }
  }, [streakBroken, clearStreakBroken]);

  const colors = getFlameColor(currentStreak);
  const flameScale = getFlameScale(currentStreak);
  const nextMilestone = milestones.find(m => !m.achieved);
  const daysToNext = nextMilestone ? nextMilestone.days - currentStreak : 0;
  const achievedMilestones = milestones.filter(m => m.achieved);

  return (
    <div className="glass-card p-6 relative overflow-hidden flex flex-col gap-5">
      {/* Background glow */}
      <div
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          background: `radial-gradient(circle at 80% 20%, ${colors.glow}, transparent 70%)`
        }}
      />

      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-white/90 flex items-center gap-2">
          <Flame size={18} className="text-amber-400" />
          Study Streak
        </h3>
        {/* Freeze tokens */}
        <div className="flex items-center gap-1.5">
          {Array.from({ length: 2 }).map((_, i) => (
            <div
              key={i}
              title={i < freezeTokens ? 'Freeze Token — protects your streak for 1 missed day' : 'No token'}
              className={`flex items-center justify-center w-7 h-7 rounded-lg border transition-all ${
                i < freezeTokens
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-400'
                  : 'bg-white/5 border-white/10 text-white/20'
              }`}
            >
              <Shield size={13} />
            </div>
          ))}
          <span className="text-[10px] text-white/40 ml-1">Freeze</span>
        </div>
      </div>

      {/* Streak counter + animated flame */}
      <div className="flex items-center gap-5">
        <div className="relative flex-shrink-0">
          {/* Outer glow ring */}
          <motion.div
            className="absolute inset-0 rounded-full blur-xl"
            style={{ background: colors.glow }}
            animate={{ opacity: currentStreak > 0 ? [0.4, 0.8, 0.4] : 0 }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          />
          {/* Flame icon */}
          <motion.div
            animate={currentStreak > 0 ? { scale: [1, flameScale * 0.95, 1], rotate: [-3, 3, -3] } : { scale: 1 }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="relative"
          >
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center"
              style={{
                background: `linear-gradient(135deg, ${colors.from}22, ${colors.to}22)`,
                border: `1px solid ${colors.from}44`,
                boxShadow: currentStreak > 0 ? `0 0 20px ${colors.glow}` : 'none',
              }}
            >
              <Flame
                size={32}
                style={{ color: colors.from }}
                className="drop-shadow-lg"
              />
            </div>
          </motion.div>
        </div>

        {/* Numbers */}
        <div className="flex-1">
          <motion.div
            key={currentStreak}
            initial={{ scale: 1.3, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-4xl font-extrabold text-white leading-none"
          >
            {currentStreak}
          </motion.div>
          <div className="text-sm text-white/50 mt-1">
            {currentStreak === 1 ? 'day streak' : 'day streak'}
          </div>
          <div className="text-xs text-white/30 mt-0.5 flex items-center gap-1">
            <Trophy size={11} /> Best: {longestStreak} days
          </div>
        </div>

        {/* Today badge */}
        <div className={`flex flex-col items-center justify-center w-14 h-14 rounded-2xl border transition-all ${
          todayStudied
            ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-400'
            : 'bg-white/5 border-white/10 text-white/30'
        }`}>
          {todayStudied ? <Star size={18} className="mb-1" /> : <Zap size={18} className="mb-1" />}
          <span className="text-[10px] font-bold uppercase tracking-tight">
            {todayStudied ? 'Done!' : 'Today'}
          </span>
        </div>
      </div>

      {/* Progress bar to next milestone */}
      {nextMilestone && (
        <div>
          <div className="flex justify-between text-xs text-white/40 mb-1.5">
            <span>Next: {nextMilestone.icon} {nextMilestone.label}</span>
            <span>{daysToNext > 0 ? `${daysToNext} days away` : 'Almost there!'}</span>
          </div>
          <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ background: `linear-gradient(90deg, ${colors.from}, ${colors.to})` }}
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, (currentStreak / nextMilestone.days) * 100)}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
            />
          </div>
        </div>
      )}

      {/* Achieved milestones */}
      {achievedMilestones.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {achievedMilestones.map(m => (
            <div
              key={m.days}
              title={`${m.label} — +${m.xpReward} XP`}
              className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400"
            >
              <span>{m.icon}</span>
              <span>{m.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Streak broken alert */}
      <AnimatePresence>
        {streakBroken && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute inset-x-4 bottom-4 bg-red-500/20 border border-red-500/40 rounded-xl px-4 py-2.5 text-sm text-red-300 text-center"
          >
            💔 Streak broken. Start fresh — every legend had a day-0.
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
