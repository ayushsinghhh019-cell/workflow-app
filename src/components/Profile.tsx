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
  Send,
  Pencil,
  Check,
} from 'lucide-react';
import UserAvatar, {
  AVATAR_PRESETS,
  normalizeAvatarId,
  persistAvatarChoice,
  readStoredAvatarChoice,
} from '@/components/UserAvatar';
import { useTimerStore } from '@/store/useTimerStore';
import { useCreditsStore } from '@/store/useCreditsStore';
import { useJournalStore } from '@/store/useJournalStore';
import { useMistakeStore } from '@/store/useMistakeStore';
import { useAttendanceStore } from '@/store/useAttendanceStore';
import { useStreakStore } from '@/store/useStreakStore';
import { useNotifications } from '@/hooks/useNotifications';
import { ProgressRing } from '@/components/VisualRing';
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
  const [avatarChoice, setAvatarChoice] = useState<string>('monogram');
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [profileTab, setProfileTab] = useState<'achievements' | 'reminders' | 'account'>('achievements');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { showNotification } = useTimerStore();
  const { wallet, subscription, setBillingModalOpen } = useCreditsStore();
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
        setAvatarChoice(readStoredAvatarChoice(user));
        try {
          const { data } = await supabase
            .from('user_profiles')
            .select('full_name, avatar_url')
            .eq('id', user.id)
            .maybeSingle();
          if (data?.full_name) {
            setFullName(data.full_name);
          } else {
            setFullName(user.user_metadata?.full_name || user.email?.split('@')[0] || 'Scholar');
          }
          if (data?.avatar_url) {
            setAvatarChoice(normalizeAvatarId(data.avatar_url));
          }
        } catch (e) {
          setFullName(user.user_metadata?.full_name || user.email?.split('@')[0] || 'Scholar');
        }
      }
    }
    fetchName();
  }, [user]);

  const handleSelectAvatar = async (id: string) => {
    setAvatarChoice(id);
    await persistAvatarChoice(user, id);
    const label = AVATAR_PRESETS.find((p) => p.id === id)?.label || 'Avatar';
    showNotification('Avatar Updated', `Equipped ${label}.`, 'success');
  };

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
      useJournalStore.getState().reset();
      useMistakeStore.getState().reset();
      useAttendanceStore.getState().reset();
      useStreakStore.getState().reset();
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
    <div className="page-shell space-y-6">
      <header>
        <p className="section-eyebrow">Profile &amp; Preferences</p>
        <h1 className="page-title mt-1">Scholar Identity</h1>
      </header>

      {/* Hero Profile Card */}
      <div className="card-hero p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setAvatarPickerOpen((v) => !v)}
              title="Choose your avatar"
              aria-expanded={avatarPickerOpen}
              className="relative group shrink-0 focus:outline-none"
            >
              <UserAvatar
                avatarChoice={avatarChoice}
                name={fullName || user?.email}
                sizePx={76}
                roundedClass="rounded-3xl"
              />
              <span
                className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full border flex items-center justify-center shadow-sm transition-transform group-hover:scale-110"
                style={{
                  background: 'var(--surface-1)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-1)',
                }}
              >
                <Pencil size={11} />
              </span>
            </button>
            <div className="min-w-0">
              {isEditingName ? (
                <input
                  autoFocus
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  onBlur={handleNameSave}
                  onKeyDown={(e) => e.key === 'Enter' && handleNameSave()}
                  className="font-display text-2xl font-bold bg-transparent border-b outline-none w-full max-w-xs px-1"
                  style={{ color: 'var(--text-1)', borderColor: 'var(--accent)' }}
                />
              ) : (
                <h2
                  onClick={() => setIsEditingName(true)}
                  className="font-display text-2xl sm:text-3xl font-bold cursor-pointer truncate hover:opacity-80"
                  style={{ color: 'var(--text-1)' }}
                  title="Click to edit display name"
                >
                  {fullName || user?.email || 'Scholar'}
                </h2>
              )}
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="text-xs font-mono-stat" style={{ color: 'var(--text-2)' }}>
                  {user?.email} · Click name to edit
                </span>
                <button
                  type="button"
                  onClick={() => setAvatarPickerOpen((v) => !v)}
                  className="text-[11px] font-semibold underline-offset-2 hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  {avatarPickerOpen ? 'Hide avatars' : 'Choose avatar'}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <span
                  className="font-mono-stat text-xs font-bold px-2.5 py-1 rounded-full border inline-flex items-center gap-1"
                  style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--accent)' }}
                >
                  <Trophy size={12} /> Level {level}
                </span>
                <span
                  className="font-mono-stat text-xs font-bold px-2.5 py-1 rounded-full border inline-flex items-center gap-1"
                  style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--text-1)' }}
                >
                  <Clock size={12} style={{ color: 'var(--accent)' }} /> {totalStudyTimeString}
                </span>
                <span
                  className="font-mono-stat text-xs font-bold px-2.5 py-1 rounded-full border inline-flex items-center gap-1"
                  style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--color-warning)' }}
                >
                  <Flame size={12} /> {currentStreak}d (Best {longestStreak}d)
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0 self-start sm:self-center">
            <ProgressRing
              value={Math.round(progressPercent)}
              size={84}
              strokeWidth={7}
              color="var(--accent-light)"
              label={`${Math.round(progressPercent)}%`}
              sublabel={`L${level + 1}`}
            />
            <div className="text-xs font-mono-stat">
              <div className="font-bold" style={{ color: 'var(--text-1)' }}>{xp} XP</div>
              <div style={{ color: 'var(--text-3)' }}>{Math.max(0, nextLevelXP - xp)} to L{level + 1}</div>
            </div>
          </div>
        </div>

        {/* Inline Avatar Selector Tray */}
        <AnimatePresence>
          {avatarPickerOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden border-t pt-4"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-2)' }}>
                  Choose Your Scholar Avatar
                </span>
                <span className="text-[11px]" style={{ color: 'var(--text-3)' }}>
                  Syncs to header &amp; leaderboard
                </span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
                {AVATAR_PRESETS.map((preset) => {
                  const selected = avatarChoice === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => void handleSelectAvatar(preset.id)}
                      className="relative flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition-all hover:-translate-y-0.5"
                      style={{
                        background: selected ? 'var(--accent-subtle)' : 'var(--surface-1)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border-default)',
                      }}
                    >
                      <UserAvatar
                        avatarChoice={preset.id}
                        name={fullName || user?.email}
                        sizePx={44}
                        roundedClass="rounded-full"
                      />
                      <span
                        className="text-[10px] font-semibold truncate max-w-full"
                        style={{ color: selected ? 'var(--accent)' : 'var(--text-2)' }}
                      >
                        {preset.label}
                      </span>
                      {selected && (
                        <span
                          className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full flex items-center justify-center"
                          style={{ background: 'var(--accent)', color: '#ffffff' }}
                        >
                          <Check size={9} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Section Navigation Pills */}
      <div
        className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl border w-fit"
        style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
      >
        {[
          { id: 'achievements' as const, label: 'Achievements', icon: Trophy },
          { id: 'reminders' as const, label: 'Notifications', icon: Bell },
          { id: 'account' as const, label: 'Settings & Legal', icon: Settings },
        ].map((tab) => {
          const active = profileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setProfileTab(tab.id)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all"
              style={{
                background: active ? 'var(--accent)' : 'transparent',
                color: active ? '#fff' : 'var(--text-2)',
              }}
            >
              <tab.icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ACHIEVEMENTS */}
      {profileTab === 'achievements' && (
        <div className="card p-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {[
              { title: 'Consistency King', desc: '7-day streak', icon: '🔥', locked: currentStreak < 7 },
              { title: 'Focus Scholar', desc: 'Reach Level 2', icon: '🎓', locked: level < 2 },
              { title: 'Century Milestone', desc: 'Earn 100+ XP', icon: '💯', locked: xp < 100 },
              { title: 'Early Bird', desc: '25m+ focused', icon: '🌅', locked: xp < 25 },
              { title: 'Zen Master', desc: '50m+ focused', icon: '🧘', locked: xp < 50 },
              { title: 'Grandmaster', desc: 'Reach Level 5', icon: '👑', locked: level < 5 },
            ].map((badge, i) => (
              <div
                key={i}
                className="p-4 rounded-2xl border flex flex-col items-center text-center relative transition-colors"
                style={{
                  background: badge.locked ? 'var(--surface-1)' : 'var(--accent-subtle)',
                  borderColor: badge.locked ? 'var(--border-subtle)' : 'var(--accent)',
                  opacity: badge.locked ? 0.55 : 1,
                }}
              >
                {badge.locked && <Lock size={13} className="absolute top-2.5 right-2.5" style={{ color: 'var(--text-3)' }} />}
                <div className={`text-2xl mb-2 ${badge.locked ? 'grayscale' : ''}`}>{badge.icon}</div>
                <div className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>{badge.title}</div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>{badge.desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: NOTIFICATIONS */}
      {profileTab === 'reminders' && (
        <div className="card p-6 space-y-5">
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
                  <h2 className="text-base font-bold" style={{ color: 'var(--text-1)' }}>
                    Notifications &amp; Study Reminders
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                    Timer alerts and daily check-ins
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
      )}

      {/* TAB 3: ACCOUNT & LEGAL */}
      {profileTab === 'account' && (
        <div className="space-y-4 max-w-xl">
          <div className="card p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                Plan &amp; Flow Credits
              </p>
              <div className="text-base font-bold mt-0.5" style={{ color: 'var(--text-1)' }}>
                {wallet?.tierName || 'Free'} · <span className="font-mono-stat">{wallet?.creditsRemaining ?? 60} FC left</span>
              </div>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>
                {subscription?.razorpaySubscriptionId && wallet?.tierId !== 'free'
                  ? subscription.cancelAtPeriodEnd
                    ? `Cancels on ${subscription.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).toLocaleDateString('en-IN') : 'cycle end'}`
                    : `Auto-renews${subscription.currentPeriodEnd ? ` on ${new Date(subscription.currentPeriodEnd).toLocaleDateString('en-IN')}` : ''}`
                  : 'Upgrade to Flow Plus (₹79/mo) or Flow Pro (₹199/mo)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBillingModalOpen(true)}
              className="btn-primary h-9 px-4 text-xs font-bold shrink-0"
            >
              {wallet?.tierId && wallet.tierId !== 'free' ? 'Manage Plan' : 'Upgrade Plan'}
            </button>
          </div>

          <div className="card p-6 space-y-3">
          <h2 className="text-base font-bold mb-1" style={{ color: 'var(--text-1)' }}>Settings &amp; Legal</h2>
          <Link
            href="/pricing"
            className="w-full p-3.5 rounded-xl border flex items-center justify-between transition-colors text-sm font-medium"
            style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--text-1)' }}
          >
            <span className="flex items-center gap-3">
              <Trophy size={16} style={{ color: 'var(--color-warning)' }} />
              Pricing &amp; Plans
            </span>
            <span className="text-xs" style={{ color: 'var(--text-3)' }}>View →</span>
          </Link>

          <Link
            href="/refunds"
            className="w-full p-3.5 rounded-xl border flex items-center justify-between transition-colors text-sm font-medium"
            style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--text-1)' }}
          >
            <span className="flex items-center gap-3">
              <FileText size={16} style={{ color: 'var(--accent)' }} />
              Refund &amp; Cancellation Policy
            </span>
            <span className="text-xs" style={{ color: 'var(--text-3)' }}>View →</span>
          </Link>
          <Link
            href="/privacy"
            className="w-full p-3.5 rounded-xl border flex items-center justify-between transition-colors text-sm font-medium"
            style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--text-1)' }}
          >
            <span className="flex items-center gap-3">
              <Shield size={16} style={{ color: 'var(--accent)' }} />
              Privacy Policy
            </span>
            <span className="text-xs" style={{ color: 'var(--text-3)' }}>View →</span>
          </Link>

          <Link
            href="/terms"
            className="w-full p-3.5 rounded-xl border flex items-center justify-between transition-colors text-sm font-medium"
            style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--text-1)' }}
          >
            <span className="flex items-center gap-3">
              <FileText size={16} style={{ color: 'var(--color-info)' }} />
              Terms of Service
            </span>
            <span className="text-xs" style={{ color: 'var(--text-3)' }}>View →</span>
          </Link>

          <div className="h-px w-full my-2" style={{ background: 'var(--border-subtle)' }} />

          <button
            onClick={() => setShowDeleteModal(true)}
            className="w-full p-3.5 rounded-xl border text-left flex items-center gap-3 transition-colors text-sm font-semibold"
            style={{ background: 'rgba(220,38,38,0.06)', borderColor: 'rgba(220,38,38,0.25)', color: 'var(--color-danger)' }}
          >
            <Trash2 size={16} />
            Delete Account &amp; Data
          </button>

          <button
            onClick={handleSignOut}
            className="w-full p-3.5 rounded-xl border text-left flex items-center gap-3 transition-colors text-sm font-semibold"
            style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--text-1)' }}
          >
            <LogOut size={16} />
            Sign Out
          </button>
          </div>
        </div>
      )}

      {/* Account Deletion Confirmation Modal (Google Play Requirement) */}
      <AnimatePresence>
        {showDeleteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowDeleteModal(false)}
              className="fixed inset-0 bg-black/55 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md card p-6 z-10 shadow-2xl"
              style={{ borderColor: 'rgba(220,38,38,0.35)' }}
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
                style={{ background: 'rgba(220,38,38,0.12)', color: 'var(--color-danger)' }}
              >
                <AlertTriangle size={24} />
              </div>
              <h3 className="font-display text-xl font-bold mb-2" style={{ color: 'var(--text-1)' }}>
                Delete Account &amp; All Data?
              </h3>
              <p className="text-sm mb-6 leading-relaxed" style={{ color: 'var(--text-2)' }}>
                This action is permanent. All your focus records, streaks, attendance subjects, and mistake logs will be permanently deleted.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  disabled={isDeleting}
                  className="btn-secondary flex-1 text-sm"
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
