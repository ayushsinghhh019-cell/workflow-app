'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertTriangle, XCircle, Bell, BellOff, X, Lock, Eye, EyeOff } from 'lucide-react';

import Sidebar, { PageId } from '@/components/Sidebar';
import Dashboard from '@/components/Dashboard';
import StudyTimer from '@/components/StudyTimer';
import AiPlanner from '@/components/AiPlanner';
import AiInsights from '@/components/AiInsights';
import AiTutor from '@/components/AiTutor';
import FocusMode from '@/components/FocusMode';
import Profile from '@/components/Profile';
import Leaderboard from '@/components/Leaderboard';
import AttendanceTracker from '@/components/AttendanceTracker';
import MistakeNotebook from '@/components/MistakeNotebook';
import FocusDuel from '@/components/FocusDuel';
import Journal from '@/components/Journal';
import FoundersHub from '@/components/FoundersHub';
import BillingModal from '@/components/BillingModal';
import Auth from '@/components/Auth';
import Onboarding from '@/components/Onboarding';
import { supabase } from '@/lib/supabase';
import { useTimerStore } from '@/store/useTimerStore';
import { useCreditsStore } from '@/store/useCreditsStore';
import { useJournalStore } from '@/store/useJournalStore';
import { useMistakeStore } from '@/store/useMistakeStore';
import { useAttendanceStore } from '@/store/useAttendanceStore';
import { useStreakStore } from '@/store/useStreakStore';
import { useNotifications } from '@/hooks/useNotifications';
import { soundscapeEngine, SoundscapeId } from '@/lib/soundscape';
import { flushPendingNovaAlarm } from '@/lib/nova-alarm';
import { hasPendingSpotifyCallback, exchangeSpotifyCode } from '@/lib/spotify';
import { captureInviteParamsFromWindow } from '@/lib/study-invite';

const ACTIVE_PROFILE_CACHE_KEYS = [
  'workflow_session',
  'workflow_onboarded',
  'workflow_name',
  'workflow_exam',
  'workflow_subjects',
  'workflow_daily_target',
];

function clearActiveProfileCache() {
  if (typeof window === 'undefined') return;
  try {
    for (const key of ACTIVE_PROFILE_CACHE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {}
}

export default function Home() {
  const [currentPage, setCurrentPage] = useState<PageId>('dashboard');
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showNotifBanner, setShowNotifBanner] = useState(false);
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [urlDuelCode, setUrlDuelCode] = useState<string | null>(null);
  const [urlLibraryRoom, setUrlLibraryRoom] = useState<string | null>(null);
  const activeUserIdRef = useRef<string | null>(null);
  const inFlightProfileRef = useRef<{ userId: string; promise: Promise<void> } | null>(null);
  
  const notification = useTimerStore((state) => state.notification);
  const isActive = useTimerStore((state) => state.isActive);
  const timeLeft = useTimerStore((state) => state.timeLeft);
  const mode = useTimerStore((state) => state.mode);
  const activeSound = useTimerStore((state) => state.activeSound);
  const layeredSound = useTimerStore((state) => state.layeredSound);
  const volume = useTimerStore((state) => state.volume);
  const softPeekNav = useTimerStore((state) => state.softPeekNav);
  const syncClock = useTimerStore((state) => state.syncClock);

  // Notifications hook
  const { permission: notifPermission, prefs: notifPrefs, requestPermission: askNotifPermission } = useNotifications();
  const showToast = useTimerStore((state) => state.showNotification);

  // Global Web Audio soundscape sync — keeps single or dual-mixed focus frequencies seamless across screens
  useEffect(() => {
    const validIds = [
      'rain',
      'fireplace',
      'dawn',
      'gamma40',
      'alpha10',
      'brown',
      'lofi_warm',
      'deep_space',
      'zen_piano',
    ];
    if (activeSound && validIds.includes(activeSound)) {
      const secondary =
        layeredSound && validIds.includes(layeredSound) && layeredSound !== activeSound
          ? (layeredSound as SoundscapeId)
          : null;
      soundscapeEngine.start(activeSound as SoundscapeId, volume, secondary);
    } else {
      soundscapeEngine.stop();
    }
  }, [activeSound, layeredSound, volume]);

  // Show banner once after login if permission not yet decided and not dismissed
  useEffect(() => {
    const dismissed =
      typeof window !== 'undefined' &&
      localStorage.getItem('workflow_notif_banner_dismissed') === '1';
    if (session && notifPermission === 'default' && notifPrefs.enabled && !dismissed) {
      const timer = setTimeout(() => setShowNotifBanner(true), 3000);
      return () => clearTimeout(timer);
    }
  }, [session, notifPermission, notifPrefs.enabled]);

  // Global wall-clock sync — immune to minimized tab / app-switch throttling
  useEffect(() => {
    if (!isActive) return;

    syncClock();
    const interval = setInterval(() => syncClock(), 500);
    const wakeSync = () => {
      syncClock();
    };

    document.addEventListener('visibilitychange', wakeSync);
    window.addEventListener('focus', wakeSync);
    window.addEventListener('pageshow', wakeSync);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', wakeSync);
      window.removeEventListener('focus', wakeSync);
      window.removeEventListener('pageshow', wakeSync);
    };
  }, [isActive, syncClock]);

  // Speak queued Nova completion greeting immediately if finished while tab was hidden
  useEffect(() => {
    const onReturn = () => {
      if (!document.hidden) {
        flushPendingNovaAlarm();
      }
    };
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);
    return () => {
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onReturn);
    };
  }, []);

  // Show live focus countdown/stopwatch in browser tab title when active
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!isActive) {
      document.title = 'Study Flow AI — Calm Deep Focus & IIT-JEE/NEET Workspace';
      return;
    }
    const hrs = Math.floor(timeLeft / 3600);
    const mins = Math.floor((timeLeft % 3600) / 60);
    const secs = timeLeft % 60;
    const formatted =
      hrs > 0
        ? `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
        : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const label = mode === 'break' ? 'Break' : mode === 'stopwatch' ? 'Flow' : 'Focus';
    document.title = `${formatted} · ${label} — Study Flow AI`;
  }, [isActive, timeLeft, mode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const invite = captureInviteParamsFromWindow();
    if (invite) {
      if (invite.kind === 'room') {
        setUrlLibraryRoom(invite.code);
        useTimerStore.getState().setCoopRoomCode(invite.code);
        setCurrentPage('duel');
      } else if (invite.kind === 'duel') {
        setUrlDuelCode(invite.code);
        setCurrentPage('duel');
      }
    }

    const code = params.get('code');
    const state = params.get('state');
    if (hasPendingSpotifyCallback(code, state) && code) {
      exchangeSpotifyCode(code)
        .then(() => {
          useTimerStore.getState().setSpotifyOpen(true);
          useTimerStore.getState().showNotification('Spotify Connected', 'Your playlists are ready inside Focus Studio.', 'success');
          setCurrentPage('timer');
        })
        .catch((err) => {
          useTimerStore.getState().showNotification('Spotify Auth Failed', err?.message || 'Could not finish Spotify login.', 'error');
        })
        .finally(() => {
          window.history.replaceState({}, document.title, window.location.pathname);
        });
    }
  }, []);

  const syncUserProfile = useRef<((user: any) => Promise<void>) | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const search = new URLSearchParams(window.location.search);
      if (hash.get('type') === 'recovery' || search.get('type') === 'recovery') {
        setIsPasswordRecovery(true);
      }
      // Remove legacy duplicate token storage if left behind by an older build
      try {
        localStorage.removeItem('workflow_session');
      } catch {}
    }

    const hydrateLocalFromMetadata = (user: any) => {
      if (typeof window === 'undefined' || !user) return;
      const uid = user.id;
      const meta = user.user_metadata || {};
      try {
        // Isolate cached profile data per user ID so shared devices never leak onboarding state
        if (activeUserIdRef.current && activeUserIdRef.current !== uid) {
          clearActiveProfileCache();
        }
        activeUserIdRef.current = uid;

        const scopedName = meta.full_name || localStorage.getItem(`workflow_name_${uid}`);
        if (scopedName) {
          localStorage.setItem(`workflow_name_${uid}`, scopedName);
          localStorage.setItem('workflow_name', scopedName);
        }

        const scopedExam = meta.target_exam || localStorage.getItem(`workflow_exam_${uid}`);
        if (scopedExam) {
          localStorage.setItem(`workflow_exam_${uid}`, scopedExam);
          localStorage.setItem('workflow_exam', scopedExam);
        }

        const scopedSubjects =
          Array.isArray(meta.subjects) && meta.subjects.length > 0
            ? JSON.stringify(meta.subjects)
            : localStorage.getItem(`workflow_subjects_${uid}`);
        if (scopedSubjects) {
          localStorage.setItem(`workflow_subjects_${uid}`, scopedSubjects);
          localStorage.setItem('workflow_subjects', scopedSubjects);
        }

        const scopedTarget = meta.daily_target
          ? String(meta.daily_target)
          : localStorage.getItem(`workflow_daily_target_${uid}`);
        if (scopedTarget) {
          localStorage.setItem(`workflow_daily_target_${uid}`, scopedTarget);
          localStorage.setItem('workflow_daily_target', scopedTarget);
        }

        if (meta.onboarded === true) {
          localStorage.setItem(`workflow_onboarded_${uid}`, 'true');
          localStorage.setItem('workflow_onboarded', 'true');
        }
      } catch {}
    };

    const runInitProfile = async (user: any) => {
      if (!user) return;
      hydrateLocalFromMetadata(user);

      const uid = user.id;
      const localOnboarded = typeof window !== 'undefined' && (
        localStorage.getItem(`workflow_onboarded_${uid}`) === 'true' ||
        Boolean(localStorage.getItem(`workflow_name_${uid}`) && localStorage.getItem(`workflow_exam_${uid}`)) ||
        user.user_metadata?.onboarded === true
      );

      if (localOnboarded) {
        setOnboarded(true);
      }

      try {
        const profileResult = await Promise.race([
          supabase
            .from('user_profiles')
            .select('id, full_name, email, onboarded')
            .eq('id', uid)
            .maybeSingle(),
          new Promise<{ data: null; error: Error }>((resolve) =>
            setTimeout(() => resolve({ data: null, error: new Error('Profile sync timeout') }), 4500)
          ),
        ]);

        const { data: existing, error } = profileResult;

        if (error) {
          console.warn('Profile init note (query error):', error);
          setOnboarded(localOnboarded);
          return;
        }

        const nowIso = new Date().toISOString();

        if (!existing) {
          const defaultName =
            (typeof window !== 'undefined' ? localStorage.getItem(`workflow_name_${uid}`) : null) ||
            user.user_metadata?.full_name ||
            user.email?.split('@')[0] ||
            'Student';

          await supabase.from('user_profiles').upsert({
            id: uid,
            email: user.email,
            full_name: defaultName,
            last_login_at: nowIso,
            onboarded: localOnboarded,
          }, { onConflict: 'id' });

          setOnboarded(localOnboarded);
        } else {
          if (existing.full_name && typeof window !== 'undefined') {
            localStorage.setItem(`workflow_name_${uid}`, existing.full_name);
            localStorage.setItem('workflow_name', existing.full_name);
          }

          const isUserOnboarded = existing.onboarded === true || localOnboarded;

          await supabase.from('user_profiles').update({
            email: existing.email || user.email,
            last_login_at: nowIso,
            ...(isUserOnboarded && existing.onboarded !== true ? { onboarded: true } : {}),
          }).eq('id', uid);

          if (isUserOnboarded && typeof window !== 'undefined') {
            localStorage.setItem(`workflow_onboarded_${uid}`, 'true');
            localStorage.setItem('workflow_onboarded', 'true');
          }

          setOnboarded(isUserOnboarded);
        }
      } catch (err) {
        console.warn('Profile init note:', err);
        setOnboarded(localOnboarded);
      }
    };

    const initProfile = (user: any): Promise<void> => {
      if (!user?.id) return Promise.resolve();
      const existingSync = inFlightProfileRef.current;
      if (existingSync && existingSync.userId === user.id) {
        return existingSync.promise;
      }
      const promise = runInitProfile(user).finally(() => {
        if (inFlightProfileRef.current?.userId === user.id) {
          inFlightProfileRef.current = null;
        }
      });
      inFlightProfileRef.current = { userId: user.id, promise };
      return promise;
    };

    syncUserProfile.current = initProfile;

    const restoreSession = async () => {
      try {
        const { data: { session: supaSession } } = await supabase.auth.getSession();
        if (supaSession) {
          setSession(supaSession);
          useTimerStore.getState().setUser(supaSession.user || null);
          void useCreditsStore.getState().refreshWallet();
          await initProfile(supaSession.user);
        }
      } catch (e) {
        console.warn('Session restore note:', e);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      if (newSession) {
        setSession(newSession);
        useTimerStore.getState().setUser(newSession.user || null);
        if (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'PASSWORD_RECOVERY') {
          void useCreditsStore.getState().refreshWallet();
          await initProfile(newSession.user);
        }
      } else if (event === 'SIGNED_OUT') {
        activeUserIdRef.current = null;
        inFlightProfileRef.current = null;
        setIsPasswordRecovery(false);
        setSession(null);
        setOnboarded(null);
        useTimerStore.getState().setUser(null);
        useCreditsStore.getState().resetWallet();
        useJournalStore.getState().reset();
        useMistakeStore.getState().reset();
        useAttendanceStore.getState().reset();
        useStreakStore.getState().reset();
        clearActiveProfileCache();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard setCurrentPage={setCurrentPage} />;
      case 'timer':
        return <StudyTimer setCurrentPage={setCurrentPage} />;
      case 'duel':
        return (
          <FocusDuel
            initialRoomCode={urlDuelCode}
            initialLibraryRoom={urlLibraryRoom || useTimerStore.getState().coopRoomCode}
          />
        );
      case 'yaar':
        return <AiTutor initialInteractionMode="voice" setCurrentPage={setCurrentPage} />;
      case 'planner':
        return <AiPlanner setCurrentPage={setCurrentPage} />;
      case 'journal':
        return <Journal />;
      case 'insights':
        return <AiInsights />;
      case 'tutor':
        return <AiTutor initialInteractionMode="chat" setCurrentPage={setCurrentPage} />;
      case 'focus':
        return <FocusMode setCurrentPage={setCurrentPage} />;
      case 'leaderboard':
        return <Leaderboard />;
      case 'attendance':
        return <AttendanceTracker />;
      case 'mistake_book':
        return <MistakeNotebook setCurrentPage={setCurrentPage} />;
      case 'profile':
        return <Profile />;
      default:
        return <Dashboard setCurrentPage={setCurrentPage} />;
    }
  };

  if (loading || (session && onboarded === null && !isPasswordRecovery)) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-4"
        style={{ background: 'var(--surface-0)', color: 'var(--text-1)' }}
      >
        <img
          src="/logo.png"
          alt="Study Flow AI"
          className="w-12 h-12 rounded-2xl object-cover shadow-sm animate-pulse"
        />
        <div className="text-xs font-medium tracking-wider uppercase" style={{ color: 'var(--text-3)' }}>
          {session ? 'Preparing your workspace...' : 'Loading Study Flow AI...'}
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <Auth
        onAuthSuccess={(s) => {
          setSession(s);
          useTimerStore.getState().setUser(s?.user || null);
          if (s?.user) {
            void syncUserProfile.current?.(s.user);
          }
        }}
      />
    );
  }

  if (isPasswordRecovery) {
    return (
      <RecoveryPasswordScreen
        onDone={() => {
          setIsPasswordRecovery(false);
          if (typeof window !== 'undefined') {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
          showToast('Password Updated', 'Your new password is saved and active.', 'success');
        }}
      />
    );
  }

  if (onboarded === false) {
    return <Onboarding userId={session.user.id} onComplete={() => setOnboarded(true)} />;
  }

  return (
    <main
      className="min-h-screen flex relative overflow-hidden"
      style={{ background: 'var(--surface-0)', color: 'var(--text-1)' }}
    >

      {/* Global Toast Notification */}
      <AnimatePresence>
        {notification && (
          <div className="fixed top-6 inset-x-0 z-[100] flex justify-center px-3 pointer-events-none">
            <motion.div
              key={notification.id}
              initial={{ opacity: 0, y: -50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.9 }}
              className={`pointer-events-auto flex items-center gap-3 px-5 py-3.5 rounded-2xl border backdrop-blur-xl shadow-2xl max-w-[92vw] ${
                notification.type === 'success' ? 'border-emerald-500/45' :
                notification.type === 'warning' ? 'border-amber-500/45' :
                'border-red-500/45'
              }`}
              style={{
                background: 'var(--surface-2)',
                color: 'var(--text-1)',
              }}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  notification.type === 'success' ? 'bg-emerald-500/15 text-emerald-600' :
                  notification.type === 'warning' ? 'bg-amber-500/15 text-amber-600' :
                  'bg-red-500/15 text-red-600'
                }`}
              >
                {notification.type === 'success' && <CheckCircle2 size={20} />}
                {notification.type === 'warning' && <AlertTriangle size={20} />}
                {notification.type === 'error' && <XCircle size={20} />}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-sm md:text-base" style={{ color: 'var(--text-1)' }}>
                  {notification.message}
                </div>
                {notification.subtext && (
                  <div className="text-xs md:text-sm mt-0.5" style={{ color: 'var(--text-2)' }}>
                    {notification.subtext}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Push Notification Permission Banner */}
      <AnimatePresence>
        {showNotifBanner && notifPermission === 'default' && (
          <div className="fixed bottom-24 inset-x-0 z-[99] flex justify-center px-3 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, y: 80 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 80 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
              className="pointer-events-auto flex items-center gap-3 px-5 py-3.5 rounded-2xl border shadow-xl max-w-[92vw]"
              style={{
                background: 'var(--surface-2)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-1)',
              }}
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: 'var(--accent-subtle)' }}
              >
                <Bell size={18} style={{ color: 'var(--accent)' }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm" style={{ color: 'var(--text-1)' }}>Enable Study Reminders</div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>
                  Get notified when sessions finish &amp; streak reminders at 7 PM
                </div>
              </div>
              <button
                onClick={async () => {
                  const granted = await askNotifPermission();
                  if (typeof window !== 'undefined') {
                    localStorage.setItem('workflow_notif_banner_dismissed', '1');
                  }
                  setShowNotifBanner(false);
                  if (granted) {
                    showToast('Notifications Enabled', 'Session alerts and reminders are now active.', 'success');
                  } else {
                    showToast('Notifications Blocked', 'You can change this anytime in Profile → Notifications.', 'warning');
                  }
                }}
                className="btn-primary text-xs px-3 py-1.5 rounded-lg flex-shrink-0"
              >
                Allow
              </button>
              <button
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    localStorage.setItem('workflow_notif_banner_dismissed', '1');
                  }
                  setShowNotifBanner(false);
                }}
                className="p-1 rounded-lg flex-shrink-0 transition-colors"
                style={{ color: 'var(--text-3)' }}
                aria-label="Dismiss"
              >
                <X size={16} />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {currentPage !== 'focus' && (
        <Sidebar
          currentPage={currentPage}
          setCurrentPage={setCurrentPage}
          navVisibility={
            currentPage === 'timer' && isActive
              ? softPeekNav
                ? 'soft-fade'
                : 'hidden'
              : 'visible'
          }
        />
      )}
      <BillingModal />

      <div className="flex-1 relative z-10 h-[100dvh] overflow-y-auto custom-scrollbar">
        <AnimatePresence initial={false}>
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="min-h-full flex flex-col"
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  );
}

function RecoveryPasswordScreen({ onDone }: { onDone: () => void }) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updateErr) throw updateErr;
      onDone();
    } catch (err: any) {
      setError(err?.message || 'Could not update password. Request a new reset link and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="min-h-[100dvh] flex items-center justify-center px-5 py-8"
      style={{ background: 'var(--surface-0)', color: 'var(--text-1)' }}
    >
      <div
        className="w-full max-w-[400px] p-6 sm:p-8 rounded-3xl border"
        style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-lg)' }}
      >
        <div className="flex items-center gap-3 mb-5">
          <img src="/logo.png" alt="Study Flow AI" className="w-10 h-10 rounded-xl object-cover shadow-sm" />
          <div>
            <h1 className="text-lg font-bold" style={{ color: 'var(--text-1)' }}>Set New Password</h1>
            <p className="text-xs" style={{ color: 'var(--text-3)' }}>Choose a strong password for your account</p>
          </div>
        </div>

        {error && (
          <div
            className="mb-4 px-3.5 py-2.5 rounded-xl text-xs font-medium"
            style={{ background: 'rgba(220,38,38,0.08)', color: 'var(--color-danger)', border: '1px solid rgba(220,38,38,0.20)' }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSave} noValidate className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-2)' }}>
              New Password
            </label>
            <div className="relative">
              <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-3)' }} />
              <input
                type={showPass ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="input-premium pl-10 pr-11 text-base sm:text-sm"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5"
                style={{ color: 'var(--text-3)' }}
                aria-label={showPass ? 'Hide password' : 'Show password'}
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-2)' }}>
              Confirm Password
            </label>
            <div className="relative">
              <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-3)' }} />
              <input
                type={showPass ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="input-premium pl-10 text-base sm:text-sm"
                autoComplete="new-password"
              />
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary w-full h-12 text-sm">
            {saving ? 'Updating password...' : 'Save New Password & Continue'}
          </button>
        </form>
      </div>
    </div>
  );
}
