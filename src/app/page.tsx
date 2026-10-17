'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';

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
import FoundersHub from '@/components/FoundersHub';
import Auth from '@/components/Auth';
import Onboarding from '@/components/Onboarding';
import { supabase } from '@/lib/supabase';
import { useTimerStore } from '@/store/useTimerStore';

export default function Home() {
  const [currentPage, setCurrentPage] = useState<PageId>('dashboard');
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const [urlDuelCode, setUrlDuelCode] = useState<string | null>(null);
  
  const notification = useTimerStore((state) => state.notification);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const duel = params.get('duel');
      if (duel) {
        setUrlDuelCode(duel);
        setCurrentPage('duel');
      }
    }
  }, []);

  useEffect(() => {
    const initProfile = async (user: any) => {
      if (!user) return;
      try {
        const { data: existing } = await supabase
          .from('user_profiles')
          .select('id')
          .eq('id', user.id)
          .single();

        if (!existing) {
          // Insert initial profile if not present
          await supabase.from('user_profiles').insert({
            id: user.id,
            email: user.email,
            full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Student',
            last_login_at: new Date().toISOString(),
            onboarded: true
          });
        } else {
          await supabase.from('user_profiles').update({
            last_login_at: new Date().toISOString()
          }).eq('id', user.id);
        }
      } catch (err) {
        // Non-blocking catch to ensure app never hangs
        console.warn('Profile init note:', err);
      }
    };

    const restoreSession = async () => {
      try {
        const { data: { session: supaSession } } = await supabase.auth.getSession();
        let active = supaSession;

        if (!active) {
          try {
            const cached = localStorage.getItem('workflow_session');
            if (cached) {
              active = JSON.parse(cached);
            }
          } catch (e) {
            console.warn('Local session parse note:', e);
          }
        }

        if (active) {
          setSession(active);
          useTimerStore.getState().setUser(active.user || null);
          initProfile(active.user);
          setOnboarded(true);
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
    } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      if (newSession) {
        setSession(newSession);
        useTimerStore.getState().setUser(newSession.user || null);
        try {
          localStorage.setItem('workflow_session', JSON.stringify(newSession));
        } catch (e) {}
        initProfile(newSession.user);
        setOnboarded(true);
      } else if (_event === 'SIGNED_OUT') {
        setSession(null);
        useTimerStore.getState().setUser(null);
        try {
          localStorage.removeItem('workflow_session');
        } catch (e) {}
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard setCurrentPage={setCurrentPage} />;
      case 'timer':
        return <StudyTimer />;
      case 'duel':
        return <FocusDuel initialRoomCode={urlDuelCode} />;
      case 'planner':
        return <AiPlanner />;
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
        return <MistakeNotebook />;
      case 'profile':
        return <Profile />;
      default:
        return <Dashboard setCurrentPage={setCurrentPage} />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-950 flex flex-col items-center justify-center gap-4 text-white">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center text-xl font-bold shadow-glow-md animate-pulse">
          W
        </div>
        <div className="text-sm text-white/60 font-medium tracking-wide">Loading Work Flow AI...</div>
      </div>
    );
  }

  if (!session) {
    return <Auth onAuthSuccess={(s) => setSession(s)} />;
  }

  if (onboarded === false) {
    return <Onboarding userId={session.user.id} onComplete={() => setOnboarded(true)} />;
  }

  return (
    <main className="min-h-screen bg-dark-950 flex relative overflow-hidden">
      {/* Global Background Effects */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-purple-900/20 rounded-full blur-[120px] mix-blend-screen"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-900/20 rounded-full blur-[120px] mix-blend-screen"></div>
      </div>

      {/* Global Toast Notification */}
      <AnimatePresence>
        {notification && (
          <motion.div
            key={notification.id}
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className={`fixed top-8 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-3 px-6 py-4 rounded-2xl border backdrop-blur-xl shadow-2xl ${
              notification.type === 'success' ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-100' :
              notification.type === 'warning' ? 'bg-amber-500/20 border-amber-500/50 text-amber-100' :
              'bg-red-500/20 border-red-500/50 text-red-100'
            }`}
          >
            {notification.type === 'success' && <CheckCircle2 size={24} className="text-emerald-400" />}
            {notification.type === 'warning' && <AlertTriangle size={24} className="text-amber-400" />}
            {notification.type === 'error' && <XCircle size={24} className="text-red-400" />}
            <div>
              <div className="font-bold text-base">{notification.message}</div>
              {notification.subtext && (
                <div className="text-sm opacity-80 mt-0.5">{notification.subtext}</div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {currentPage !== 'focus' && (
        <>
          <Sidebar currentPage={currentPage} setCurrentPage={setCurrentPage} />
          <FoundersHub setCurrentPage={setCurrentPage} />
        </>
      )}

      <div className={`flex-1 relative z-10 transition-all duration-300 ${currentPage !== 'focus' ? 'pb-[72px] md:pb-0 md:ml-[72px]' : ''} h-[100dvh] overflow-y-auto custom-scrollbar`}>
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
