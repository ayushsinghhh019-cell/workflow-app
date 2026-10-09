'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { User, Trophy, Flame, Clock, Calendar, CheckCircle, Settings, LogOut, Lock } from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';
import { supabase } from '@/lib/supabase';
import confetti from 'canvas-confetti';

export default function Profile() {
  const { user, xp, level, currentStreak, longestStreak } = useTimerStore((state) => ({ 
    user: state.user, 
    xp: state.xp, 
    level: state.level,
    currentStreak: state.currentStreak,
    longestStreak: state.longestStreak
  }));
  const [prevLevel, setPrevLevel] = useState(level);
  const [fullName, setFullName] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);
  const { showNotification } = useTimerStore();
  
  useEffect(() => {
    async function fetchName() {
      if (user) {
        const { data } = await supabase.from('user_profiles').select('full_name').eq('id', user.id).single();
        if (data?.full_name) {
          setFullName(data.full_name);
        } else {
          setFullName(user.user_metadata?.full_name || user.email?.split('@')[0] || 'Student');
        }
      }
    }
    fetchName();
  }, [user]);

  useEffect(() => {
    if (level > prevLevel) {
      // Fire confetti when level increases!
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#a855f7', '#06b6d4', '#ffffff']
      });
      setPrevLevel(level);
    }
  }, [level, prevLevel]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  const handleNameSave = async () => {
    setIsEditingName(false);
    if (user && fullName.trim()) {
      await supabase.from('user_profiles').update({ full_name: fullName.trim() }).eq('id', user.id);
      showNotification('Profile Updated', 'Your name has been saved.', 'success');
    }
  };

  const nextLevelXP = level * 100;
  const currentLevelXP = (level - 1) * 100;
  const progressPercent = Math.max(0, Math.min(100, ((xp - currentLevelXP) / (nextLevelXP - currentLevelXP)) * 100));

  return (
    <div className="p-8 max-w-5xl mx-auto w-full">
      {/* Header */}
      <div className="glass-card p-8 mb-8 flex items-center gap-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl"></div>
        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center text-3xl font-bold text-white shadow-glow-md border-4 border-dark-950 relative z-10">
          {fullName ? fullName.charAt(0).toUpperCase() : user?.email?.charAt(0).toUpperCase() || 'S'}
        </div>
        <div className="flex-1">
          {isEditingName ? (
            <input 
              autoFocus
              type="text" 
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              onBlur={handleNameSave}
              onKeyDown={(e) => e.key === 'Enter' && handleNameSave()}
              className="text-3xl font-bold text-white mb-2 bg-transparent border-b border-purple-500 outline-none w-full max-w-xs px-1"
            />
          ) : (
            <h1 
              onClick={() => setIsEditingName(true)} 
              className="text-3xl font-bold text-white mb-2 cursor-pointer hover:text-white/80 transition-colors flex items-center gap-3"
              title="Click to edit name"
            >
              {fullName || user?.email || 'Student'}
            </h1>
          )}
          <div className="flex items-center gap-4 text-sm text-purple-400 mb-4 font-semibold">
            <span className="flex items-center gap-1"><Trophy size={16} /> Level {level} Scholar</span>
            <span className="text-white/40">|</span>
            <span className="text-cyan-400">{xp} Total XP</span>
          </div>
          
          {/* XP Progress Bar */}
          <div className="w-full max-w-md">
            <div className="flex justify-between text-xs text-white/50 mb-1">
              <span>Level {level}</span>
              <span>Level {level + 1}</span>
            </div>
            <div className="h-3 w-full bg-dark-900 rounded-full overflow-hidden border border-white/5 relative">
              <motion.div 
                className="absolute top-0 left-0 h-full bg-gradient-to-r from-purple-500 to-cyan-500"
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 1, delay: 0.2 }}
              />
            </div>
            <div className="text-right text-xs text-white/40 mt-1">{nextLevelXP - xp} XP to next level</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        {[
          { label: 'Total Study Time', value: '0h', icon: Clock, color: 'text-white/30' },
          { label: 'Current Streak', value: `${currentStreak} day${currentStreak !== 1 ? 's' : ''}`, icon: Flame, color: currentStreak > 0 ? 'text-amber-500' : 'text-white/30' },
          { label: 'Longest Streak', value: `${longestStreak} day${longestStreak !== 1 ? 's' : ''}`, icon: Calendar, color: longestStreak > 0 ? 'text-purple-400' : 'text-white/30' },
          { label: 'Sessions', value: '0', icon: CheckCircle, color: 'text-white/30' },
        ].map((stat, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }} className="glass-card p-6 flex flex-col justify-center items-center text-center">
            <stat.icon size={24} className={`${stat.color} mb-3`} />
            <div className="text-2xl font-bold text-white/50 mb-1">{stat.value}</div>
            <div className="text-xs text-white/30 uppercase tracking-wider">{stat.label}</div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Achievements */}
        <div className="md:col-span-2 glass-card p-6">
          <h2 className="text-xl font-bold text-white mb-6">Achievements</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[
              { title: 'Consistency King', desc: '7-day streak', icon: '🔥', locked: true },
              { title: 'Marathon Runner', desc: '6+ hours in one day', icon: '🏃‍♂️', locked: true },
              { title: 'Subject Master', desc: '50+ hrs in one subject', icon: '👑', locked: true },
              { title: 'Early Bird', desc: '5 AM study session', icon: '🌅', locked: true },
              { title: 'Night Owl', desc: 'Study past midnight', icon: '🦉', locked: true },
              { title: 'Century', desc: '100 total hours', icon: '💯', locked: true },
            ].map((badge, i) => (
              <div key={i} className={`p-4 rounded-xl border ${badge.locked ? 'bg-white/5 border-white/5 opacity-50' : 'bg-white/5 border-white/10 hover:bg-white/10'} transition-colors flex flex-col items-center text-center relative`}>
                {badge.locked && <Lock size={14} className="absolute top-2 right-2 text-white/30" />}
                <div className="text-3xl mb-2 grayscale opacity-50">{badge.icon}</div>
                <div className="font-semibold text-white/50 text-sm mb-1">{badge.title}</div>
                <div className="text-xs text-white/30">{badge.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Settings */}
        <div className="glass-card p-6 h-fit">
          <h2 className="text-xl font-bold text-white mb-6">Settings</h2>
          <div className="space-y-2">
            {[
              { icon: User, label: 'Edit Profile' },
              { icon: Settings, label: 'Preferences' },
            ].map((item, i) => (
              <button key={i} className="w-full p-4 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 text-left flex items-center gap-3 transition-colors text-white/80">
                <item.icon size={18} className="text-white/50" />
                {item.label}
              </button>
            ))}
            <div className="h-px w-full bg-white/10 my-4"></div>
            <button onClick={handleSignOut} className="w-full p-4 rounded-xl bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 text-left flex items-center gap-3 transition-colors text-red-400">
              <LogOut size={18} />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
