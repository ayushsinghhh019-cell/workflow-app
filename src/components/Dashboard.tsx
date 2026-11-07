'use client';

import { motion } from 'framer-motion';
import {
  Play, Swords, CalendarCheck, BookMarked,
  Flame, Clock, TrendingUp, Zap, ChevronRight, ArrowRight
} from 'lucide-react';
import { PageId } from '@/components/Sidebar';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useTimerStore } from '@/store/useTimerStore';
import { useStreakStore } from '@/store/useStreakStore';

// ── Helpers ────────────────────────────────────────────────────────
const greeting = () => {
  const h = new Date().getHours();
  if (h < 5)  return 'Working late';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
};

const fmtDate = () =>
  new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long',
  });

const xpToTime = (xp: number) => {
  const h = Math.floor(xp / 60);
  const m = xp % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

// ── Stagger variants ───────────────────────────────────────────────
const stagger = {
  hidden: { opacity: 0 },
  show:   { opacity: 1, transition: { staggerChildren: 0.06 } },
};
const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
};

// ── Quick Actions Data ─────────────────────────────────────────────
const ACTIONS: { label: string; sub: string; icon: React.ElementType; page: PageId; accent: string }[] = [
  { label: 'Focus Timer',   sub: 'Start a deep session',   icon: Play,         page: 'timer',        accent: 'var(--accent)' },
  { label: 'Focus Duel',    sub: 'Challenge a friend',      icon: Swords,       page: 'duel',         accent: '#e11d48' },
  { label: 'Bunk Meter',    sub: 'Check attendance',        icon: CalendarCheck,page: 'attendance',   accent: '#059669' },
  { label: 'Error Matrix',  sub: 'Review mistakes',         icon: BookMarked,   page: 'mistake_book', accent: '#0284c7' },
];

export default function Dashboard({ setCurrentPage }: { setCurrentPage: (p: PageId) => void }) {
  const [userName,       setUserName]       = useState('');
  const [recentSessions, setRecentSessions] = useState<any[]>([]);
  const [loading,        setLoading]        = useState(true);

  const { xp, level }       = useTimerStore();
  const { currentStreak }   = useStreakStore();

  // Daily goal from onboarding (default 4h)
  const dailyGoalMins = Number(
    typeof window !== 'undefined'
      ? localStorage.getItem('workflow_daily_target') ?? '4'
      : '4'
  ) * 60;

  const todayMins     = xp; // xp is used as proxy for today's minutes here
  const goalPct       = Math.min(100, Math.round((todayMins / dailyGoalMins) * 100));
  const xpToNextLevel = 100 - (xp % 100);

  // ── Data fetch ──
  useEffect(() => {
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) { setLoading(false); return; }

        // Name
        const savedName = typeof window !== 'undefined'
          ? localStorage.getItem('workflow_name')
          : null;

        if (savedName) {
          setUserName(savedName.trim().split(' ')[0]);
        } else {
          const { data: prof } = await supabase
            .from('user_profiles')
            .select('full_name')
            .eq('id', session.user.id)
            .single();
          const raw = prof?.full_name || session.user.email?.split('@')[0] || '';
          setUserName(raw.trim().split(' ')[0]);
        }

        // Sessions
        const { data: sessions } = await supabase
          .from('study_sessions')
          .select('subject, duration_minutes, session_type, created_at')
          .order('created_at', { ascending: false })
          .limit(5);

        setRecentSessions(
          (sessions ?? []).map((s: any) => ({
            subject:  s.subject,
            duration: `${s.duration_minutes}m`,
            time:     new Date(s.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            type:     s.session_type,
          }))
        );
      } catch {
        /* non-blocking */
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <motion.div
      variants={stagger}
      initial="hidden"
      animate="show"
      className="p-6 md:p-8 max-w-5xl mx-auto w-full space-y-6"
    >
      {/* ── HEADER ── */}
      <motion.div variants={fadeUp} className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ color: 'var(--text-1)' }}>
            {greeting()}{userName ? `, ${userName}` : ''} 👋
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-3)' }}>{fmtDate()}</p>
        </div>
        {/* Start session CTA */}
        <button
          onClick={() => setCurrentPage('timer')}
          className="btn-primary hidden md:inline-flex shrink-0"
        >
          <Play size={16} fill="currentColor" />
          Start Session
        </button>
      </motion.div>

      {/* ── HERO ROW — Today's stats ── */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          {
            label: 'Today\'s Focus',
            value: xp > 0 ? xpToTime(todayMins) : '—',
            sub: xp > 0 ? `${goalPct}% of daily goal` : 'No session yet',
            icon: Clock,
            accent: 'var(--accent)',
          },
          {
            label: 'Day Streak',
            value: currentStreak > 0 ? `${currentStreak}` : '—',
            sub: currentStreak > 0 ? `days in a row 🔥` : 'Start one today',
            icon: Flame,
            accent: '#f59e0b',
          },
          {
            label: 'Total XP',
            value: xp > 0 ? xp.toLocaleString() : '—',
            sub: `Level ${level} · ${xpToNextLevel} XP to next`,
            icon: Zap,
            accent: '#8b5cf6',
          },
          {
            label: 'Sessions',
            value: recentSessions.length > 0 ? `${recentSessions.length}` : '—',
            sub: 'Total recorded',
            icon: TrendingUp,
            accent: '#0ea5e9',
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="card p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                {stat.label}
              </span>
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center"
                style={{ background: `${stat.accent}18` }}
              >
                <stat.icon size={14} style={{ color: stat.accent }} />
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text-1)' }}>
                {stat.value}
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>
                {stat.sub}
              </p>
            </div>
          </div>
        ))}
      </motion.div>

      {/* ── DAILY GOAL PROGRESS BAR ── */}
      {xp > 0 && (
        <motion.div variants={fadeUp} className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold" style={{ color: 'var(--text-1)' }}>
              Daily Goal Progress
            </span>
            <span className="text-sm font-bold" style={{ color: 'var(--accent)' }}>
              {goalPct}%
            </span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-4)' }}>
            <motion.div
              className="h-full rounded-full"
              style={{ background: 'var(--accent-grad)' }}
              initial={{ width: 0 }}
              animate={{ width: `${goalPct}%` }}
              transition={{ duration: 0.8, ease: 'easeOut', delay: 0.3 }}
            />
          </div>
          <div className="flex justify-between mt-2">
            <span className="text-xs" style={{ color: 'var(--text-3)' }}>{xpToTime(todayMins)} studied</span>
            <span className="text-xs" style={{ color: 'var(--text-3)' }}>{xpToTime(dailyGoalMins)} goal</span>
          </div>
        </motion.div>
      )}

      {/* ── QUICK ACTIONS ── */}
      <motion.div variants={fadeUp}>
        <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--text-3)' }}>
          Quick Actions
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {ACTIONS.map((a) => (
            <button
              key={a.page}
              onClick={() => setCurrentPage(a.page)}
              className="card-hover p-4 flex flex-col gap-3 text-left group"
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: `${a.accent}15` }}
              >
                <a.icon size={18} style={{ color: a.accent }} />
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: 'var(--text-1)' }}>{a.label}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>{a.sub}</p>
              </div>
              <ChevronRight
                size={14}
                className="self-end opacity-0 group-hover:opacity-100 transition-opacity -mt-1"
                style={{ color: 'var(--text-3)' }}
              />
            </button>
          ))}
        </div>
      </motion.div>

      {/* ── BOTTOM ROW — Recent Sessions ── */}
      <motion.div variants={fadeUp} className="grid grid-cols-1 md:grid-cols-2 gap-4">

        {/* Recent Sessions */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-1)' }}>Recent Sessions</h3>
            <button
              onClick={() => setCurrentPage('insights')}
              className="flex items-center gap-1 text-xs font-medium"
              style={{ color: 'var(--accent)' }}
            >
              View all <ArrowRight size={12} />
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1,2,3].map(i => (
                <div key={i} className="h-12 rounded-xl animate-pulse" style={{ background: 'var(--surface-4)' }} />
              ))}
            </div>
          ) : recentSessions.length > 0 ? (
            <div className="space-y-2">
              {recentSessions.map((s, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between py-2.5 px-3 rounded-xl"
                  style={{ background: 'var(--surface-3)' }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-1.5 h-8 rounded-full"
                      style={{ background: 'var(--accent-grad)' }}
                    />
                    <div>
                      <p className="text-sm font-medium" style={{ color: 'var(--text-1)' }}>{s.subject}</p>
                      <p className="text-xs" style={{ color: 'var(--text-3)' }}>{s.type} · {s.time}</p>
                    </div>
                  </div>
                  <span
                    className="text-sm font-bold"
                    style={{ color: 'var(--accent-light)' }}
                  >
                    {s.duration}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            /* Empty state */
            <div className="flex flex-col items-center justify-center py-8 gap-3">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: 'var(--surface-4)' }}>
                <Clock size={22} style={{ color: 'var(--text-3)' }} />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium" style={{ color: 'var(--text-2)' }}>No sessions yet</p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-3)' }}>Your study history will appear here</p>
              </div>
              <button
                onClick={() => setCurrentPage('timer')}
                className="btn-primary"
                style={{ height: 36, fontSize: 13, padding: '0 16px' }}
              >
                Start First Session
              </button>
            </div>
          )}
        </div>

        {/* Today's Focus Breakdown */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-1)' }}>Today's Breakdown</h3>
          </div>

          {recentSessions.length > 0 ? (() => {
            // Group by subject
            const subMap: Record<string, number> = {};
            recentSessions.forEach(s => {
              const mins = parseInt(s.duration) || 0;
              subMap[s.subject] = (subMap[s.subject] || 0) + mins;
            });
            const total = Object.values(subMap).reduce((a,b) => a+b, 0);
            const colours = ['var(--accent)', '#e11d48', '#059669', '#f59e0b', '#0ea5e9'];

            return (
              <div className="space-y-3">
                {Object.entries(subMap).map(([sub, mins], i) => {
                  const pct = Math.round((mins / total) * 100);
                  return (
                    <div key={sub}>
                      <div className="flex justify-between mb-1.5">
                        <span className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>{sub}</span>
                        <span className="text-xs font-bold" style={{ color: 'var(--text-1)' }}>{mins}m</span>
                      </div>
                      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--surface-4)' }}>
                        <motion.div
                          className="h-full rounded-full"
                          style={{ background: colours[i % colours.length] }}
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.6, delay: i * 0.1, ease: 'easeOut' }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })() : (
            <div className="flex flex-col items-center justify-center py-8 gap-3">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: 'var(--surface-4)' }}>
                <TrendingUp size={22} style={{ color: 'var(--text-3)' }} />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium" style={{ color: 'var(--text-2)' }}>Nothing tracked yet</p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-3)' }}>Study across subjects to see your breakdown</p>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* ── MOBILE CTA ── */}
      <motion.div variants={fadeUp} className="md:hidden">
        <button
          onClick={() => setCurrentPage('timer')}
          className="btn-primary w-full"
          style={{ height: 52, fontSize: 16 }}
        >
          <Play size={18} fill="currentColor" />
          Start Focus Session
        </button>
      </motion.div>
    </motion.div>
  );
}
