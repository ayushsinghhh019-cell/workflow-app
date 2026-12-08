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
} from 'lucide-react';
import { PageId } from '@/components/Sidebar';
import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useTimerStore, getLocalDateStr } from '@/store/useTimerStore';
import { useStreakStore } from '@/store/useStreakStore';
import { useMistakeStore } from '@/store/useMistakeStore';
import { useAttendanceStore } from '@/store/useAttendanceStore';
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

        <div className="flex items-center gap-2.5">
          {currentStreak > 0 && (
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border"
              style={{
                background: 'var(--surface-2)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-1)',
              }}
            >
              <Flame size={14} style={{ color: 'var(--color-warning)' }} />
              {currentStreak}-day streak
            </div>
          )}
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border"
            style={{
              background: 'var(--surface-2)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-2)',
            }}
          >
            <Clock size={13} style={{ color: 'var(--accent)' }} />
            {focusGarden.length} session{focusGarden.length === 1 ? '' : 's'} grown
          </div>
        </div>
      </motion.header>

      {/* ── ONE CLEAR PRIMARY ACTION + TODAY'S PROGRESS ── */}
      <motion.section
        variants={item}
        className="card p-6 sm:p-8 border"
        style={{
          background: 'var(--surface-2)',
          borderColor: 'var(--border-default)',
          boxShadow: 'var(--shadow-md)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider"
              style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
            >
              Today’s Next Step
            </span>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: 'var(--text-1)' }}>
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
              className="text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
              style={{ color: 'var(--text-2)' }}
            >
              {todayTasks.length > 0 ? 'Switch task in Planner →' : 'Plan today’s tasks →'}
            </button>
          </div>
        </div>

        {/* Today's Progress Bar */}
        <div className="mt-6 pt-5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between text-xs font-semibold mb-2">
            <span style={{ color: 'var(--text-2)' }}>
              Today’s Progress ·{' '}
              <strong style={{ color: 'var(--text-1)' }}>{fmtMinutes(todayMinutes)}</strong> of{' '}
              {fmtMinutes(dailyGoalMins)} goal
            </span>
            <span className="tabular-nums font-bold" style={{ color: 'var(--accent)' }}>
              {goalPct}%
            </span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-3)' }}>
            <motion.div
              className="h-full rounded-full"
              style={{ background: 'var(--accent)' }}
              initial={{ width: 0 }}
              animate={{ width: `${goalPct}%` }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* Planner Card */}
          <button
            onClick={() => setCurrentPage('planner')}
            className="card-hover p-5 text-left flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
              >
                <Calendar size={18} />
              </div>
              <ArrowRight size={15} style={{ color: 'var(--text-3)' }} />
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
            className="card-hover p-5 text-left flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: 'rgba(217,119,6,0.10)', color: 'var(--color-warning)' }}
              >
                <BookMarked size={18} />
              </div>
              <ArrowRight size={15} style={{ color: 'var(--text-3)' }} />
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
            className="card-hover p-5 text-left flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: 'rgba(5,150,105,0.10)', color: 'var(--color-success)' }}
              >
                <CalendarCheck size={18} />
              </div>
              <ArrowRight size={15} style={{ color: 'var(--text-3)' }} />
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
    </motion.div>
  );
}
