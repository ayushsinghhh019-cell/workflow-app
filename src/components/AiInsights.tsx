'use client';

import { useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Brain,
  Clock,
  Flame,
  TrendingUp,
  BookMarked,
} from 'lucide-react';
import { useTimerStore, getLocalDateStr } from '@/store/useTimerStore';
import { useStreakStore } from '@/store/useStreakStore';
import { useMistakeStore } from '@/store/useMistakeStore';
import { ProgressRing, getSubjectColor } from '@/components/VisualRing';

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
};

export default function AiInsights() {
  const {
    user,
    sessions,
    sessionsLoaded,
    fetchSessions,
    currentStreak: backendStreak,
  } = useTimerStore();
  const { currentStreak: localStreak } = useStreakStore();
  const { mistakes, fetchMistakes } = useMistakeStore();

  const currentStreak = Math.max(backendStreak || 0, localStreak || 0);

  useEffect(() => {
    if (user) {
      if (!sessionsLoaded) fetchSessions();
      if (mistakes.length === 0) fetchMistakes(user.id);
    }
  }, [user, sessionsLoaded, fetchSessions, mistakes.length, fetchMistakes]);

  const { weeklySessions, weeklyTotal, subjectData, dailyBars, maxDayMins } = useMemo(() => {
    const days: { dateStr: string; label: string; minutes: number }[] = [];
    const dayMap: Record<string, number> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const ds = getLocalDateStr(d);
      dayMap[ds] = 0;
      days.push({
        dateStr: ds,
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        minutes: 0,
      });
    }

    const cutoffStr = days[0].dateStr;
    const recent = sessions
      .filter((s) => getLocalDateStr(new Date(s.created_at)) >= cutoffStr)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const total = recent.reduce((acc, curr) => acc + (curr.duration_minutes || 0), 0);

    const subjectMap: Record<string, number> = {};
    recent.forEach((session) => {
      subjectMap[session.subject] = (subjectMap[session.subject] || 0) + (session.duration_minutes || 0);
      const ds = getLocalDateStr(new Date(session.created_at));
      if (dayMap[ds] !== undefined) {
        dayMap[ds] += session.duration_minutes || 0;
      }
    });

    const bars = days.map((d) => ({ ...d, minutes: dayMap[d.dateStr] || 0 }));
    const maxM = Math.max(60, ...bars.map((b) => b.minutes));

    const sortedSubjects = Object.entries(subjectMap)
      .map(([subject, minutes]) => ({ subject, minutes }))
      .sort((a, b) => b.minutes - a.minutes);

    return {
      weeklySessions: recent,
      weeklyTotal: total,
      subjectData: sortedSubjects,
      dailyBars: bars,
      maxDayMins: maxM,
    };
  }, [sessions]);

  const masteredMistakes = mistakes.filter((m) => m.review_stage >= 3).length;
  const dueMistakes = mistakes.filter((m) => new Date(m.next_review_at) <= new Date()).length;

  const generateSummaryInsight = () => {
    if (weeklyTotal === 0) {
      return 'Complete your first focus block or duel sprint to populate 7-day study balance and subject distribution.';
    }
    if (subjectData.length === 1) {
      return `Your last 7 days are concentrated in ${subjectData[0].subject} (${formatHours(weeklyTotal)}). Rotating in a second subject improves long-term recall.`;
    }
    const topSubject = subjectData[0];
    const topPct = Math.round((topSubject.minutes / weeklyTotal) * 100);
    return `${topSubject.subject} makes up ${topPct}% of your ${formatHours(weeklyTotal)} weekly focus across ${weeklySessions.length} sessions.`;
  };

  const formatHours = (minutes: number) => {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs === 0) return `${mins}m`;
    return `${hrs}h ${mins}m`;
  };

  const avgDailyMinutes = Math.round(weeklyTotal / 7);
  const colors = ['var(--accent)', '#0284c7', '#059669', '#d97706', '#6366f1'];

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="page-shell space-y-6">
      {/* Header */}
      <motion.header variants={fadeUp} className="flex flex-col md:flex-row md:items-end justify-between gap-4 pr-11 md:pr-0">
        <div>
          <div className="flex items-center gap-2">
            <span className="section-eyebrow">Study Analytics</span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full font-semibold" style={{ background: 'var(--surface-3)', color: 'var(--text-2)' }}>
              Past 7 Days
            </span>
          </div>
          <h1 className="page-title mt-1">Focus &amp; Retention Telemetry</h1>
          <p className="page-subtitle">
            Verified session totals across Focus Studio, Daily Planner blocks, and Focus Duels.
          </p>
        </div>
      </motion.header>

      {/* Metrics Row */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {[
          {
            label: '7-Day Focus Time',
            value: formatHours(weeklyTotal),
            sub: `${formatHours(avgDailyMinutes)}/day average`,
            icon: Clock,
            accent: 'var(--accent)',
          },
          {
            label: 'Focus Sessions',
            value: `${weeklySessions.length}`,
            sub: 'Completed past 7 days',
            icon: TrendingUp,
            accent: 'var(--color-info)',
          },
          {
            label: 'Active Streak',
            value: `${currentStreak} day${currentStreak === 1 ? '' : 's'}`,
            sub: currentStreak > 0 ? 'Consistency active' : 'Start your streak today',
            icon: Flame,
            accent: 'var(--color-warning)',
          },
          {
            label: 'Mistake Mastery',
            value: mistakes.length > 0 ? `${masteredMistakes}/${mistakes.length}` : '0',
            sub: dueMistakes > 0 ? `${dueMistakes} due for revision` : 'Queue up to date',
            icon: BookMarked,
            accent: 'var(--color-success)',
          },
        ].map((stat) => (
          <div key={stat.label} className="card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                {stat.label}
              </span>
              <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'var(--surface-3)', color: stat.accent }}>
                <stat.icon size={14} />
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums" style={{ color: 'var(--text-1)' }}>
                {stat.value}
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-2)' }}>
                {stat.sub}
              </p>
            </div>
          </div>
        ))}
      </motion.div>

      {/* Weekly Activity Bar Chart + Insight */}
      <motion.div variants={fadeUp} className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 card p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
              7-Day Focus Rhythm
            </span>
            <span className="font-mono-stat text-xs font-semibold" style={{ color: 'var(--text-3)' }}>
              {formatHours(weeklyTotal)} total
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2.5 items-end h-32 pt-4">
            {dailyBars.map((bar, idx) => {
              const hPct = bar.minutes > 0 ? Math.max(12, Math.round((bar.minutes / maxDayMins) * 100)) : 6;
              const isToday = idx === dailyBars.length - 1;
              return (
                <div key={bar.dateStr} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="font-mono-stat text-[10px] font-semibold" style={{ color: bar.minutes > 0 ? 'var(--text-2)' : 'var(--text-3)' }}>
                    {bar.minutes > 0 ? `${bar.minutes}m` : '·'}
                  </span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${hPct}%` }}
                    transition={{ duration: 0.55, delay: idx * 0.04 }}
                    className="w-full max-w-[32px] rounded-t-lg"
                    style={{
                      background: bar.minutes > 0 ? (isToday ? 'var(--accent-grad)' : 'var(--accent-subtle)') : 'var(--surface-3)',
                      border: bar.minutes > 0 && !isToday ? '1px solid var(--border-default)' : 'none',
                    }}
                    title={`${bar.label}: ${bar.minutes}m`}
                  />
                  <span className={`text-[11px] font-semibold ${isToday ? 'font-bold' : ''}`} style={{ color: isToday ? 'var(--accent)' : 'var(--text-3)' }}>
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card-hero p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                Mastery Balance
              </span>
              <p className="text-sm font-medium mt-1.5 leading-relaxed" style={{ color: 'var(--text-1)' }}>
                {generateSummaryInsight()}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <ProgressRing
              value={mistakes.length > 0 ? Math.round((masteredMistakes / mistakes.length) * 100) : 100}
              size={54}
              strokeWidth={5}
              color="var(--color-success)"
              label={mistakes.length > 0 ? `${Math.round((masteredMistakes / mistakes.length) * 100)}%` : '100%'}
            />
            <div className="text-xs">
              <div className="font-bold" style={{ color: 'var(--text-1)' }}>Mistake Mastery</div>
              <div style={{ color: 'var(--text-3)' }}>{masteredMistakes} of {mistakes.length} cleared</div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* 2-Column Subject Breakdown + Recent Session Log */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <motion.div variants={fadeUp} className="lg:col-span-2 card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <BarChart3 size={18} style={{ color: 'var(--accent)' }} />
                <h3 className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                  Subject Allocation (Past 7 Days)
                </h3>
              </div>
              <span className="text-xs" style={{ color: 'var(--text-3)' }}>
                {subjectData.length} active subject{subjectData.length === 1 ? '' : 's'}
              </span>
            </div>

            {!sessionsLoaded && sessions.length === 0 ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-10 rounded-xl skeleton" />
                ))}
              </div>
            ) : subjectData.length > 0 ? (
              <div className="space-y-4">
                {subjectData.map((item, index) => {
                  const percentage = weeklyTotal > 0 ? Math.round((item.minutes / weeklyTotal) * 100) : 0;
                  const barColor = colors[index % colors.length];
                  return (
                    <div key={item.subject} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold" style={{ color: 'var(--text-1)' }}>
                          {item.subject}
                        </span>
                        <div className="flex items-center gap-2 tabular-nums">
                          <span style={{ color: 'var(--text-2)' }}>{formatHours(item.minutes)}</span>
                          <span className="font-bold" style={{ color: barColor }}>
                            {percentage}%
                          </span>
                        </div>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-3)' }}>
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${percentage}%` }}
                          transition={{ duration: 0.7, ease: 'easeOut' }}
                          className="h-full rounded-full"
                          style={{ background: barColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-10 text-center space-y-2">
                <BarChart3 size={24} className="mx-auto" style={{ color: 'var(--text-3)' }} />
                <p className="text-sm font-semibold" style={{ color: 'var(--text-2)' }}>
                  No sessions recorded in the past 7 days
                </p>
                <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                  Every completed Focus Studio timer or Focus Duel sprint automatically updates this breakdown.
                </p>
              </div>
            )}
          </div>

          {subjectData.length > 0 && (
            <div className="mt-6 pt-4 border-t flex items-center justify-between text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              <span style={{ color: 'var(--text-3)' }}>7-Day Recorded Total</span>
              <span className="font-bold tabular-nums" style={{ color: 'var(--text-1)' }}>
                {formatHours(weeklyTotal)}
              </span>
            </div>
          )}
        </motion.div>

        <motion.div variants={fadeUp} className="card p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
              Recent Sessions
            </h3>
            <span className="text-xs" style={{ color: 'var(--text-3)' }}>
              {weeklySessions.length} logged
            </span>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto max-h-[360px] pr-1 custom-scrollbar">
            {weeklySessions.length > 0 ? (
              weeklySessions.map((session) => (
                <div
                  key={session.id}
                  className="p-3 rounded-xl flex items-center justify-between gap-2 border"
                  style={{ background: 'var(--surface-3)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-1)' }}>
                      {session.subject}
                    </p>
                    <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-3)' }}>
                      {new Date(session.created_at).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <span
                    className="text-xs font-bold tabular-nums px-2.5 py-0.5 rounded-full shrink-0"
                    style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                  >
                    {session.duration_minutes}m
                  </span>
                </div>
              ))
            ) : (
              <div className="py-10 text-center space-y-2">
                <Clock size={20} className="mx-auto" style={{ color: 'var(--text-3)' }} />
                <p className="text-xs font-medium" style={{ color: 'var(--text-3)' }}>
                  No sessions logged yet
                </p>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
