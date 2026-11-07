'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Brain,
  Clock,
  Flame,
  Zap,
  TrendingUp,
  Calendar,
  Sparkles,
  ArrowUpRight
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useTimerStore } from '@/store/useTimerStore';

interface StudySession {
  created_at: string;
  duration_minutes: number;
  subject: string;
}

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
};

export default function AiInsights() {
  const { user, xp, currentStreak } = useTimerStore();
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [subjectData, setSubjectData] = useState<{ subject: string; minutes: number }[]>([]);
  const [weeklyTotal, setWeeklyTotal] = useState(0);

  useEffect(() => {
    async function fetchAnalytics() {
      if (!user) {
        setLoading(false);
        return;
      }
      try {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const { data, error } = await supabase
          .from('study_sessions')
          .select('created_at, duration_minutes, subject')
          .eq('user_id', user.id)
          .gte('created_at', sevenDaysAgo.toISOString())
          .order('created_at', { ascending: true });

        if (error) throw error;

        const fetchedSessions = data || [];
        setSessions(fetchedSessions);

        const total = fetchedSessions.reduce((acc, curr) => acc + (curr.duration_minutes || 0), 0);
        setWeeklyTotal(total);

        const subjectMap: Record<string, number> = {};
        fetchedSessions.forEach((session) => {
          subjectMap[session.subject] = (subjectMap[session.subject] || 0) + (session.duration_minutes || 0);
        });

        const sortedSubjects = Object.entries(subjectMap)
          .map(([subject, minutes]) => ({ subject, minutes }))
          .sort((a, b) => b.minutes - a.minutes);

        setSubjectData(sortedSubjects);
      } catch (err) {
        console.warn('Analytics fetch note:', err);
      } finally {
        setLoading(false);
      }
    }

    fetchAnalytics();
  }, [user]);

  const generateAIAnalysis = () => {
    if (weeklyTotal === 0) {
      return 'Telemetry data is pending. Complete your first focus session today to activate dynamic cognitive load telemetry.';
    }
    if (subjectData.length === 1) {
      return `High single-subject density detected in ${subjectData[0].subject}. Introducing interleaved rotation across 2–3 subjects will prevent cognitive fatigue and improve long-term retention.`;
    }
    const topSubject = subjectData[0];
    const topPct = Math.round((topSubject.minutes / weeklyTotal) * 100);
    return `Strong weekly momentum. ${topSubject.subject} constitutes ${topPct}% of your total focus. Maintaining your ${currentStreak}-day streak sustains optimal synaptic consolidation.`;
  };

  const formatHours = (minutes: number) => {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs === 0) return `${mins}m`;
    return `${hrs}h ${mins}m`;
  };

  const avgDailyMinutes = Math.round(weeklyTotal / 7);

  const colors = [
    'var(--accent)',
    '#0ea5e9',
    '#10b981',
    '#f59e0b',
    '#ec4899',
    '#8b5cf6',
  ];

  return (
    <motion.div
      variants={stagger}
      initial="hidden"
      animate="show"
      className="p-6 md:p-8 max-w-5xl mx-auto w-full space-y-6"
    >
      {/* ── HEADER ── */}
      <motion.div variants={fadeUp} className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--accent)' }}>
              Cognitive Telemetry
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: 'var(--surface-3)', color: 'var(--text-3)' }}>
              Past 7 Days
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ color: 'var(--text-1)' }}>
            Study Analytics
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-3)' }}>
            Quantified focus telemetry, subject balance, and retention insights.
          </p>
        </div>
      </motion.div>

      {/* ── METRICS ROW ── */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          {
            label: '7-Day Focus Time',
            value: formatHours(weeklyTotal),
            sub: `${formatHours(avgDailyMinutes)}/day average`,
            icon: Clock,
            accent: 'var(--accent)',
          },
          {
            label: 'Active Streak',
            value: `${currentStreak} Days`,
            sub: currentStreak > 0 ? 'Consistency on track 🔥' : 'Start streak today',
            icon: Flame,
            accent: '#f59e0b',
          },
          {
            label: 'Total XP Earned',
            value: xp.toLocaleString(),
            sub: 'Cognitive score',
            icon: Zap,
            accent: '#8b5cf6',
          },
          {
            label: 'Focus Sessions',
            value: `${sessions.length}`,
            sub: 'Deep work blocks',
            icon: TrendingUp,
            accent: '#0ea5e9',
          },
        ].map((stat) => (
          <div key={stat.label} className="card p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                {stat.label}
              </span>
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center"
                style={{ background: `${stat.accent}15` }}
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

      {/* ── AI ANALYSIS CALLOUT (Clean SaaS, no tacky blobs) ── */}
      <motion.div variants={fadeUp} className="card p-5 relative overflow-hidden" style={{ borderColor: 'var(--border-strong)' }}>
        <div className="flex items-start gap-4">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
            style={{ background: 'var(--accent-subtle)' }}
          >
            <Brain size={20} style={{ color: 'var(--accent)' }} />
          </div>
          <div className="space-y-1 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                Nova AI Telemetry Engine
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded font-mono font-medium" style={{ background: 'var(--surface-4)', color: 'var(--text-2)' }}>
                Active Insight
              </span>
            </div>
            <p className="text-sm font-medium leading-relaxed" style={{ color: 'var(--text-1)' }}>
              {generateAIAnalysis()}
            </p>
          </div>
        </div>
      </motion.div>

      {/* ── MAIN 2-COLUMN SECTION ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Subject Breakdown (2 cols) */}
        <motion.div variants={fadeUp} className="lg:col-span-2 card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <BarChart3 size={18} style={{ color: 'var(--accent)' }} />
                <h3 className="text-sm font-semibold" style={{ color: 'var(--text-1)' }}>
                  Subject Allocation
                </h3>
              </div>
              <span className="text-xs" style={{ color: 'var(--text-3)' }}>
                {subjectData.length} active subject{subjectData.length !== 1 ? 's' : ''}
              </span>
            </div>

            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-10 rounded-xl animate-pulse" style={{ background: 'var(--surface-3)' }} />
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
                        <div className="flex items-center gap-2">
                          <span style={{ color: 'var(--text-3)' }}>{formatHours(item.minutes)}</span>
                          <span className="font-bold font-mono" style={{ color: barColor }}>
                            {percentage}%
                          </span>
                        </div>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-4)' }}>
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${percentage}%` }}
                          transition={{ duration: 0.8, ease: 'easeOut', delay: index * 0.08 }}
                          className="h-full rounded-full"
                          style={{ background: barColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: 'var(--surface-3)' }}>
                  <BarChart3 size={20} style={{ color: 'var(--text-3)' }} />
                </div>
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-2)' }}>No subject sessions logged</p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-3)' }}>
                    Start tracking your focus timer to unlock distribution telemetry.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Quick summary footer */}
          {subjectData.length > 0 && (
            <div className="mt-6 pt-4 border-t flex items-center justify-between text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              <span style={{ color: 'var(--text-3)' }}>Total Recorded Time</span>
              <span className="font-bold font-mono" style={{ color: 'var(--text-1)' }}>{formatHours(weeklyTotal)}</span>
            </div>
          )}
        </motion.div>

        {/* Recent Session Log (1 col) */}
        <motion.div variants={fadeUp} className="card p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-1)' }}>
              Recent Sessions
            </h3>
            <span className="text-xs" style={{ color: 'var(--text-3)' }}>
              {sessions.length} logged
            </span>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto max-h-[380px] pr-1 custom-scrollbar">
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-12 rounded-xl animate-pulse" style={{ background: 'var(--surface-3)' }} />
                ))}
              </div>
            ) : sessions.length > 0 ? (
              [...sessions].reverse().map((session, i) => (
                <div
                  key={i}
                  className="p-3 rounded-xl flex items-center justify-between transition-colors"
                  style={{ background: 'var(--surface-3)', border: '1px solid var(--border-subtle)' }}
                >
                  <div className="truncate pr-2">
                    <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-1)' }}>
                      {session.subject}
                    </p>
                    <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-3)' }}>
                      {new Date(session.created_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <span
                    className="text-xs font-bold font-mono px-2 py-0.5 rounded-md shrink-0"
                    style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                  >
                    +{session.duration_minutes}m
                  </span>
                </div>
              ))
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-center gap-2">
                <Clock size={20} style={{ color: 'var(--text-3)' }} />
                <p className="text-xs font-medium" style={{ color: 'var(--text-3)' }}>
                  No sessions in past 7 days
                </p>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
