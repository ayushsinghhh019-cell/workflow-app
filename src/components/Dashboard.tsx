'use client';

import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import {
  Play, Swords, CalendarCheck, BookMarked,
  Flame, Clock, TrendingUp, Zap, ArrowRight, Sparkles,
} from 'lucide-react';
import { PageId } from '@/components/Sidebar';
import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useTimerStore } from '@/store/useTimerStore';
import { useStreakStore } from '@/store/useStreakStore';

// ── Helpers ────────────────────────────────────────────────────────
const greeting = () => {
  const h = new Date().getHours();
  if (h < 5)  return 'Still at it';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
};

const fmtDate = () =>
  new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

const xpToTime = (xp: number) => {
  const h = Math.floor(xp / 60);
  const m = xp % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

// ── 3D Tilt Card ───────────────────────────────────────────────────
function TiltCard({
  children,
  className = '',
  style = {},
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [4, -4]), { stiffness: 300, damping: 30 });
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-4, 4]), { stiffness: 300, damping: 30 });
  const scale   = useSpring(1, { stiffness: 300, damping: 30 });

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    if (typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    x.set((e.clientX - rect.left) / rect.width - 0.5);
    y.set((e.clientY - rect.top)  / rect.height - 0.5);
  }, [x, y]);

  const handleMouseEnter = useCallback(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches) return;
    scale.set(1.025);
  }, [scale]);
  const handleMouseLeave = useCallback(() => { x.set(0); y.set(0); scale.set(1); }, [x, y, scale]);

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      style={{
        rotateX,
        rotateY,
        scale,
        transformStyle: 'preserve-3d',
        transformOrigin: 'center center',
        ...style,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ── Animation variants ─────────────────────────────────────────────
const container = {
  hidden: { opacity: 0 },
  show:   { opacity: 1, transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
};
const item = {
  hidden: { opacity: 0, y: 18, filter: 'blur(4px)' },
  show:   { opacity: 1, y: 0,  filter: 'blur(0px)', transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } },
};

// ── Quick Actions ──────────────────────────────────────────────────
const ACTIONS: { label: string; sub: string; icon: React.ElementType; page: PageId; color: string }[] = [
  { label: 'Focus Timer',  sub: 'Deep work session',  icon: Play,         page: 'timer',        color: '#6366f1' },
  { label: 'Focus Duel',   sub: 'Challenge a friend', icon: Swords,       page: 'duel',         color: '#e11d48' },
  { label: 'Bunk Meter',   sub: 'Track attendance',   icon: CalendarCheck,page: 'attendance',   color: '#059669' },
  { label: 'Error Matrix', sub: 'Review mistakes',    icon: BookMarked,   page: 'mistake_book', color: '#0284c7' },
];

// ── Stat accent map ────────────────────────────────────────────────
const STAT_ACCENTS = ['#6366f1', '#f59e0b', '#8b5cf6', '#0ea5e9'];

export default function Dashboard({ setCurrentPage }: { setCurrentPage: (p: PageId) => void }) {
  const [userName,       setUserName]       = useState('');
  const [recentSessions, setRecentSessions] = useState<any[]>([]);
  const [loading,        setLoading]        = useState(true);

  const { xp, level, currentStreak: backendStreak } = useTimerStore();
  const { currentStreak: localStreak }             = useStreakStore();
  const currentStreak = Math.max(backendStreak || 0, localStreak || 0);

  const dailyGoalMins = Number(
    typeof window !== 'undefined' ? localStorage.getItem('workflow_daily_target') ?? '4' : '4'
  ) * 60;

  const goalPct       = Math.min(100, Math.round((xp / dailyGoalMins) * 100));
  const xpToNextLevel = 100 - (xp % 100);

  useEffect(() => {
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) { setLoading(false); return; }

        const savedName = typeof window !== 'undefined' ? localStorage.getItem('workflow_name') : null;
        if (savedName) {
          setUserName(savedName.trim().split(' ')[0]);
        } else {
          const { data: prof } = await supabase
            .from('user_profiles').select('full_name').eq('id', session.user.id).maybeSingle();
          const raw = prof?.full_name || session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || '';
          setUserName(raw.trim().split(' ')[0]);
        }

        const { data: sessions } = await supabase
          .from('study_sessions')
          .select('subject, duration_minutes, session_type, created_at')
          .eq('user_id', session.user.id)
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
      } catch { /* non-blocking */ }
      finally  { setLoading(false); }
    })();
  }, []);

  const stats = [
    { label: "Today's Focus", value: xp > 0 ? xpToTime(xp)              : '—',      sub: xp > 0 ? `${goalPct}% of daily goal` : 'No session yet',       icon: Clock      },
    { label: 'Day Streak',    value: currentStreak > 0 ? `${currentStreak}` : '—',  sub: currentStreak > 0 ? 'days in a row 🔥' : 'Start one today',    icon: Flame      },
    { label: 'Total XP',      value: xp > 0 ? xp.toLocaleString()        : '—',      sub: `Lv ${level} · ${xpToNextLevel} XP to next`,                   icon: Zap        },
    { label: 'Sessions',      value: recentSessions.length > 0 ? `${recentSessions.length}` : '—', sub: 'Total recorded', icon: TrendingUp },
  ];

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="p-5 md:p-8 max-w-5xl mx-auto w-full space-y-5"
    >
      {/* ── HEADER ── */}
      <motion.div variants={item} className="flex items-start justify-between gap-4 pt-1 pr-11 md:pr-0">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className="text-xs font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full"
              style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
            >
              <Sparkles size={10} className="inline mr-1" />
              Work Flow AI
            </span>
          </div>
          <h1 className="text-2xl md:text-[2rem] font-bold" style={{ color: 'var(--text-1)' }}>
            {greeting()}{userName ? `, ${userName}` : ''} 👋
          </h1>
          <p className="text-sm mt-1 font-medium" style={{ color: 'var(--text-3)' }}>{fmtDate()}</p>
        </div>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => setCurrentPage('timer')}
          className="btn-primary hidden md:inline-flex shrink-0"
        >
          <Play size={15} fill="currentColor" />
          Start Session
        </motion.button>
      </motion.div>

      {/* ── STAT CARDS with 3D Tilt ── */}
      <motion.div variants={item} className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stats.map((stat, i) => (
          <TiltCard key={stat.label} className="card p-4 flex flex-col gap-3 cursor-default">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-3)' }}>
                {stat.label}
              </span>
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center"
                style={{ background: `${STAT_ACCENTS[i]}18` }}
              >
                <stat.icon size={14} style={{ color: STAT_ACCENTS[i] }} strokeWidth={2.5} />
              </div>
            </div>
            <div>
              <p
                className="text-2xl md:text-[1.75rem] font-bold tracking-tight"
                style={{ color: 'var(--text-1)', fontVariantNumeric: 'tabular-nums' }}
              >
                {stat.value}
              </p>
              <p className="text-xs mt-0.5 font-medium" style={{ color: 'var(--text-3)' }}>
                {stat.sub}
              </p>
            </div>
          </TiltCard>
        ))}
      </motion.div>

      {/* ── DAILY GOAL PROGRESS ── */}
      {xp > 0 && (
        <motion.div variants={item} className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <span className="text-sm font-semibold" style={{ color: 'var(--text-1)' }}>Daily Goal</span>
              <span className="text-xs ml-2 font-medium" style={{ color: 'var(--text-3)' }}>
                {xpToTime(xp)} of {xpToTime(dailyGoalMins)}
              </span>
            </div>
            <span
              className="text-sm font-bold tabular-nums px-2.5 py-0.5 rounded-full"
              style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
            >
              {goalPct}%
            </span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-4)' }}>
            <motion.div
              className="h-full rounded-full"
              style={{ background: 'var(--accent-grad)' }}
              initial={{ width: 0 }}
              animate={{ width: `${goalPct}%` }}
              transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
            />
          </div>
        </motion.div>
      )}

      {/* ── QUICK ACTIONS ── */}
      <motion.div variants={item}>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: 'var(--text-3)' }}>
          Quick Launch
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {ACTIONS.map((a) => (
            <TiltCard
              key={a.page}
              onClick={() => setCurrentPage(a.page)}
              className="card p-4 flex flex-col gap-3 text-left cursor-pointer group"
              style={{ cursor: 'pointer' }}
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110"
                style={{ background: `${a.color}14`, transition: 'transform 0.2s ease' }}
              >
                <a.icon size={18} style={{ color: a.color }} strokeWidth={2} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold" style={{ color: 'var(--text-1)' }}>{a.label}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>{a.sub}</p>
              </div>
              <ArrowRight
                size={13}
                className="opacity-0 group-hover:opacity-100 self-end"
                style={{ color: a.color, transition: 'opacity 0.2s ease, transform 0.2s ease', transform: 'translateX(0)' }}
              />
            </TiltCard>
          ))}
        </div>
      </motion.div>

      {/* ── BOTTOM ROW ── */}
      <motion.div variants={item} className="grid grid-cols-1 md:grid-cols-2 gap-4">

        {/* Recent Sessions */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-1)' }}>Recent Sessions</h3>
            <button
              onClick={() => setCurrentPage('insights')}
              className="flex items-center gap-1 text-xs font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              View all <ArrowRight size={12} />
            </button>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1,2,3].map(i => (
                <div key={i} className="h-12 rounded-2xl skeleton" />
              ))}
            </div>
          ) : recentSessions.length > 0 ? (
            <div className="space-y-2">
              {recentSessions.map((s, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05, duration: 0.3, ease: [0.22,1,0.36,1] }}
                  className="flex items-center justify-between py-2.5 px-3 rounded-2xl"
                  style={{ background: 'var(--surface-3)' }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-1 h-7 rounded-full" style={{ background: STAT_ACCENTS[i % STAT_ACCENTS.length] }} />
                    <div>
                      <p className="text-sm font-semibold" style={{ color: 'var(--text-1)' }}>{s.subject}</p>
                      <p className="text-xs" style={{ color: 'var(--text-3)' }}>{s.type} · {s.time}</p>
                    </div>
                  </div>
                  <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                    {s.duration}
                  </span>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 gap-3">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: 'var(--surface-4)' }}>
                <Clock size={20} style={{ color: 'var(--text-3)' }} />
              </div>
              <div className="text-center">
                <p className="text-sm font-semibold" style={{ color: 'var(--text-2)' }}>No sessions yet</p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-3)' }}>Your study history will appear here</p>
              </div>
              <motion.button
                whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                onClick={() => setCurrentPage('timer')}
                className="btn-primary"
                style={{ height: 36, fontSize: 13, padding: '0 16px' }}
              >
                Start First Session
              </motion.button>
            </div>
          )}
        </div>

        {/* Today's Breakdown */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-1)' }}>Today's Breakdown</h3>
          </div>

          {recentSessions.length > 0 ? (() => {
            const subMap: Record<string, number> = {};
            recentSessions.forEach(s => {
              const mins = parseInt(s.duration) || 0;
              subMap[s.subject] = (subMap[s.subject] || 0) + mins;
            });
            const total = Object.values(subMap).reduce((a,b) => a+b, 0);

            return (
              <div className="space-y-3.5">
                {Object.entries(subMap).map(([sub, mins], i) => {
                  const pct = Math.round((mins / total) * 100);
                  const color = STAT_ACCENTS[i % STAT_ACCENTS.length];
                  return (
                    <div key={sub}>
                      <div className="flex justify-between mb-1.5">
                        <span className="text-xs font-semibold" style={{ color: 'var(--text-2)' }}>{sub}</span>
                        <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--text-1)' }}>{mins}m</span>
                      </div>
                      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--surface-4)' }}>
                        <motion.div
                          className="h-full rounded-full"
                          style={{ background: color }}
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.7, delay: i * 0.08, ease: [0.22,1,0.36,1] }}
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
                <TrendingUp size={20} style={{ color: 'var(--text-3)' }} />
              </div>
              <div className="text-center">
                <p className="text-sm font-semibold" style={{ color: 'var(--text-2)' }}>Nothing tracked yet</p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-3)' }}>Study across subjects to see your breakdown</p>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* ── MOBILE CTA ── */}
      <motion.div variants={item} className="md:hidden pb-2">
        <motion.button
          whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
          onClick={() => setCurrentPage('timer')}
          className="btn-primary w-full"
          style={{ height: 52, fontSize: 16 }}
        >
          <Play size={18} fill="currentColor" />
          Start Focus Session
        </motion.button>
      </motion.div>
    </motion.div>
  );
}
