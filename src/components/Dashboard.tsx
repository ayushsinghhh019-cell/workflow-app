'use client';

import { motion } from 'framer-motion';
import {
  Play,
  ArrowRight,
  Calendar,
  BookMarked,
  CalendarCheck,
  Flame,
  CheckCircle2,
  Swords,
  Bell,
  X,
  Coins,
  Mic,
  Sparkles,
  BarChart3,
  Circle,
  Trophy,
} from 'lucide-react';
import { PageId } from '@/components/Sidebar';
import { ProgressRing, getSubjectColor } from '@/components/VisualRing';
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
    xp,
    level,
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

  const { todayMinutes, todaySessionCount, weeklyMinutes, recentList } = useMemo(() => {
    let mins = 0;
    let count = 0;
    let wkMins = 0;
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const cutoffStr = getLocalDateStr(sevenDaysAgo);

    for (const s of sessions) {
      const dStr = getLocalDateStr(new Date(s.created_at));
      if (dStr === todayStr) {
        mins += s.duration_minutes || 0;
        count += 1;
      }
      if (dStr >= cutoffStr) {
        wkMins += s.duration_minutes || 0;
      }
    }
    return {
      todayMinutes: mins,
      todaySessionCount: count,
      weeklyMinutes: wkMins,
      recentList: sessions.slice(0, 3),
    };
  }, [sessions, todayStr]);

  const goalPct = Math.min(100, Math.round((todayMinutes / dailyGoalMins) * 100));
  const nextTask = todayTasks.find((t) => !t.completed) || null;
  const dueMistakesCount = mistakes.filter((m) => new Date(m.next_review_at) <= new Date()).length;
  const masteredMistakesCount = mistakes.filter((m) => m.review_stage >= 3).length;
  const masteryPct = mistakes.length > 0 ? Math.round((masteredMistakesCount / mistakes.length) * 100) : 100;

  const trackedSubjects = subjects.filter((s) => s.subject_name !== 'School Attendance (CBSE)');
  const lowAttendanceSubjects = trackedSubjects.filter(
    (s) => s.classes_conducted > 0 && (s.classes_attended / s.classes_conducted) * 100 < s.target_percentage
  ).length;
  const avgAttendancePct = useMemo(() => {
    const withClasses = trackedSubjects.filter((s) => s.classes_conducted > 0);
    if (withClasses.length === 0) return null;
    const attended = withClasses.reduce((a, s) => a + s.classes_attended, 0);
    const conducted = withClasses.reduce((a, s) => a + s.classes_conducted, 0);
    return conducted > 0 ? Math.round((attended / conducted) * 100) : null;
  }, [trackedSubjects]);

  const startPresetFocus = (mins: number, customTitle?: string) => {
    launchFocusTask({
      title: customTitle || nextTask?.title || topic.trim() || `${selectedSubject} Deep Work`,
      subject: selectedSubject,
      minutes: mins,
    });
    setCurrentPage('timer');
  };

  const handlePrimaryStart = () => startPresetFocus(25, nextTask?.title);

  const hasFirstFocus = sessions.length > 0 || focusGarden.length > 0;
  const hasPlannedOrLogged = todayTasks.length > 0 || mistakes.length > 0;
  const pilotCompletedCount =
    (hasFirstFocus ? 1 : 0) + (isNotifGranted ? 1 : 0) + (hasPlannedOrLogged ? 1 : 0);
  const showPilotChecklist = !pilotDismissed && pilotCompletedCount < 3;

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="page-shell space-y-5">
      {/* ── COMPACT GREETING & GAMIFICATION BAR ── */}
      <motion.header variants={item} className="flex flex-wrap items-end justify-between gap-4 pr-11 md:pr-0">
        <div>
          <p className="section-eyebrow">{fmtDate()}</p>
          <h1 className="page-title mt-1">
            {greeting()}
            {userName ? `, ${userName}` : ''}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border font-mono-stat"
            style={{
              background: currentStreak > 0 ? 'rgba(217,119,6,0.10)' : 'var(--surface-2)',
              borderColor: currentStreak > 0 ? 'rgba(217,119,6,0.28)' : 'var(--border-default)',
              color: currentStreak > 0 ? 'var(--color-warning)' : 'var(--text-2)',
            }}
            title="Daily study streak"
          >
            <Flame size={14} />
            {currentStreak}d
          </div>

          <button
            type="button"
            onClick={() => setCurrentPage('profile')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border font-mono-stat transition-colors hover:border-[var(--accent)]"
            style={{
              background: 'var(--surface-2)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-1)',
            }}
            title="XP & Level progress"
          >
            <Trophy size={13} style={{ color: 'var(--accent)' }} />
            L{level || 1} · {xp || 0} XP
          </button>

          <button
            type="button"
            onClick={() => setShowPlansModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all hover:border-[var(--accent)]"
            style={{
              background: 'var(--surface-2)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-1)',
            }}
            title="Flow Credits & Plan"
          >
            <Coins size={13} style={{ color: 'var(--color-warning)' }} />
            <span className="font-mono-stat">{wallet?.creditsRemaining ?? 60} FC</span>
          </button>
        </div>
      </motion.header>

      {/* ── PRIMARY WORKSPACE BENTO (CONTINUE STUDYING + NOVA + UPCOMING TASKS) ── */}
      <motion.section variants={item} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT 7 COLS: Continue Studying Hero + Focus Shortcut */}
        <div className="lg:col-span-7 card-hero p-6 sm:p-7 flex flex-col justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <ProgressRing
              value={goalPct}
              size={98}
              strokeWidth={8}
              color="var(--accent-light)"
              label={`${goalPct}%`}
              sublabel="Today"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <span
                className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-widest"
                style={{ color: 'var(--accent)' }}
              >
                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'var(--accent)' }} />
                Continue Studying
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-bold leading-snug line-clamp-2" style={{ color: 'var(--text-1)' }}>
                {nextTask
                  ? nextTask.title
                  : topic.trim()
                  ? `${selectedSubject}: ${topic}`
                  : `${selectedSubject} Focus Block`}
              </h2>
              <p className="text-xs font-medium font-mono-stat" style={{ color: 'var(--text-2)' }}>
                {fmtMinutes(todayMinutes)} / {fmtMinutes(dailyGoalMins)} goal · {todaySessionCount} block{todaySessionCount === 1 ? '' : 's'} today
              </p>
            </div>
          </div>

          {/* Focus Timer Shortcut Bar */}
          <div className="pt-5 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={handlePrimaryStart} className="btn-primary h-11 px-5 text-xs sm:text-sm">
                <Play size={15} fill="currentColor" />
                Start Focus
              </button>
              <div className="flex items-center gap-1.5">
                {[25, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => startPresetFocus(m)}
                    className="font-mono-stat h-9 px-3 rounded-xl border text-xs font-bold transition-colors hover:border-[var(--accent)]"
                    style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
                    title={`Launch ${m}-minute focus block`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            {recentList.length > 0 && (
              <div className="flex items-center gap-1.5">
                {recentList.slice(0, 2).map((s) => (
                  <span
                    key={s.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border"
                    style={{ background: 'var(--surface-1)', borderColor: 'var(--border-subtle)', color: 'var(--text-2)' }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: getSubjectColor(s.subject) }} />
                    {s.subject} · <span className="font-mono-stat">{s.duration_minutes}m</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT 5 COLS: Compact Nova AI Entry + Upcoming Tasks */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Compact Nova AI Entry Card */}
          <div
            className="card p-5 flex items-center justify-between gap-3.5"
            style={{ backgroundImage: 'radial-gradient(circle at 8% 50%, var(--accent-subtle), transparent 48%)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <div className="w-11 h-11 rounded-2xl p-0.5" style={{ background: 'var(--accent-grad)' }}>
                  <img src="/logo.png" alt="Nova AI" className="w-full h-full rounded-[14px] object-cover" />
                </div>
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2"
                  style={{ background: 'var(--color-success)', borderColor: 'var(--surface-2)' }}
                />
              </div>
              <div className="min-w-0">
                <div className="font-display text-base font-bold truncate" style={{ color: 'var(--text-1)' }}>
                  Nova AI
                </div>
                <div className="text-[11px] font-mono-stat truncate" style={{ color: 'var(--text-2)' }}>
                  Doubts &amp; bilingual voice · {wallet?.yaarCallsToday ?? 0}/{wallet?.yaarDailyLimit ?? 3} calls
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setCurrentPage('tutor')}
                className="btn-secondary h-9 px-3 text-xs font-bold"
              >
                <Sparkles size={13} style={{ color: 'var(--accent)' }} />
                Chat
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage('yaar')}
                className="btn-primary h-9 px-3 text-xs font-bold"
                title="Talk live with Nova"
              >
                <Mic size={13} />
                Voice
              </button>
            </div>
          </div>

          {/* Upcoming Tasks Card */}
          <div className="card p-5 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar size={15} style={{ color: 'var(--accent)' }} />
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-1)' }}>
                  Up Next
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCurrentPage('planner')}
                className="text-xs font-semibold inline-flex items-center gap-1"
                style={{ color: 'var(--accent)' }}
              >
                Planner <ArrowRight size={12} />
              </button>
            </div>

            {todayTasks.length === 0 ? (
              <button
                type="button"
                onClick={() => setCurrentPage('planner')}
                className="flex-1 rounded-xl border border-dashed p-3.5 text-left flex items-center justify-between transition-colors hover:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
              >
                <span className="text-xs font-medium">Plan today&apos;s top study blocks</span>
                <ArrowRight size={14} style={{ color: 'var(--accent)' }} />
              </button>
            ) : (
              <div className="space-y-2">
                {todayTasks.slice(0, 3).map((t) => (
                  <div
                    key={t.id}
                    className="px-3 py-2 rounded-xl border flex items-center justify-between gap-2"
                    style={{
                      background: 'var(--surface-1)',
                      borderColor: 'var(--border-subtle)',
                      opacity: t.completed ? 0.55 : 1,
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {t.completed ? (
                        <CheckCircle2 size={14} style={{ color: 'var(--color-success)' }} className="shrink-0" />
                      ) : (
                        <Circle size={14} style={{ color: 'var(--text-3)' }} className="shrink-0" />
                      )}
                      <span
                        className={`text-xs font-semibold truncate ${t.completed ? 'line-through' : ''}`}
                        style={{ color: 'var(--text-1)' }}
                      >
                        {t.title}
                      </span>
                    </div>
                    {!t.completed && (
                      <button
                        type="button"
                        onClick={() => startPresetFocus(25, t.title)}
                        className="text-[11px] font-bold px-2 py-0.5 rounded-lg shrink-0"
                        style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                      >
                        Focus
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.section>

      {/* ── VISUAL TOOL TILES (3 COMPACT SCANNABLE CARDS) ── */}
      <motion.section variants={item} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Mistake Vault Visual Card */}
        <button
          onClick={() => setCurrentPage('mistake_book')}
          className="card-hover group p-4 sm:p-5 flex items-center justify-between gap-3 text-left"
        >
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--color-warning)' }}>
              <BookMarked size={14} /> Mistake Vault
            </div>
            <div className="text-base font-bold truncate" style={{ color: 'var(--text-1)' }}>
              {dueMistakesCount > 0 ? `${dueMistakesCount} due now` : `${mistakes.length} logged`}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>
              {mistakes.length > 0 ? `${masteredMistakesCount} mastered` : 'Tap to capture gaps'}
            </div>
          </div>
          <ProgressRing
            value={masteryPct}
            size={52}
            strokeWidth={5}
            color="var(--color-warning)"
            label={`${masteryPct}%`}
          />
        </button>

        {/* Bunk Meter Visual Card */}
        <button
          onClick={() => setCurrentPage('attendance')}
          className="card-hover group p-4 sm:p-5 flex items-center justify-between gap-3 text-left"
        >
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--color-success)' }}>
              <CalendarCheck size={14} /> Bunk Meter
            </div>
            <div className="text-base font-bold truncate" style={{ color: 'var(--text-1)' }}>
              {lowAttendanceSubjects > 0
                ? `${lowAttendanceSubjects} below target`
                : trackedSubjects.length > 0
                ? `${trackedSubjects.length} on track`
                : 'Simulate skips'}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>
              75% safety threshold
            </div>
          </div>
          <ProgressRing
            value={avgAttendancePct ?? 75}
            size={52}
            strokeWidth={5}
            color={lowAttendanceSubjects > 0 ? 'var(--color-danger)' : 'var(--color-success)'}
            label={avgAttendancePct !== null ? `${avgAttendancePct}%` : '—'}
          />
        </button>

        {/* Weekly Insights & Study Rooms Card */}
        <div className="card p-4 sm:p-5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setCurrentPage('insights')}
            className="text-left min-w-0 flex-1 space-y-1 group"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--accent)' }}>
              <BarChart3 size={14} /> 7-Day Focus
            </div>
            <div className="font-mono-stat text-base font-bold" style={{ color: 'var(--text-1)' }}>
              {fmtMinutes(weeklyMinutes)}
            </div>
            <div className="text-[11px] group-hover:underline" style={{ color: 'var(--text-3)' }}>
              View charts →
            </div>
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage('duel')}
            className="h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors hover:border-[var(--accent)]"
            style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--text-1)' }}
            title="Start 1v1 Focus Duel or Study Room"
          >
            <Swords size={13} style={{ color: 'var(--accent)' }} />
            Duel
          </button>
        </div>
      </motion.section>

      {/* ── SLIM OPTIONAL SETUP STRIP (ONLY UNTIL 3 STEPS DONE) ── */}
      {showPilotChecklist && (
        <motion.section
          variants={item}
          className="card px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span
              className="font-mono-stat text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
              style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
            >
              Setup {pilotCompletedCount}/3
            </span>
            {!hasFirstFocus && (
              <button type="button" onClick={handlePrimaryStart} className="font-semibold hover:underline" style={{ color: 'var(--text-1)' }}>
                1. Complete 1 focus block
              </button>
            )}
            {!isNotifGranted && (
              <button
                type="button"
                onClick={async () => {
                  if (!isNotifDenied) await askNotifPermission();
                  else setCurrentPage('profile');
                }}
                className="font-semibold inline-flex items-center gap-1 hover:underline"
                style={{ color: 'var(--text-1)' }}
              >
                <Bell size={12} style={{ color: 'var(--accent)' }} /> Enable reminders
              </button>
            )}
            {!hasPlannedOrLogged && (
              <button type="button" onClick={() => setCurrentPage('planner')} className="font-semibold hover:underline" style={{ color: 'var(--text-1)' }}>
                Add a task
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setPilotDismissed(true);
              try { localStorage.setItem('workflow_pilot_dismissed', '1'); } catch {}
            }}
            className="p-1 rounded-lg"
            style={{ color: 'var(--text-3)' }}
            aria-label="Dismiss setup strip"
          >
            <X size={14} />
          </button>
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
