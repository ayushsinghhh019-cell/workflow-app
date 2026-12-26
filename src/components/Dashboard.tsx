'use client';

import { motion } from 'framer-motion';
import {
  Play,
  ArrowRight,
  Calendar,
  BookMarked,
  CalendarCheck,
  Flame,
  Clock,
  CheckCircle2,
  Swords,
  Shield,
  Bell,
  X,
  Coins,
  Mic,
  Sparkles,
} from 'lucide-react';
import { PageId } from '@/components/Sidebar';
import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useTimerStore, getLocalDateStr } from '@/store/useTimerStore';
import { useStreakStore } from '@/store/useStreakStore';
import { useMistakeStore } from '@/store/useMistakeStore';
import { useAttendanceStore } from '@/store/useAttendanceStore';
import { useCreditsStore } from '@/store/useCreditsStore';
import { useNotifications } from '@/hooks/useNotifications';

const greeting = () => {
  const h = new Date().getHours();
  if (h < 5) return 'Still at it';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
};

const fmtDate = () =>
  new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

const fmtMinutes = (mins: number) => {
  if (mins <= 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } },
};

export default function Dashboard({ setCurrentPage }: { setCurrentPage: (p: PageId) => void }) {
  const [userName, setUserName] = useState('');
  const [todayTasks, setTodayTasks] = useState<{ id: string; title: string; completed: boolean }[]>([]);
  const [pilotDismissed, setPilotDismissed] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('workflow_pilot_dismissed') === '1';
    }
    return false;
  });

  const {
    isGranted: isNotifGranted,
    isDenied: isNotifDenied,
    webPushState,
    requestPermission: askNotifPermission,
  } = useNotifications();

  const {
    user,
    sessions,
    sessionsLoaded,
    fetchSessions,
    selectedSubject,
    topic,
    focusGarden,
    launchFocusTask,
    currentStreak: backendStreak,
  } = useTimerStore();
  const { currentStreak: localStreak } = useStreakStore();
  const { mistakes, fetchMistakes } = useMistakeStore();
  const { subjects, fetchSubjects } = useAttendanceStore();
  const { wallet, tiers, costs, refreshWallet } = useCreditsStore();
  const [showPlansModal, setShowPlansModal] = useState(false);

  useEffect(() => {
    if (user && !wallet) {
      void refreshWallet();
    }
  }, [user, wallet, refreshWallet]);

  const currentStreak = Math.max(backendStreak || 0, localStreak || 0);
  const todayStr = getLocalDateStr();

  const dailyGoalHours =
    typeof window !== 'undefined'
      ? Number(localStorage.getItem('workflow_daily_target') || '3') || 3
      : 3;
  const dailyGoalMins = dailyGoalHours * 60;

  useEffect(() => {
    (async () => {
      try {
        const uid = user?.id;
        const savedName = typeof window !== 'undefined' ? localStorage.getItem('workflow_name') : null;
        if (savedName) {
          setUserName(savedName.trim().split(' ')[0]);
        } else if (user) {
          const { data: prof } = await supabase
            .from('user_profiles')
            .select('full_name')
            .eq('id', user.id)
            .maybeSingle();
          const raw =
            prof?.full_name || user.user_metadata?.full_name || user.email?.split('@')[0] || '';
          setUserName(raw.trim().split(' ')[0]);
        }

        if (uid) {
          if (!sessionsLoaded) fetchSessions();
          if (mistakes.length === 0) fetchMistakes(uid);
          if (subjects.length === 0) fetchSubjects(uid);

          // Load today's planned tasks cleanly
          const scopedRaw =
            localStorage.getItem(`workflow_planner_tasks_${uid}`) ??
            localStorage.getItem('workflow_planner_tasks');
          if (scopedRaw) {
            const parsed = JSON.parse(scopedRaw);
            if (Array.isArray(parsed)) {
              setTodayTasks(
                parsed
                  .filter((t: any) => t.due_date === todayStr)
                  .map((t: any) => ({ id: t.id, title: t.title, completed: Boolean(t.completed) }))
              );
            }
          }
        }
      } catch {
        // non-blocking
      }
    })();
  }, [user, todayStr, sessionsLoaded, fetchSessions, mistakes.length, fetchMistakes, subjects.length, fetchSubjects]);

  const { todayMinutes, todaySessionCount, recentList } = useMemo(() => {
    let mins = 0;
    let count = 0;
    for (const s of sessions) {
      if (getLocalDateStr(new Date(s.created_at)) === todayStr) {
        mins += s.duration_minutes || 0;
        count += 1;
      }
    }
    return {
      todayMinutes: mins,
      todaySessionCount: count,
      recentList: sessions.slice(0, 4),
    };
  }, [sessions, todayStr]);

  const goalPct = Math.min(100, Math.round((todayMinutes / dailyGoalMins) * 100));
  const nextTask = todayTasks.find((t) => !t.completed) || null;
  const dueMistakesCount = mistakes.filter((m) => new Date(m.next_review_at) <= new Date()).length;
  const lowAttendanceSubjects = subjects.filter(
    (s) => s.classes_conducted > 0 && (s.classes_attended / s.classes_conducted) * 100 < s.target_percentage
  ).length;

  const handlePrimaryStart = () => {
    if (nextTask) {
      launchFocusTask({ title: nextTask.title, subject: selectedSubject, minutes: 25 });
    }
    setCurrentPage('timer');
  };

  const hasFirstFocus = sessions.length > 0 || focusGarden.length > 0;
  const hasPlannedOrLogged = todayTasks.length > 0 || mistakes.length > 0;
  const hasFocusShieldSync = sessions.some((s) => s.session_type?.startsWith('Focus Shield'));
  const pilotCompletedCount =
    (hasFirstFocus ? 1 : 0) + (isNotifGranted ? 1 : 0) + (hasPlannedOrLogged ? 1 : 0);
  const showPilotChecklist = !pilotDismissed && pilotCompletedCount < 3;

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="page-shell space-y-6">
      {/* ── SIMPLE WELCOME ── */}
      <motion.header variants={item} className="flex flex-wrap items-end justify-between gap-4 pr-11 md:pr-0">
        <div>
          <div className="flex items-center gap-2">
            <img
              src="/logo.png"
              alt="Study Flow AI"
              className="w-6 h-6 rounded-lg object-cover shrink-0 shadow-sm"
            />
            <p className="section-eyebrow">Study Flow AI</p>
          </div>
          <h1 className="page-title mt-1">
            {greeting()}
            {userName ? `, ${userName}` : ''}
          </h1>
          <p className="page-subtitle">{fmtDate()}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPlansModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all hover:border-[var(--accent)] hover:-translate-y-0.5"
            style={{
              background: 'var(--surface-2)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-1)',
              boxShadow: 'var(--card-sheen), var(--shadow-sm)',
            }}
            title="View Flow Credits & StudyFlow Premium plans"
          >
            <Coins size={14} style={{ color: 'var(--color-warning)' }} />
            <span className="font-mono-stat">{wallet?.creditsRemaining ?? 60} FC</span>
            <span className="opacity-60 font-semibold">· {wallet?.tierName ?? 'Free'}</span>
          </button>
          {currentStreak > 0 && (
            <div
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border font-mono-stat"
              style={{
                background: 'var(--surface-2)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-1)',
                boxShadow: 'var(--card-sheen), var(--shadow-sm)',
              }}
            >
              <Flame size={14} style={{ color: 'var(--color-warning)' }} />
              {currentStreak}d streak
            </div>
          )}
          <div
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border font-mono-stat"
            style={{
              background: 'var(--surface-2)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-2)',
              boxShadow: 'var(--card-sheen), var(--shadow-sm)',
            }}
          >
            <Clock size={13} style={{ color: 'var(--accent)' }} />
            {focusGarden.length} session{focusGarden.length === 1 ? '' : 's'}
          </div>
        </div>
      </motion.header>

      {/* ── ONE CLEAR PRIMARY ACTION + TODAY'S PROGRESS ── */}
      <motion.section
        variants={item}
        className="card-hero p-6 sm:p-8"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-xl">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-widest border"
              style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--accent)' }}
            >
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'var(--accent)' }} />
              Today’s Next Step
            </span>
            <h2 className="font-display text-2xl sm:text-[1.7rem] font-bold tracking-tight" style={{ color: 'var(--text-1)' }}>
              {nextTask
                ? `Focus on: ${nextTask.title}`
                : topic.trim()
                ? `Resume ${selectedSubject}: ${topic}`
                : `Start a 25-minute ${selectedSubject} block`}
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-2)' }}>
              {todaySessionCount > 0
                ? `You’ve completed ${todaySessionCount} focus block${todaySessionCount > 1 ? 's' : ''} (${fmtMinutes(todayMinutes)}) today.`
                : 'One calm, distraction-free block is enough to build momentum for today.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2.5 shrink-0">
            <button onClick={handlePrimaryStart} className="btn-primary h-12 px-6 text-sm">
              <Play size={16} fill="currentColor" />
              {nextTask ? 'Focus on This Task' : 'Begin Focus Session'}
            </button>
            <button
              onClick={() => setCurrentPage('planner')}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors hover:underline underline-offset-4"
              style={{ color: 'var(--text-2)' }}
            >
              {todayTasks.length > 0 ? 'Switch task in Planner →' : 'Plan today’s tasks →'}
            </button>
          </div>
        </div>

        {/* Today's Progress Bar */}
        <div className="mt-6 pt-5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between text-xs font-semibold mb-2.5">
            <span style={{ color: 'var(--text-2)' }}>
              Today’s Progress ·{' '}
              <strong className="font-mono-stat" style={{ color: 'var(--text-1)' }}>{fmtMinutes(todayMinutes)}</strong> of{' '}
              <span className="font-mono-stat">{fmtMinutes(dailyGoalMins)}</span> goal
            </span>
            <span
              className="font-mono-stat text-xs font-bold px-2 py-0.5 rounded-full"
              style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
            >
              {goalPct}%
            </span>
          </div>
          <div className="h-2.5 rounded-full overflow-hidden p-[2px]" style={{ background: 'var(--surface-3)' }}>
            <motion.div
              className="h-full rounded-full"
              style={{ background: 'var(--accent-grad)' }}
              initial={{ width: 0 }}
              animate={{ width: `${goalPct}%` }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </div>
      </motion.section>

      {/* ── NOVA AI UNIFIED LAUNCHER (CHAT + ON-DEMAND LIVE VOICE) ── */}
      <motion.section
        variants={item}
        className="card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          backgroundImage: 'radial-gradient(circle at 4% 50%, var(--accent-subtle), transparent 42%)',
        }}
      >
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="relative shrink-0">
            <div
              className="w-12 h-12 rounded-2xl p-0.5 shadow-sm flex items-center justify-center"
              style={{ background: 'var(--accent-grad)' }}
            >
              <img src="/logo.png" alt="Nova AI" className="w-full h-full rounded-[14px] object-cover" />
            </div>
            <span
              className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2"
              style={{ background: 'var(--color-success)', borderColor: 'var(--surface-2)' }}
              title="Nova Live Ready"
            />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-base sm:text-lg font-bold" style={{ color: 'var(--text-1)' }}>
                Nova · Your AI Study Partner
              </h2>
              <span
                className="font-mono-stat text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border"
                style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--accent)' }}
              >
                {wallet?.yaarCallsToday ?? 0}/{wallet?.yaarDailyLimit ?? 3} voice calls · {wallet?.yaarMaxMinutes ?? 5}m
              </span>
            </div>
            <p className="text-xs mt-1" style={{ color: 'var(--text-2)' }}>
              Chat step-by-step from your Mistake Vault or tap Talk Live for a bilingual English &amp; Hinglish voice call.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setCurrentPage('tutor')}
            className="btn-secondary h-10 px-4 text-xs font-bold inline-flex items-center gap-1.5"
          >
            Chat with Nova
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage('yaar')}
            className="btn-primary h-10 px-4 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Mic size={14} />
            Talk Live
          </button>
        </div>
      </motion.section>

      {/* ── PILOT QUICK-START CHECKLIST ── */}
      {showPilotChecklist && (
        <motion.section
          variants={item}
          className="card p-5 border"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
        >
          <div className="flex items-start justify-between gap-3 mb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                  style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                >
                  Quick Start · {pilotCompletedCount}/3
                </span>
                <span className="text-xs font-medium" style={{ color: 'var(--text-3)' }}>
                  Day-1 Pilot Setup
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-bold mt-1" style={{ color: 'var(--text-1)' }}>
                Build your first focus loop in under 3 minutes
              </h2>
            </div>
            <button
              onClick={() => {
                setPilotDismissed(true);
                try {
                  localStorage.setItem('workflow_pilot_dismissed', '1');
                } catch {}
              }}
              className="p-1.5 rounded-lg transition-colors"
              style={{ color: 'var(--text-3)' }}
              aria-label="Dismiss quick start"
            >
              <X size={15} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <button
              onClick={handlePrimaryStart}
              className="p-3.5 rounded-xl border text-left flex items-center gap-3 transition-colors"
              style={{
                background: hasFirstFocus ? 'rgba(5,150,105,0.06)' : 'var(--surface-1)',
                borderColor: hasFirstFocus ? 'rgba(5,150,105,0.28)' : 'var(--border-subtle)',
              }}
            >
              <CheckCircle2
                size={18}
                className="shrink-0"
                style={{ color: hasFirstFocus ? 'var(--color-success)' : 'var(--text-3)' }}
              />
              <div className="min-w-0">
                <div className="text-xs font-bold" style={{ color: 'var(--text-1)' }}>
                  1. Complete 1 Focus Block
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>
                  {hasFirstFocus ? 'Session logged' : `Start ${selectedSubject} timer →`}
                </div>
              </div>
            </button>

            <button
              onClick={async () => {
                if (!isNotifGranted && !isNotifDenied) {
                  await askNotifPermission();
                } else {
                  setCurrentPage('profile');
                }
              }}
              className="p-3.5 rounded-xl border text-left flex items-center gap-3 transition-colors"
              style={{
                background: isNotifGranted ? 'rgba(5,150,105,0.06)' : 'var(--surface-1)',
                borderColor: isNotifGranted ? 'rgba(5,150,105,0.28)' : 'var(--border-subtle)',
              }}
            >
              <Bell
                size={18}
                className="shrink-0"
                style={{ color: isNotifGranted ? 'var(--color-success)' : 'var(--accent)' }}
              />
              <div className="min-w-0">
                <div className="text-xs font-bold" style={{ color: 'var(--text-1)' }}>
                  2. Study Reminders
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>
                  {isNotifGranted
                    ? webPushState === 'active'
                      ? 'Background push active'
                      : 'Browser alerts active'
                    : isNotifDenied
                    ? 'Blocked — open Profile →'
                    : 'Enable background push →'}
                </div>
              </div>
            </button>

            <button
              onClick={() => setCurrentPage('planner')}
              className="p-3.5 rounded-xl border text-left flex items-center gap-3 transition-colors"
              style={{
                background: hasPlannedOrLogged ? 'rgba(5,150,105,0.06)' : 'var(--surface-1)',
                borderColor: hasPlannedOrLogged ? 'rgba(5,150,105,0.28)' : 'var(--border-subtle)',
              }}
            >
              <Calendar
                size={18}
                className="shrink-0"
                style={{ color: hasPlannedOrLogged ? 'var(--color-success)' : 'var(--accent)' }}
              />
              <div className="min-w-0">
                <div className="text-xs font-bold" style={{ color: 'var(--text-1)' }}>
                  3. Plan Task or Log Mistake
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>
                  {hasPlannedOrLogged ? 'Workspace populated' : 'Open AI Planner →'}
                </div>
              </div>
            </button>
          </div>

          <div
            className="mt-3 pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-[11px]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-3)' }}
          >
            <span className="inline-flex items-center gap-1.5">
              <Shield size={12} style={{ color: 'var(--accent)' }} />
              {hasFocusShieldSync
                ? 'Android Focus Shield companion synced cleanly.'
                : 'Using Android? Sessions from Focus Shield sync here automatically with your account.'}
            </span>
          </div>
        </motion.section>
      )}

      {/* ── CONTINUE YOUR JOURNEY ── */}
      <motion.section variants={item} className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold tracking-tight" style={{ color: 'var(--text-1)' }}>
            Continue Your Journey
          </h2>
          <button
            onClick={() => setCurrentPage('duel')}
            className="text-xs font-semibold inline-flex items-center gap-1"
            style={{ color: 'var(--accent)' }}
          >
            <Swords size={13} /> Challenge a Friend
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Planner Card */}
          <button
            onClick={() => setCurrentPage('planner')}
            className="card-hover group p-5 text-left flex flex-col justify-between gap-4 border-t-2"
            style={{ borderTopColor: 'var(--accent)' }}
          >
            <div className="flex items-center justify-between">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
              >
                <Calendar size={19} />
              </div>
              <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" style={{ color: 'var(--text-3)' }} />
            </div>
            <div>
              <div className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                Daily Planner
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--text-2)' }}>
                {todayTasks.length === 0
                  ? 'Set your tasks and launch them into the timer'
                  : `${todayTasks.filter((t) => !t.completed).length} remaining of ${todayTasks.length} today`}
              </p>
            </div>
          </button>

          {/* Mistake Vault Card */}
          <button
            onClick={() => setCurrentPage('mistake_book')}
            className="card-hover group p-5 text-left flex flex-col justify-between gap-4 border-t-2"
            style={{ borderTopColor: 'var(--color-warning)' }}
          >
            <div className="flex items-center justify-between">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{ background: 'rgba(217,119,6,0.12)', color: 'var(--color-warning)' }}
              >
                <BookMarked size={19} />
              </div>
              <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" style={{ color: 'var(--text-3)' }} />
            </div>
            <div>
              <div className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                Mistake Vault
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--text-2)' }}>
                {dueMistakesCount > 0
                  ? `${dueMistakesCount} mistake${dueMistakesCount > 1 ? 's' : ''} due for revision`
                  : `${mistakes.length} logged · revision queue clear`}
              </p>
            </div>
          </button>

          {/* Attendance Card */}
          <button
            onClick={() => setCurrentPage('attendance')}
            className="card-hover group p-5 text-left flex flex-col justify-between gap-4 border-t-2"
            style={{ borderTopColor: 'var(--color-success)' }}
          >
            <div className="flex items-center justify-between">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{ background: 'rgba(5,150,105,0.12)', color: 'var(--color-success)' }}
              >
                <CalendarCheck size={19} />
              </div>
              <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" style={{ color: 'var(--text-3)' }} />
            </div>
            <div>
              <div className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                Attendance Intelligence
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--text-2)' }}>
                {lowAttendanceSubjects > 0
                  ? `${lowAttendanceSubjects} subject${lowAttendanceSubjects > 1 ? 's' : ''} below target`
                  : subjects.length > 0
                  ? `${subjects.length} subjects tracked · simulate what-if`
                  : 'Track classes & simulate what-if margins'}
              </p>
            </div>
          </button>
        </div>
      </motion.section>

      {/* ── RECENT STUDY LOG (CALM & COMPACT) ── */}
      {recentList.length > 0 && (
        <motion.section variants={item} className="card p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
              Recent Focus Blocks
            </h3>
            <button
              onClick={() => setCurrentPage('insights')}
              className="text-xs font-semibold inline-flex items-center gap-1"
              style={{ color: 'var(--accent)' }}
            >
              View Analytics <ArrowRight size={12} />
            </button>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {recentList.map((s) => {
              const isFocusShield = Boolean(s.session_type?.startsWith('Focus Shield'));
              return (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {isFocusShield ? (
                    <Shield size={15} style={{ color: 'var(--accent)' }} className="shrink-0" />
                  ) : (
                    <CheckCircle2 size={15} style={{ color: 'var(--color-success)' }} className="shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
                      <span className="truncate">
                        {s.subject}
                        {s.session_type && s.session_type.includes('·')
                          ? ` — ${s.session_type.split('·').slice(1).join('·').trim()}`
                          : ''}
                      </span>
                      {isFocusShield && (
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                          style={{ background: 'var(--accent-soft, rgba(49,46,129,0.1))', color: 'var(--accent)' }}
                        >
                          Focus Shield
                        </span>
                      )}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--text-3)' }}>
                      {new Date(s.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })} ·{' '}
                      {new Date(s.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold tabular-nums px-2.5 py-1 rounded-full shrink-0" style={{ background: 'var(--surface-3)', color: 'var(--accent)' }}>
                  {s.duration_minutes}m
                </span>
              </div>
              );
            })}
          </div>
        </motion.section>
      )}

      {/* ── FLOW CREDITS & STUDYFLOW PREMIUM MODAL (CLOSED BETA PREVIEW) ── */}
      {showPlansModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(10, 12, 20, 0.6)' }}>
          <div
            className="w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-3xl border p-6 space-y-5"
            style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-xl)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                  Flow Credits Wallet · {wallet?.creditsRemaining ?? 60} / {wallet?.creditsAllowance ?? 60} FC Remaining
                </p>
                <h2 className="text-xl font-bold mt-1" style={{ color: 'var(--text-1)' }}>
                  StudyFlow Premium Plans
                </h2>
                <p className="text-xs mt-1" style={{ color: 'var(--text-2)' }}>
                  Core timer, Planner, Journal, and Focus Shield stay ad-free. Flow Credits power heavy AI tutoring and live voice sessions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPlansModal(false)}
                className="p-2 rounded-xl"
                style={{ background: 'var(--surface-3)', color: 'var(--text-2)' }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {(tiers.length > 0
                ? tiers
                : [
                    {
                      id: 'free',
                      name: 'Free',
                      price_inr: 0,
                      monthly_credits: 60,
                      yaar_daily_sessions: 3,
                      yaar_max_minutes: 5,
                      features: ['60 Flow Credits / month', '3 Nova Live voice calls/day (5m max)', 'Focus Timer & Basic Planner'],
                    },
                    {
                      id: 'plus',
                      name: 'Flow Plus',
                      price_inr: 99,
                      monthly_credits: 400,
                      yaar_daily_sessions: 8,
                      yaar_max_minutes: 10,
                      features: ['400 Flow Credits / month', '8 Nova Live calls/day (10m max)', 'Detailed Explanations & AI Planner'],
                    },
                    {
                      id: 'pro',
                      name: 'Flow Pro',
                      price_inr: 199,
                      monthly_credits: 1200,
                      yaar_daily_sessions: 15,
                      yaar_max_minutes: 15,
                      features: ['1,200 Flow Credits / month', '15 Nova Live calls/day (15m max)', 'Extended Analytics & Priority AI'],
                    },
                  ]
              ).map((t) => {
                const isCurrent = (wallet?.tierId || 'free') === t.id;
                return (
                  <div
                    key={t.id}
                    className="p-4 rounded-2xl border flex flex-col justify-between gap-3"
                    style={{
                      background: isCurrent ? 'var(--accent-subtle)' : 'var(--surface-2)',
                      borderColor: isCurrent ? 'var(--accent)' : 'var(--border-default)',
                    }}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>
                          {t.name}
                        </span>
                        {isCurrent && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'var(--accent)', color: '#fff' }}>
                            Active
                          </span>
                        )}
                      </div>
                      <div className="text-2xl font-black" style={{ color: 'var(--text-1)' }}>
                        ₹{t.price_inr}
                        <span className="text-xs font-normal opacity-60">/mo</span>
                      </div>
                      <ul className="space-y-1.5 text-xs pt-1" style={{ color: 'var(--text-2)' }}>
                        {t.features.map((f, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <CheckCircle2 size={13} className="shrink-0 mt-0.5" style={{ color: 'var(--color-success)' }} />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      disabled
                      className="w-full py-2 rounded-xl text-xs font-semibold border opacity-75"
                      style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
                    >
                      {isCurrent ? 'Current Plan' : 'Billing Launches in Phase 2'}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="p-3.5 rounded-2xl border text-xs space-y-1.5" style={{ background: 'var(--surface-2)', borderColor: 'var(--border-subtle)', color: 'var(--text-2)' }}>
              <div className="font-bold" style={{ color: 'var(--text-1)' }}>
                Transparent Flow Credit Costs (Subject to Fair-Use Limits)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <span>Nova Chat: <strong>{costs.chat_tutor?.credits ?? 2} FC</strong></span>
                <span>AI Day Plan: <strong>{costs.generate_plan?.credits ?? 4} FC</strong></span>
                <span>OCR Mistake Scan: <strong>{costs.scan_mistake?.credits ?? 6} FC</strong></span>
                <span>Nova Live: <strong>{costs.yaar_start?.credits ?? 5} FC + {costs.yaar_minute?.credits ?? 2} FC/m</strong></span>
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
