'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import FounderAiDashboard from '@/components/FounderAiDashboard';
import {
  Users,
  RefreshCw,
  Download,
  Search,
  Clock,
  Flame,
  Zap,
  ShieldAlert,
  Lock,
  LogOut,
  CheckCircle2,
  ListTodo,
  BookMarked,
  CalendarCheck,
  ExternalLink,
  Mail,
  Eye,
  EyeOff,
} from 'lucide-react';

interface RetentionCohort {
  pct: number | null;
  retained: number;
  eligible: number;
}

interface AdminUserRow {
  id: string;
  full_name: string;
  email: string;
  target_exam: string | null;
  daily_target: string | null;
  onboarded: boolean;
  xp: number;
  level: number;
  current_streak: number;
  longest_streak: number;
  sessions_count: number;
  study_minutes: number;
  distinct_study_days?: number;
  focus_shield_sessions?: number;
  journal_entries?: number;
  tasks_total: number;
  tasks_completed: number;
  mistakes_count: number;
  subjects_tracked: number;
  last_login_at: string | null;
  created_at: string | null;
  email_confirmed: boolean | null;
  pilot_stage?: string;
  needs_followup?: boolean;
}

interface AdminSummary {
  total_users: number;
  onboarded_users: number;
  active_last_7d: number;
  total_study_minutes: number;
  total_sessions: number;
  total_xp: number;
  pilot?: {
    onboarding_rate_pct: number;
    activated_users: number;
    activation_rate_pct: number;
    d1_retention: RetentionCohort;
    d3_retention: RetentionCohort;
    d7_retention: RetentionCohort;
    focus_shield_users: number;
    journal_users: number;
    needs_followup_count: number;
  };
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Never';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatStudyTime(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default function FounderPrivateConsole() {
  const [session, setSession] = useState<any>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // Login gate form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Private backend analytics
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [hasServiceRole, setHasServiceRole] = useState(true);
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | 'active' | 'followup'>('all');
  const [consoleTab, setConsoleTab] = useState<'users' | 'ai'>('users');

  const loadBackendStats = useCallback(async (accessToken: string) => {
    setLoading(true);
    setError(null);
    setStatusCode(null);
    try {
      const res = await fetch('/api/admin/users', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      setStatusCode(res.status);
      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error || 'Access denied.');
        setUsers([]);
        setSummary(null);
        return;
      }
      setHasServiceRole(Boolean(payload.hasServiceRole));
      setSummary(payload.summary || null);
      setUsers(payload.users || []);
    } catch (err: any) {
      setError(err?.message || 'Network error.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCheckingAuth(false);
      if (data.session?.access_token) {
        loadBackendStats(data.session.access_token);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.access_token) {
        loadBackendStats(nextSession.access_token);
      } else {
        setUsers([]);
        setSummary(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [loadBackendStats]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const { data, error: err } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (err) throw err;
      if (data.session) {
        setSession(data.session);
        await loadBackendStats(data.session.access_token);
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Sign in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUsers([]);
    setSummary(null);
    setError(null);
  };

  const exportCsv = () => {
    if (users.length === 0) return;
    const headers = [
      'Name',
      'Email',
      'Email Confirmed',
      'Exam',
      'Daily Target (hrs)',
      'Onboarded',
      'Pilot Stage',
      'XP',
      'Level',
      'Current Streak',
      'Longest Streak',
      'Study Minutes',
      'Sessions',
      'Distinct Study Days',
      'Focus Shield Sessions',
      'Journal Entries',
      'Tasks Completed',
      'Tasks Total',
      'Mistakes Logged',
      'Attendance Subjects',
      'Last Login',
      'Signed Up',
    ];
    const rows = users.map((u) => [
      `"${(u.full_name || '').replace(/"/g, '""')}"`,
      `"${(u.email || '').replace(/"/g, '""')}"`,
      u.email_confirmed === null ? 'Unknown' : u.email_confirmed ? 'Yes' : 'No',
      u.target_exam || '',
      u.daily_target || '',
      u.onboarded ? 'Yes' : 'No',
      u.pilot_stage || '',
      u.xp,
      u.level,
      u.current_streak,
      u.longest_streak,
      u.study_minutes,
      u.sessions_count,
      u.distinct_study_days ?? 0,
      u.focus_shield_sessions ?? 0,
      u.journal_entries ?? 0,
      u.tasks_completed,
      u.tasks_total,
      u.mistakes_count,
      u.subjects_tracked,
      u.last_login_at || '',
      u.created_at || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `workflow-founder-export-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredUsers = users.filter((u) => {
    if (stageFilter === 'active' && u.sessions_count === 0) return false;
    if (stageFilter === 'followup' && !u.needs_followup) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      u.full_name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      (u.target_exam || '').toLowerCase().includes(q)
    );
  });

  if (checkingAuth) {
    return (
      <div
        className="min-h-[100dvh] flex items-center justify-center"
        style={{ background: 'var(--surface-0)', color: 'var(--text-3)' }}
      >
        Verifying session...
      </div>
    );
  }

  // Gate 1: Not signed in
  if (!session) {
    return (
      <div
        className="min-h-[100dvh] flex items-center justify-center p-5"
        style={{ background: 'var(--surface-0)', color: 'var(--text-1)' }}
      >
        <div className="card w-full max-w-md p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Study Flow AI"
              className="w-10 h-10 rounded-xl object-cover shadow-sm"
            />
            <div>
              <h1 className="text-lg font-bold" style={{ color: 'var(--text-1)' }}>
                Study Flow AI — Founder Console
              </h1>
              <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                Restricted to authorized founders &amp; co-founders only.
              </p>
            </div>
          </div>

          {authError && (
            <div
              className="p-3 rounded-xl text-xs font-medium"
              style={{
                background: 'rgba(220,38,38,0.08)',
                color: 'var(--color-danger)',
                border: '1px solid rgba(220,38,38,0.2)',
              }}
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-2)' }}>
                Founder Email
              </label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-3)' }} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="founder@domain.com"
                  className="input-premium pl-10 text-base sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-2)' }}>
                Password
              </label>
              <div className="relative">
                <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-3)' }} />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="input-premium pl-10 pr-10 text-base sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1"
                  style={{ color: 'var(--text-3)' }}
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={authLoading} className="btn-primary w-full">
              {authLoading ? 'Signing in...' : 'Open Private Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Gate 2: Signed in as non-founder (403)
  if (statusCode === 403) {
    return (
      <div
        className="min-h-[100dvh] flex items-center justify-center p-5"
        style={{ background: 'var(--surface-0)', color: 'var(--text-1)' }}
      >
        <div className="card w-full max-w-md p-6 sm:p-8 text-center space-y-4">
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            style={{ background: 'rgba(220,38,38,0.1)', color: 'var(--color-danger)' }}
          >
            <ShieldAlert size={22} />
          </div>
          <h1 className="text-xl font-bold">Access Restricted</h1>
          <p className="text-sm" style={{ color: 'var(--text-2)' }}>
            This private console is strictly for authorized Study Flow AI founders and co-founders.
          </p>
          <p className="text-xs" style={{ color: 'var(--text-3)' }}>
            Signed in as: {session.user?.email}
          </p>
          <div className="flex gap-2 justify-center pt-2">
            <a href="/" className="btn-secondary text-xs">
              Return to App
            </a>
            <button onClick={handleSignOut} className="btn-primary text-xs">
              <LogOut size={14} /> Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Authorized Founder View
  return (
    <div className="min-h-[100dvh] p-4 sm:p-8" style={{ background: 'var(--surface-0)', color: 'var(--text-1)' }}>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="badge" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
                Private Founder Window
              </span>
              <span className="text-xs" style={{ color: 'var(--text-3)' }}>
                {session.user?.email}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold mt-1.5">Backend Users &amp; Live Telemetry</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-xl border" style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}>
              <button
                type="button"
                onClick={() => setConsoleTab('users')}
                className="px-3 py-1 rounded-lg text-xs font-bold"
                style={{
                  background: consoleTab === 'users' ? 'var(--accent)' : 'transparent',
                  color: consoleTab === 'users' ? '#fff' : 'var(--text-2)',
                }}
              >
                Pilot Users
              </button>
              <button
                type="button"
                onClick={() => setConsoleTab('ai')}
                className="px-3 py-1 rounded-lg text-xs font-bold"
                style={{
                  background: consoleTab === 'ai' ? 'var(--accent)' : 'transparent',
                  color: consoleTab === 'ai' ? '#fff' : 'var(--text-2)',
                }}
              >
                AI Quality &amp; Credits
              </button>
            </div>
            <a
              href="https://supabase.com/dashboard/project/xzdqsyxhyrecawtddcmz/auth/users"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary text-xs"
              style={{ height: 38, padding: '0 14px' }}
            >
              Supabase Auth <ExternalLink size={13} />
            </a>
            <button
              onClick={() => session?.access_token && loadBackendStats(session.access_token)}
              disabled={loading}
              className="btn-secondary text-xs"
              style={{ height: 38, padding: '0 14px' }}
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            {users.length > 0 && (
              <button
                onClick={exportCsv}
                className="btn-primary text-xs"
                style={{ height: 38, padding: '0 14px' }}
              >
                <Download size={13} />
                Export CSV
              </button>
            )}
            <button
              onClick={handleSignOut}
              className="btn-secondary text-xs"
              style={{ height: 38, padding: '0 12px' }}
              title="Sign Out"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>

        {!hasServiceRole && !error && (
          <div
            className="p-4 rounded-2xl text-xs space-y-1"
            style={{
              background: 'rgba(217,119,6,0.08)',
              border: '1px solid rgba(217,119,6,0.25)',
              color: 'var(--color-warning)',
            }}
          >
            <div className="font-bold flex items-center gap-1.5">
              <ShieldAlert size={14} /> Limited RLS View (Add SUPABASE_SERVICE_ROLE_KEY for Full Auth &amp; Cross-User Stats)
            </div>
            <p style={{ color: 'var(--text-2)' }}>
              Add <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> in Vercel Environment Variables and redeploy so this private window displays all Auth signups, verification status, and cross-user session/task totals bypassing RLS.
            </p>
          </div>
        )}

        {error && (
          <div
            className="p-4 rounded-2xl text-sm"
            style={{
              background: 'rgba(220,38,38,0.08)',
              border: '1px solid rgba(220,38,38,0.2)',
              color: 'var(--color-danger)',
            }}
          >
            {error}
          </div>
        )}

        {consoleTab === 'ai' && !error ? (
          <FounderAiDashboard accessToken={session.access_token} />
        ) : (
        <>
        {/* KPI Cards */}
        {summary && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {[
              { label: 'Total Users', value: summary.total_users },
              { label: 'Active (7d)', value: summary.active_last_7d },
              { label: 'Onboarded', value: summary.onboarded_users },
              { label: 'Sessions', value: summary.total_sessions },
              { label: 'Study Time', value: formatStudyTime(summary.total_study_minutes) },
              { label: 'Total XP', value: summary.total_xp.toLocaleString() },
            ].map((k) => (
              <div key={k.label} className="card p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                  {k.label}
                </div>
                <div className="text-2xl font-bold mt-1 tabular-nums">{k.value}</div>
              </div>
            ))}
          </div>
        )}

        {/* Pilot Baseline Retention & Activation */}
        {summary?.pilot && (
          <div className="card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                  Pilot Cohort Baseline (25–50 Student Launch)
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                  Tracks onboarding funnel, real session activation, and D1 / D3 / D7 return rates across eligible cohorts.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                <span className="badge">Focus Shield: {summary.pilot.focus_shield_users} users</span>
                <span className="badge">Journal: {summary.pilot.journal_users} users</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {[
                {
                  label: 'Onboarding Rate',
                  value: `${summary.pilot.onboarding_rate_pct}%`,
                  sub: `${summary.onboarded_users}/${summary.total_users} · Target ≥80%`,
                  ok: summary.pilot.onboarding_rate_pct >= 80,
                },
                {
                  label: 'Activation (≥1 Session)',
                  value: `${summary.pilot.activation_rate_pct}%`,
                  sub: `${summary.pilot.activated_users}/${summary.total_users} · Target ≥50%`,
                  ok: summary.pilot.activation_rate_pct >= 50,
                },
                {
                  label: 'D1 Return',
                  value:
                    summary.pilot.d1_retention.pct === null
                      ? '—'
                      : `${summary.pilot.d1_retention.pct}%`,
                  sub:
                    summary.pilot.d1_retention.eligible === 0
                      ? '0 eligible (need ≥1d age)'
                      : `${summary.pilot.d1_retention.retained}/${summary.pilot.d1_retention.eligible} eligible`,
                  ok: (summary.pilot.d1_retention.pct ?? 0) >= 40,
                },
                {
                  label: 'D3 Retention',
                  value:
                    summary.pilot.d3_retention.pct === null
                      ? '—'
                      : `${summary.pilot.d3_retention.pct}%`,
                  sub:
                    summary.pilot.d3_retention.eligible === 0
                      ? '0 eligible (need ≥3d age)'
                      : `${summary.pilot.d3_retention.retained}/${summary.pilot.d3_retention.eligible} · Target ≥30%`,
                  ok: (summary.pilot.d3_retention.pct ?? 0) >= 30,
                },
                {
                  label: 'D7 Retention',
                  value:
                    summary.pilot.d7_retention.pct === null
                      ? '—'
                      : `${summary.pilot.d7_retention.pct}%`,
                  sub:
                    summary.pilot.d7_retention.eligible === 0
                      ? '0 eligible (need ≥7d age)'
                      : `${summary.pilot.d7_retention.retained}/${summary.pilot.d7_retention.eligible} · Target ≥20%`,
                  ok: (summary.pilot.d7_retention.pct ?? 0) >= 20,
                },
              ].map((m) => (
                <div
                  key={m.label}
                  className="p-3 rounded-xl border"
                  style={{
                    background: 'var(--surface-1)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                    {m.label}
                  </div>
                  <div
                    className="text-xl font-bold mt-1 tabular-nums"
                    style={{ color: m.value === '—' ? 'var(--text-3)' : m.ok ? 'var(--color-success)' : 'var(--text-1)' }}
                  >
                    {m.value}
                  </div>
                  <div className="text-[10px] mt-0.5" style={{ color: 'var(--text-3)' }}>
                    {m.sub}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Search & Cohort Stage Filter */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-3)' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by student name, email, or target exam..."
              className="input-premium pl-11 text-base sm:text-sm"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {[
              { id: 'all' as const, label: `All (${users.length})` },
              {
                id: 'active' as const,
                label: `Activated (${summary?.pilot?.activated_users ?? users.filter((u) => u.sessions_count > 0).length})`,
              },
              {
                id: 'followup' as const,
                label: `Needs Follow-Up (${summary?.pilot?.needs_followup_count ?? users.filter((u) => u.needs_followup).length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStageFilter(tab.id)}
                className="px-3 py-2 rounded-xl text-xs font-semibold border transition-colors"
                style={{
                  background: stageFilter === tab.id ? 'var(--accent)' : 'var(--surface-2)',
                  borderColor: stageFilter === tab.id ? 'var(--accent)' : 'var(--border-default)',
                  color: stageFilter === tab.id ? '#fff' : 'var(--text-2)',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Users List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 rounded-2xl skeleton" />
            ))}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="card p-10 text-center text-sm" style={{ color: 'var(--text-3)' }}>
            No user records found.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredUsers.map((u) => (
              <div
                key={u.id}
                className="card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-base truncate">{u.full_name}</span>
                    {u.target_exam && <span className="badge uppercase">{u.target_exam}</span>}
                    {u.daily_target && <span className="badge">{u.daily_target}h/day goal</span>}
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                      style={{
                        background: u.onboarded ? 'rgba(5,150,105,0.1)' : 'var(--surface-4)',
                        color: u.onboarded ? 'var(--color-success)' : 'var(--text-3)',
                      }}
                    >
                      {u.onboarded && <CheckCircle2 size={11} />}
                      {u.pilot_stage || (u.onboarded ? 'Onboarded' : 'Pending')}
                    </span>
                    {u.needs_followup && (
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{
                          background: 'rgba(217,119,6,0.12)',
                          color: 'var(--color-warning)',
                        }}
                      >
                        Follow-up
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono truncate" style={{ color: 'var(--text-2)' }}>
                    {u.email}
                    {u.email_confirmed === false && (
                      <span className="ml-2 text-amber-500 font-sans font-semibold">(Unverified)</span>
                    )}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>
                    Last sign in: <strong>{formatRelativeTime(u.last_login_at)}</strong>
                    {u.created_at && ` · Joined ${new Date(u.created_at).toLocaleDateString('en-IN')}`}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs shrink-0">
                  <span className="flex items-center gap-1 font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                    <Zap size={13} /> {u.xp} XP (Lv {u.level})
                  </span>
                  <span className="flex items-center gap-1 font-semibold tabular-nums" style={{ color: 'var(--color-warning)' }}>
                    <Flame size={13} /> {u.current_streak}d (best {u.longest_streak}d)
                  </span>
                  <span className="flex items-center gap-1 font-medium tabular-nums" style={{ color: 'var(--text-2)' }}>
                    <Clock size={13} /> {formatStudyTime(u.study_minutes)} ({u.sessions_count} sessions)
                  </span>
                  <span className="flex items-center gap-1 font-medium tabular-nums" style={{ color: 'var(--text-2)' }}>
                    <ListTodo size={13} /> {u.tasks_completed}/{u.tasks_total} tasks
                  </span>
                  <span className="flex items-center gap-1 font-medium tabular-nums" style={{ color: 'var(--text-2)' }}>
                    <BookMarked size={13} /> {u.mistakes_count} mistakes
                  </span>
                  <span className="flex items-center gap-1 font-medium tabular-nums" style={{ color: 'var(--text-2)' }}>
                    <CalendarCheck size={13} /> {u.subjects_tracked} subjects
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
        </>
        )}
      </div>
    </div>
  );
}
