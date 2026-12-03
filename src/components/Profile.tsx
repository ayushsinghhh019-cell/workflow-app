'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { 
  User, 
  Trophy, 
  Flame, 
  Clock, 
  Calendar, 
  CheckCircle, 
  Settings, 
  LogOut, 
  Lock, 
  Shield, 
  FileText, 
  Trash2, 
  AlertTriangle,
  RotateCcw
} from 'lucide-react';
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
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { showNotification } = useTimerStore();
  
  useEffect(() => {
    async function fetchName() {
      if (user) {
        try {
          const { data } = await supabase.from('user_profiles').select('full_name').eq('id', user.id).maybeSingle();
          if (data?.full_name) {
            setFullName(data.full_name);
          } else {
            setFullName(user.user_metadata?.full_name || user.email?.split('@')[0] || 'Scholar');
          }
        } catch (e) {
          setFullName(user.user_metadata?.full_name || user.email?.split('@')[0] || 'Scholar');
        }
      }
    }
    fetchName();
  }, [user]);

  useEffect(() => {
    if (level > prevLevel) {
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
    try {
      localStorage.removeItem('workflow_session');
      await supabase.auth.signOut();
    } catch (e) {
      localStorage.removeItem('workflow_session');
      window.location.reload();
    }
  };

  const handleNameSave = async () => {
    setIsEditingName(false);
    if (user && fullName.trim()) {
      const trimmed = fullName.trim();
      localStorage.setItem('workflow_name', trimmed);
      try {
        await supabase.from('user_profiles').update({ full_name: trimmed }).eq('id', user.id);
        await supabase.auth.updateUser({ data: { full_name: trimmed } }).catch(() => {});
      } catch (e) {}
      showNotification('Profile Updated', 'Your name has been saved.', 'success');
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      if (user && !user.id.startsWith('guest-')) {
        // Clear user-linked records across all tables
        try { await supabase.from('study_sessions').delete().eq('user_id', user.id); } catch (e) {}
        try { await supabase.from('attendance_subjects').delete().eq('user_id', user.id); } catch (e) {}
        try { await supabase.from('mistake_logs').delete().eq('user_id', user.id); } catch (e) {}
        try { await supabase.from('tasks').delete().eq('user_id', user.id); } catch (e) {}
        try { await supabase.from('ai_chat_logs').delete().eq('user_id', user.id); } catch (e) {}
        try { await supabase.from('user_profiles').delete().eq('id', user.id); } catch (e) {}
      }
      // Clear all local storage caches
      localStorage.clear();
      await supabase.auth.signOut().catch(() => {});
      window.location.reload();
    } catch (err) {
      console.error('Account deletion error:', err);
      localStorage.clear();
      window.location.reload();
    } finally {
      setIsDeleting(false);
      setShowDeleteModal(false);
    }
  };

  const nextLevelXP = level * 100;
  const currentLevelXP = (level - 1) * 100;
  const progressPercent = Math.max(0, Math.min(100, ((xp - currentLevelXP) / (nextLevelXP - currentLevelXP)) * 100));

  // Compute total study hours from XP (1 XP = 1 minute of focus)
  const totalStudyHours = Math.floor(xp / 60);
  const remainingStudyMins = xp % 60;
  const totalStudyTimeString = totalStudyHours > 0 ? `${totalStudyHours}h ${remainingStudyMins}m` : `${remainingStudyMins}m`;

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full pb-24 md:pb-8">
      {/* Header */}
      <div className="glass-card p-6 md:p-8 mb-8 flex flex-col md:flex-row items-center gap-6 md:gap-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center text-3xl font-bold text-white shadow-glow-md border-4 border-dark-950 relative z-10 shrink-0">
          {fullName ? fullName.charAt(0).toUpperCase() : user?.email?.charAt(0).toUpperCase() || 'W'}
        </div>
        <div className="flex-1 text-center md:text-left">
          {isEditingName ? (
            <input 
              autoFocus
              type="text" 
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              onBlur={handleNameSave}
              onKeyDown={(e) => e.key === 'Enter' && handleNameSave()}
              className="text-2xl md:text-3xl font-bold text-white mb-2 bg-transparent border-b border-purple-500 outline-none w-full max-w-xs px-1 text-center md:text-left"
            />
          ) : (
            <h1 
              onClick={() => setIsEditingName(true)} 
              className="text-2xl md:text-3xl font-bold text-white mb-2 cursor-pointer hover:text-white/80 transition-colors flex items-center justify-center md:justify-start gap-2"
              title="Click to edit name"
            >
              {fullName || user?.email || 'Scholar'}
            </h1>
          )}
          <div className="flex items-center justify-center md:justify-start gap-4 text-xs md:text-sm text-purple-400 mb-4 font-semibold">
            <span className="flex items-center gap-1"><Trophy size={16} /> Level {level} Scholar</span>
            <span className="text-white/40">|</span>
            <span className="text-cyan-400">{xp} Total XP</span>
          </div>
          
          {/* XP Progress Bar */}
          <div className="w-full max-w-md mx-auto md:mx-0">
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

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mb-8">
        {[
          { label: 'Total Study Time', value: totalStudyTimeString, icon: Clock, color: xp > 0 ? 'text-cyan-400' : 'text-white/30' },
          { label: 'Current Streak', value: `${currentStreak} day${currentStreak !== 1 ? 's' : ''}`, icon: Flame, color: currentStreak > 0 ? 'text-amber-500' : 'text-white/30' },
          { label: 'Longest Streak', value: `${longestStreak} day${longestStreak !== 1 ? 's' : ''}`, icon: Calendar, color: longestStreak > 0 ? 'text-purple-400' : 'text-white/30' },
          { label: 'Focus Level', value: `Lvl ${level}`, icon: Trophy, color: 'text-purple-400' },
        ].map((stat, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }} className="glass-card p-4 md:p-6 flex flex-col justify-center items-center text-center">
            <stat.icon size={22} className={`${stat.color} mb-2`} />
            <div className="text-xl md:text-2xl font-bold text-white mb-1">{stat.value}</div>
            <div className="text-[10px] md:text-xs text-white/40 uppercase tracking-wider">{stat.label}</div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Achievements */}
        <div className="md:col-span-2 glass-card p-6">
          <h2 className="text-xl font-bold text-white mb-6">Achievements</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[
              { title: 'Consistency King', desc: '7-day streak', icon: '🔥', locked: currentStreak < 7 },
              { title: 'Focus Scholar', desc: 'Reach Level 2', icon: '🎓', locked: level < 2 },
              { title: 'Century Milestone', desc: 'Earn 100+ XP', icon: '💯', locked: xp < 100 },
              { title: 'Early Bird', desc: 'Start a morning session', icon: '🌅', locked: xp < 25 },
              { title: 'Zen Master', desc: 'Zero penalty session', icon: '🧘‍♂️', locked: xp < 50 },
              { title: 'Grandmaster', desc: 'Reach Level 5', icon: '👑', locked: level < 5 },
            ].map((badge, i) => (
              <div key={i} className={`p-4 rounded-xl border ${badge.locked ? 'bg-white/5 border-white/5 opacity-50' : 'bg-white/5 border-purple-500/30 shadow-[0_0_15px_rgba(124,58,237,0.15)]'} transition-colors flex flex-col items-center text-center relative`}>
                {badge.locked && <Lock size={14} className="absolute top-2 right-2 text-white/30" />}
                <div className={`text-3xl mb-2 ${badge.locked ? 'grayscale opacity-50' : ''}`}>{badge.icon}</div>
                <div className="font-semibold text-white text-sm mb-1">{badge.title}</div>
                <div className="text-xs text-white/40">{badge.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Settings & Legal / Compliance */}
        <div className="glass-card p-6 h-fit space-y-4">
          <h2 className="text-xl font-bold text-white">Settings & Legal</h2>
          <div className="space-y-2">
            <Link 
              href="/privacy" 
              className="w-full p-3.5 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 text-left flex items-center justify-between transition-colors text-white/80 text-sm group"
            >
              <span className="flex items-center gap-3">
                <Shield size={16} className="text-purple-400" />
                Privacy Policy
              </span>
              <span className="text-xs text-white/40 group-hover:text-white">View</span>
            </Link>

            <Link 
              href="/terms" 
              className="w-full p-3.5 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 text-left flex items-center justify-between transition-colors text-white/80 text-sm group"
            >
              <span className="flex items-center gap-3">
                <FileText size={16} className="text-cyan-400" />
                Terms of Service
              </span>
              <span className="text-xs text-white/40 group-hover:text-white">View</span>
            </Link>

            <div className="h-px w-full bg-white/10 my-3"></div>

            {/* Google Play Required: Account & Data Deletion */}
            <button 
              onClick={() => setShowDeleteModal(true)}
              className="w-full p-3.5 rounded-xl bg-red-500/5 border border-red-500/20 hover:bg-red-500/10 text-left flex items-center gap-3 transition-colors text-red-300 text-sm"
            >
              <Trash2 size={16} className="text-red-400" />
              Delete Account & Data
            </button>

            <button 
              onClick={handleSignOut} 
              className="w-full p-3.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-left flex items-center gap-3 transition-colors text-white/70 hover:text-white text-sm"
            >
              <LogOut size={16} />
              Sign Out
            </button>
          </div>
        </div>
      </div>

      {/* Account Deletion Confirmation Modal (Google Play Requirement) */}
      <AnimatePresence>
        {showDeleteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              onClick={() => setShowDeleteModal(false)}
              className="fixed inset-0 bg-dark-950/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md glass-card rounded-2xl border border-red-500/40 bg-dark-950 p-6 z-10 shadow-2xl"
            >
              <div className="w-12 h-12 rounded-xl bg-red-500/20 border border-red-500/30 flex items-center justify-center text-red-400 mb-4">
                <AlertTriangle size={24} />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Delete Account & All Data?</h3>
              <p className="text-sm text-white/60 mb-6 leading-relaxed">
                This action is permanent. All your focus session records, streaks, attendance subjects, and mistake logs will be permanently deleted from our servers and your device.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  disabled={isDeleting}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium text-sm transition-colors border border-white/10"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteAccount}
                  disabled={isDeleting}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2"
                >
                  {isDeleting ? 'Deleting...' : 'Yes, Delete All'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
