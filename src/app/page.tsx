'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertTriangle, XCircle, Bell, BellOff, X } from 'lucide-react';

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
import Auth from '@/components/Auth';
import Onboarding from '@/components/Onboarding';
import { supabase } from '@/lib/supabase';
import { useTimerStore } from '@/store/useTimerStore';
import { useNotifications } from '@/hooks/useNotifications';
import { soundscapeEngine, SoundscapeId } from '@/lib/soundscape';
import { hasPendingSpotifyCallback, exchangeSpotifyCode } from '@/lib/spotify';

export default function Home() {
  const [currentPage, setCurrentPage] = useState<PageId>('dashboard');
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showNotifBanner, setShowNotifBanner] = useState(false);
  const [onboarded, setOnboarded] = useState<boolean | null>(() => {
    if (typeof window !== 'undefined') {
      const isDone = localStorage.getItem('workflow_onboarded') === 'true' ||
        Boolean(localStorage.getItem('workflow_name') && localStorage.getItem('workflow_exam'));
      return isDone ? true : null;
    }
    return null;
  });
  const [urlDuelCode, setUrlDuelCode] = useState<string | null>(null);
  
  const notification = useTimerStore((state) => state.notification);
  const isActive = useTimerStore((state) => state.isActive);
  const timeLeft = useTimerStore((state) => state.timeLeft);
  const mode = useTimerStore((state) => state.mode);
  const activeSound = useTimerStore((state) => state.activeSound);
  const volume = useTimerStore((state) => state.volume);
  const tick = useTimerStore((state) => state.tick);

  // Notifications hook
  const { permission: notifPermission, prefs: notifPrefs, requestPermission: askNotifPermission } = useNotifications();
  const showToast = useTimerStore((state) => state.showNotification);

  // Global Web Audio soundscape sync — keeps focus frequencies seamless across screens
  useEffect(() => {
    if (activeSound && ['rain', 'gamma40', 'alpha10', 'brown'].includes(activeSound)) {
      soundscapeEngine.start(activeSound as SoundscapeId, volume);
    } else {
      soundscapeEngine.stop();
    }
  }, [activeSound, volume]);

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

  // Global tick — survives page navigation since page.tsx never unmounts
  const globalTickRef = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (globalTickRef.current) clearInterval(globalTickRef.current);
    if (isActive && (mode === 'stopwatch' || timeLeft > 0)) {
      globalTickRef.current = setInterval(() => tick(), 1000);
    }
    return () => {
      if (globalTickRef.current) clearInterval(globalTickRef.current);
    };
  }, [isActive, mode, timeLeft, tick]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const duel = params.get('duel');
    if (duel) {
      setUrlDuelCode(duel);
      setCurrentPage('duel');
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

  useEffect(() => {
    const hydrateLocalFromMetadata = (user: any) => {
      if (typeof window === 'undefined' || !user) return;
      const meta = user.user_metadata || {};
      try {
        if (meta.full_name && !localStorage.getItem('workflow_name')) {
          localStorage.setItem('workflow_name', meta.full_name);
        }
        if (meta.target_exam && !localStorage.getItem('workflow_exam')) {
          localStorage.setItem('workflow_exam', meta.target_exam);
        }
        if (Array.isArray(meta.subjects) && meta.subjects.length > 0 && !localStorage.getItem('workflow_subjects')) {
          localStorage.setItem('workflow_subjects', JSON.stringify(meta.subjects));
        }
        if (meta.daily_target && !localStorage.getItem('workflow_daily_target')) {
          localStorage.setItem('workflow_daily_target', String(meta.daily_target));
        }
        if (meta.onboarded === true) {
          localStorage.setItem('workflow_onboarded', 'true');
          localStorage.setItem(`workflow_onboarded_${user.id}`, 'true');
        }
      } catch {}
    };

    const initProfile = async (user: any) => {
      if (!user) return;
      hydrateLocalFromMetadata(user);

      const localOnboarded = typeof window !== 'undefined' && (
        localStorage.getItem(`workflow_onboarded_${user.id}`) === 'true' ||
        localStorage.getItem('workflow_onboarded') === 'true' ||
        Boolean(localStorage.getItem('workflow_name') && localStorage.getItem('workflow_exam')) ||
        user.user_metadata?.onboarded === true
      );

      if (localOnboarded) {
        setOnboarded(true);
      }

      try {
        const { data: existing, error } = await supabase
          .from('user_profiles')
          .select('id, full_name, email, onboarded')
          .eq('id', user.id)
          .maybeSingle();

        if (error) {
          console.warn('Profile init note (query error):', error);
          setOnboarded(localOnboarded ? true : false);
          return;
        }

        const nowIso = new Date().toISOString();

        if (!existing) {
          const defaultName = (typeof window !== 'undefined' ? localStorage.getItem('workflow_name') : null) ||
            user.user_metadata?.full_name ||
            user.email?.split('@')[0] ||
            'Student';

          await supabase.from('user_profiles').upsert({
            id: user.id,
            email: user.email,
            full_name: defaultName,
            last_login_at: nowIso,
            onboarded: localOnboarded,
          }, { onConflict: 'id' });

          setOnboarded(localOnboarded ? true : false);
        } else {
          if (existing.full_name && typeof window !== 'undefined' && !localStorage.getItem('workflow_name')) {
            localStorage.setItem('workflow_name', existing.full_name);
          }

          const isUserOnboarded = existing.onboarded === true || localOnboarded;

          // Always record last_login_at (and sync email/onboarded if missing) on every login
          await supabase.from('user_profiles').update({
            email: existing.email || user.email,
            last_login_at: nowIso,
            ...(isUserOnboarded && existing.onboarded !== true ? { onboarded: true } : {}),
          }).eq('id', user.id);

          if (isUserOnboarded && typeof window !== 'undefined') {
            localStorage.setItem('workflow_onboarded', 'true');
            localStorage.setItem(`workflow_onboarded_${user.id}`, 'true');
          }

          setOnboarded(isUserOnboarded);
        }
      } catch (err) {
        console.warn('Profile init note:', err);
        setOnboarded(localOnboarded ? true : false);
      }
    };

    const restoreSession = async () => {
      try {
        const { data: { session: supaSession } } = await supabase.auth.getSession();
        let active = supaSession;

        if (!active && typeof window !== 'undefined') {
          try {
            const cached = localStorage.getItem('workflow_session');
            if (cached) {
              const parsed = JSON.parse(cached);
              if (parsed?.refresh_token) {
                const { data: refreshed } = await supabase.auth.refreshSession({
                  refresh_token: parsed.refresh_token,
                });
                active = refreshed.session;
              }
              if (!active) {
                localStorage.removeItem('workflow_session');
              }
            }
          } catch (e) {
            console.warn('Local session refresh note:', e);
          }
        }

        if (active) {
          setSession(active);
          useTimerStore.getState().setUser(active.user || null);
          try {
            localStorage.setItem('workflow_session', JSON.stringify(active));
          } catch {}
          await initProfile(active.user);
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
      if (newSession) {
        setSession(newSession);
        useTimerStore.getState().setUser(newSession.user || null);
        try {
          localStorage.setItem('workflow_session', JSON.stringify(newSession));
        } catch {}
        if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
          initProfile(newSession.user);
        }
      } else if (event === 'SIGNED_OUT') {
        setSession(null);
        setOnboarded(null);
        useTimerStore.getState().setUser(null);
        try {
          localStorage.removeItem('workflow_session');
        } catch {}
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
        return <FocusDuel initialRoomCode={urlDuelCode} />;
      case 'planner':
        return <AiPlanner setCurrentPage={setCurrentPage} />;
      case 'journal':
        return <Journal />;
      case 'insights':
        return <AiInsights />;
      case 'tutor':
        return <AiTutor />;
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

  if (loading) {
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
          Loading Study Flow AI...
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
          <motion.div
            key={notification.id}
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className={`fixed top-8 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-3 px-5 py-3.5 rounded-2xl border backdrop-blur-xl shadow-2xl max-w-[92vw] ${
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
        )}
      </AnimatePresence>

      {/* Push Notification Permission Banner */}
      <AnimatePresence>
        {showNotifBanner && notifPermission === 'default' && (
          <motion.div
            initial={{ opacity: 0, y: 80 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 80 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[99] flex items-center gap-3 px-5 py-3.5 rounded-2xl border shadow-xl"
            style={{
              background: 'var(--surface-2)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-1)',
              maxWidth: '90vw',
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
        )}
      </AnimatePresence>

      {currentPage !== 'focus' && (
        <>
          <Sidebar currentPage={currentPage} setCurrentPage={setCurrentPage} />
          <FoundersHub setCurrentPage={setCurrentPage} />
        </>
      )}

      <div className={`flex-1 relative z-10 transition-all duration-300 ${currentPage !== 'focus' ? 'pb-[calc(68px+env(safe-area-inset-bottom))] md:pb-0 md:ml-[68px]' : ''} h-[100dvh] overflow-y-auto custom-scrollbar`}>
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="min-h-full flex flex-col"
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  );
}
