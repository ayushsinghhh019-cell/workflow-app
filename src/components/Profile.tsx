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
  RotateCcw,
  Bell,
  BellOff,
  Send
} from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';
import { useNotifications } from '@/hooks/useNotifications';
import { supabase } from '@/lib/supabase';
import { getAuthedJsonHeaders } from '@/lib/auth-headers';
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
  const {
    permission: notifPermission,
    prefs: notifPrefs,
    webPushState,
    webPushNote,
    updatePrefs: updateNotifPrefs,
    refreshPermission: refreshNotifPermission,
    requestPermission: requestNotifPermission,
    sendTestNotification,
    isGranted: isNotifGranted,
    isDenied: isNotifDenied,
    isUnsupported: isNotifUnsupported,
  } = useNotifications();
  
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
    const activeKeysToClear = [
      'workflow_session',
      'workflow_onboarded',
      'workflow_name',
      'workflow_exam',
      'workflow_subjects',
      'workflow_daily_target',
    ];
    try {
      for (const key of activeKeysToClear) localStorage.removeItem(key);
      await supabase.auth.signOut();
    } catch (e) {
      for (const key of activeKeysToClear) localStorage.removeItem(key);
      window.location.reload();
    }
  };

  const handleNameSave = async () => {
    setIsEditingName(false);
    if (user && fullName.trim()) {
      const trimmed = fullName.trim();
      try {
        localStorage.setItem('workflow_name', trimmed);
        localStorage.setItem(`workflow_name_${user.id}`, trimmed);
      } catch {}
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
        const headers = await getAuthedJsonHeaders();
        const serverDel = await fetch('/api/account/delete', {
          method: 'POST',
          headers,
        }).catch(() => null);

        // Fallback client-side table cleanup if server deletion was unavailable
        if (!serverDel || !serverDel.ok) {
          try { await supabase.from('study_sessions').delete().eq('user_id', user.id); } catch (e) {}
          try { await supabase.from('attendance_subjects').delete().eq('user_id', user.id); } catch (e) {}
          try { await supabase.from('mistake_logs').delete().eq('user_id', user.id); } catch (e) {}
          try { await supabase.from('tasks').delete().eq('user_id', user.id); } catch (e) {}
          try { await supabase.from('ai_chat_logs').delete().eq('user_id', user.id); } catch (e) {}
          try { await supabase.from('journal_entries').delete().eq('user_id', user.id); } catch (e) {}
          try { await supabase.from('user_profiles').delete().eq('id', user.id); } catch (e) {}
        }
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

  const handleEnableNotifications = async () => {
    const granted = await requestNotifPermission();
    if (granted) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('workflow_notif_banner_dismissed', '1');
      }
      const res = await sendTestNotification();
      showNotification(
        'Browser Notifications Active',
        res.deliveredVia === 'web-push'
          ? 'Background Service Worker push + daily reminders are active.'
          : 'Focus timer alerts and daily reminders are enabled.',
        'success',
      );
    } else {
      showNotification('Permission Not Granted', 'Allow notifications in browser site settings to turn them on.', 'warning');
    }
  };

  const handleSendTestAlert = async () => {
    const res = await sendTestNotification();
    if (res.deliveredVia === 'web-push') {
      showNotification(
        'Background Web Push Sent',
        'Delivered via Service Worker — works even with no open tab.',
        'success',
      );
    } else if (res.deliveredVia === 'local') {
      showNotification(
        'Local Test Alert Sent',
        'Delivered via browser tab (enable VAPID keys on server for closed-tab push).',
        'success',
      );
    } else {
      showNotification('Unable to Send', res.error || 'Browser notification permission is not currently granted.', 'warning');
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
        <div className="md:col-span-2 space-y-6">
          {/* Achievements */}
          <div className="glass-card p-6">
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

          {/* Notification Settings */}
          <div className="glass-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'var(--accent-subtle)' }}
                >
                  {isNotifGranted && notifPrefs.enabled ? (
                    <Bell size={18} style={{ color: 'var(--accent)' }} />
                  ) : (
                    <BellOff size={18} style={{ color: 'var(--text-3)' }} />
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-bold" style={{ color: 'var(--text-1)' }}>
                    Notifications &amp; Study Reminders
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                    Manage timer completion alerts and daily study check-ins
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                    isNotifGranted
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600'
                      : isNotifDenied
                      ? 'bg-red-500/10 border-red-500/30 text-red-600'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-700'
                  }`}
                >
                  {isNotifUnsupported
                    ? 'Browser Unsupported'
                    : isNotifGranted
                    ? 'Permission Granted'
                    : isNotifDenied
                    ? 'Blocked in Browser'
                    : 'Not Enabled'}
                </span>
                {isNotifGranted && (
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                      webPushState === 'active'
                        ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-700'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-700'
                    }`}
                  >
                    {webPushState === 'active'
                      ? 'Background Push Active'
                      : webPushState === 'vapid_missing'
                      ? 'Tab-Only (VAPID Needed)'
                      : webPushState === 'db_setup_needed'
                      ? 'Tab-Only (Run Push SQL)'
                      : webPushState === 'signin_required'
                      ? 'Tab-Only (Guest Mode)'
                      : webPushState === 'checking'
                      ? 'Checking Service Worker...'
                      : 'Tab-Only Mode'}
                  </span>
                )}
              </div>
            </div>

            {!isNotifUnsupported && !isNotifGranted && (
              <div
                className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
              >
                <div className="text-xs leading-relaxed" style={{ color: 'var(--text-2)' }}>
                  {isNotifDenied ? (
                    <>
                      Notifications are blocked in your browser. Click the site settings icon in the address bar, set <strong>Notifications</strong> to <strong>Allow</strong>, then click Re-check.
                    </>
                  ) : (
                    <>
                      Allow browser notifications to get focus/break completion chimes and daily study nudges.
                    </>
                  )}
                </div>
                {isNotifDenied ? (
                  <button
                    onClick={refreshNotifPermission}
                    className="px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
                    style={{
                      background: 'var(--surface-1)',
                      borderColor: 'var(--border-default)',
                      color: 'var(--text-1)',
                    }}
                  >
                    <RotateCcw size={14} />
                    Re-check
                  </button>
                ) : (
                  <button
                    onClick={handleEnableNotifications}
                    className="btn-primary text-xs px-4 py-2 rounded-xl shrink-0"
                  >
                    Enable Notifications
                  </button>
                )}
              </div>
            )}

            <div className="space-y-2.5">
              {/* Master switch */}
              <div
                className="p-3.5 rounded-xl border flex items-center justify-between gap-4"
                style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
              >
                <div>
                  <div className="text-sm font-semibold" style={{ color: 'var(--text-1)' }}>
                    Enable Study Notifications
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text-3)' }}>
                    Master switch for browser timer alerts and scheduled reminders
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={notifPrefs.enabled}
                  disabled={!isNotifGranted}
                  onClick={() => updateNotifPrefs({ enabled: !notifPrefs.enabled })}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                    !isNotifGranted ? 'opacity-40 cursor-not-allowed bg-stone-300' :
                    notifPrefs.enabled ? 'bg-emerald-600' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      notifPrefs.enabled && isNotifGranted ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Granular toggles */}
              {[
                {
                  key: 'timerAlerts' as const,
                  title: 'Focus & Break Completion Alerts',
                  desc: 'Alert when a focus block or break timer ends',
                },
                {
                  key: 'morningCheckin' as const,
                  title: 'Morning Check-in (8:00 AM)',
                  desc: 'Daily nudge to set your AI Planner priorities',
                },
                {
                  key: 'eveningReminder' as const,
                  title: 'Evening Study Reminder (7:00 PM)',
                  desc: 'Reminder to lock in for your evening focus session',
                },
                {
                  key: 'streakGuard' as const,
                  title: 'Smart Streak Guard (9:30 PM)',
                  desc: 'Only alerts if you haven\'t logged any focus session today',
                },
              ].map((item) => {
                const active = isNotifGranted && notifPrefs.enabled && notifPrefs[item.key];
                const disabled = !isNotifGranted || !notifPrefs.enabled;
                return (
                  <div
                    key={item.key}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-4 transition-opacity ${
                      disabled ? 'opacity-55' : ''
                    }`}
                    style={{ background: 'var(--surface-1)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div>
                      <div className="text-sm font-medium" style={{ color: 'var(--text-1)' }}>
                        {item.title}
                      </div>
                      <div className="text-xs" style={{ color: 'var(--text-3)' }}>
                        {item.desc}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={notifPrefs[item.key]}
                      disabled={disabled}
                      onClick={() => updateNotifPrefs({ [item.key]: !notifPrefs[item.key] })}
                      className={`w-10 h-5 rounded-full transition-colors p-0.5 shrink-0 ${
                        disabled ? 'cursor-not-allowed bg-stone-300' :
                        active ? 'bg-emerald-600' : 'bg-stone-300'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${
                          active ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px]" style={{ color: 'var(--text-3)' }}>
                {webPushState === 'active'
                  ? 'Service Worker registered — timer alerts & cron pushes reach you even with closed tabs.'
                  : webPushNote || 'Scheduled browser reminders fire while a Study Flow AI tab is open (enable Web Push VAPID + DB migration for closed-tab delivery).'}
              </p>
              {isNotifGranted && (
                <button
                  onClick={() => void handleSendTestAlert()}
                  className="px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  style={{
                    background: 'var(--surface-2)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-1)',
                  }}
                >
                  <Send size={13} />
                  Send Test Alert
                </button>
              )}
            </div>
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
