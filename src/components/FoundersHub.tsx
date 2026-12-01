'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PageId } from '@/components/Sidebar';
import { supabase } from '@/lib/supabase';
import { useTimerStore } from '@/store/useTimerStore';
import {
  X,
  Sparkles,
  ExternalLink,
  Twitter,
  Linkedin,
  Instagram,
  Mail,
  Target,
  CalendarCheck,
  BookMarked,
  BarChart3,
  Trophy,
  Calendar,
  Zap,
  Copy,
  Check,
  Rocket,
  Users,
  RefreshCw,
  Download,
  Search,
  Clock,
  Flame,
  ShieldAlert,
} from 'lucide-react';

interface FoundersHubProps {
  setCurrentPage: (page: PageId) => void;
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
  tasks_total: number;
  tasks_completed: number;
  mistakes_count: number;
  subjects_tracked: number;
  last_login_at: string | null;
  created_at: string | null;
  email_confirmed: boolean | null;
}

interface AdminSummary {
  total_users: number;
  onboarded_users: number;
  active_last_7d: number;
  total_study_minutes: number;
  total_sessions: number;
  total_xp: number;
}

const FOUNDER_EMAILS = [
  'ayushraj.builds@gmail.com',
  'ayushsinghhh019@gmail.com',
  ...(process.env.NEXT_PUBLIC_FOUNDER_EMAIL
    ? process.env.NEXT_PUBLIC_FOUNDER_EMAIL.split(',').map((e) => e.trim().toLowerCase())
    : []),
];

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
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function formatStudyTime(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default function FoundersHub({ setCurrentPage }: FoundersHubProps) {
  const user = useTimerStore((s) => s.user);
  const isFounder = Boolean(user?.email && FOUNDER_EMAILS.includes(user.email.toLowerCase()));

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'diary' | 'connect' | 'launcher' | 'pitch' | 'admin'>('diary');
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Admin analytics state
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [hasServiceRole, setHasServiceRole] = useState(true);
  const [adminSummary, setAdminSummary] = useState<AdminSummary | null>(null);
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const handleCopyEmail = () => {
    navigator.clipboard.writeText('ayushraj.builds@gmail.com');
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  };

  const handleLaunchFeature = (pageId: PageId) => {
    setCurrentPage(pageId);
    setIsOpen(false);
  };

  const fetchAdminData = useCallback(async () => {
    setAdminLoading(true);
    setAdminError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) {
        setAdminError('Please sign in first to access backend user analytics.');
        setAdminLoading(false);
        return;
      }

      const res = await fetch('/api/admin/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await res.json();

      if (!res.ok) {
        setAdminError(payload.error || 'Could not load backend analytics.');
        setAdminLoading(false);
        return;
      }

      setHasServiceRole(Boolean(payload.hasServiceRole));
      setAdminSummary(payload.summary || null);
      setAdminUsers(payload.users || []);
    } catch (err: any) {
      setAdminError(err?.message || 'Network error while fetching backend stats.');
    } finally {
      setAdminLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && activeTab === 'admin') {
      fetchAdminData();
    }
  }, [isOpen, activeTab, fetchAdminData]);

  const exportCsv = () => {
    if (adminUsers.length === 0) return;
    const headers = [
      'Name',
      'Email',
      'Exam',
      'Onboarded',
      'XP',
      'Level',
      'Current Streak',
      'Study Minutes',
      'Sessions',
      'Tasks Done',
      'Tasks Total',
      'Mistakes',
      'Last Login',
    ];
    const rows = adminUsers.map((u) => [
      `"${(u.full_name || '').replace(/"/g, '""')}"`,
      `"${(u.email || '').replace(/"/g, '""')}"`,
      u.target_exam || '',
      u.onboarded ? 'Yes' : 'No',
      u.xp,
      u.level,
      u.current_streak,
      u.study_minutes,
      u.sessions_count,
      u.tasks_completed,
      u.tasks_total,
      u.mistakes_count,
      u.last_login_at || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `workflow-users-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredUsers = adminUsers.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      u.full_name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      (u.target_exam || '').toLowerCase().includes(q)
    );
  });

  const tabs: { id: 'diary' | 'connect' | 'launcher' | 'pitch' | 'admin'; label: string }[] = [
    ...(isFounder ? [{ id: 'admin' as const, label: 'Users & Stats 📊' }] : []),
    { id: 'diary', label: "Founder's Diary 📖" },
    { id: 'launcher', label: 'Shortcuts ⚡' },
    { id: 'connect', label: 'Connect 🌐' },
    { id: 'pitch', label: 'Pitch Summary 🚀' },
  ];

  return (
    <>
      {/* Top Header Command Bar Trigger */}
      <div className="fixed top-3.5 right-3.5 md:top-4 md:right-8 z-40 flex items-center gap-2">
        <motion.button
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => {
            if (isFounder && activeTab === 'diary') setActiveTab('admin');
            setIsOpen(true);
          }}
          title={isFounder ? "Founder's Console & Hub" : "Menu & Founder's Hub"}
          aria-label="Open menu"
          className="w-9 h-9 rounded-xl flex items-center justify-center transition-all shadow-sm"
          style={{
            background: 'var(--surface-2)',
            border: '1px solid var(--border-default)',
            color: 'var(--text-1)',
          }}
        >
          <div className="flex flex-col gap-1 items-end justify-center w-4">
            <span className="w-4 h-0.5 rounded-full" style={{ background: 'var(--text-1)' }}></span>
            <span className="w-3 h-0.5 rounded-full" style={{ background: 'var(--text-2)' }}></span>
            <span className="w-4 h-0.5 rounded-full" style={{ background: 'var(--text-1)' }}></span>
          </div>
        </motion.button>
      </div>

      {/* Modal Backdrop & Drawer */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0"
              style={{ background: 'rgba(6, 6, 12, 0.65)', backdropFilter: 'blur(6px)' }}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 16 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="relative w-full max-w-3xl max-h-[90dvh] flex flex-col rounded-3xl overflow-hidden z-10"
              style={{
                background: 'var(--surface-1)',
                border: '1px solid var(--border-default)',
                boxShadow: 'var(--shadow-xl)',
              }}
            >
              {/* Header */}
              <div
                className="p-5 sm:p-6 flex items-start justify-between shrink-0"
                style={{
                  background: 'var(--surface-2)',
                  borderBottom: '1px solid var(--border-default)',
                }}
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-extrabold text-white shrink-0 shadow-sm"
                    style={{ background: 'var(--accent-grad)' }}
                  >
                    AR
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-0.5">
                      <h2 className="text-lg sm:text-xl font-bold" style={{ color: 'var(--text-1)' }}>
                        Ayush Raj
                      </h2>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
                        style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                      >
                        Founder &amp; Builder
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--text-3)' }}>
                      Building Work Flow AI for 30M+ Indian Students
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsOpen(false)}
                  className="p-2 rounded-xl transition-colors"
                  style={{ background: 'var(--surface-3)', color: 'var(--text-2)' }}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Navigation Tabs */}
              <div
                className="flex px-4 sm:px-6 overflow-x-auto no-scrollbar shrink-0"
                style={{
                  background: 'var(--surface-2)',
                  borderBottom: '1px solid var(--border-default)',
                }}
              >
                {tabs.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className="px-3.5 py-3 text-xs font-semibold relative whitespace-nowrap transition-colors"
                      style={{ color: active ? 'var(--accent)' : 'var(--text-3)' }}
                    >
                      {tab.label}
                      {active && (
                        <motion.div
                          layoutId="founderTabUnderline"
                          className="absolute bottom-0 left-0 right-0 h-0.5"
                          style={{ background: 'var(--accent)' }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Content Body */}
              <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar flex-1">
                {/* 0. ADMIN: LIVE USERS & STATS */}
                {activeTab === 'admin' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
                          <Users size={17} style={{ color: 'var(--accent)' }} />
                          Live Signed-In Users &amp; Backend Stats
                        </h3>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>
                          Real-time metrics pulled directly from your Supabase backend.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={fetchAdminData}
                          disabled={adminLoading}
                          className="btn-secondary text-xs"
                          style={{ height: 34, padding: '0 12px' }}
                        >
                          <RefreshCw size={13} className={adminLoading ? 'animate-spin' : ''} />
                          Refresh
                        </button>
                        {adminUsers.length > 0 && (
                          <button
                            onClick={exportCsv}
                            className="btn-primary text-xs"
                            style={{ height: 34, padding: '0 12px' }}
                          >
                            <Download size={13} />
                            Export CSV
                          </button>
                        )}
                      </div>
                    </div>

                    {!hasServiceRole && !adminError && (
                      <div
                        className="p-3.5 rounded-xl text-xs space-y-1"
                        style={{
                          background: 'rgba(217,119,6,0.08)',
                          border: '1px solid rgba(217,119,6,0.25)',
                          color: 'var(--color-warning)',
                        }}
                      >
                        <div className="font-bold flex items-center gap-1.5">
                          <ShieldAlert size={14} /> Limited RLS View (Service Role Key Not Set)
                        </div>
                        <p style={{ color: 'var(--text-2)' }}>
                          Add <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> to <code className="font-mono">.env.local</code> and Vercel Environment Variables to view every student&apos;s private email, signup date, and all session/task counts bypassing RLS.
                        </p>
                      </div>
                    )}

                    {adminError && (
                      <div
                        className="p-4 rounded-xl text-sm"
                        style={{
                          background: 'rgba(220,38,38,0.08)',
                          border: '1px solid rgba(220,38,38,0.2)',
                          color: 'var(--color-danger)',
                        }}
                      >
                        {adminError}
                      </div>
                    )}

                    {/* Summary KPIs */}
                    {adminSummary && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[
                          { label: 'Total Users', value: adminSummary.total_users },
                          { label: 'Active (7d)', value: adminSummary.active_last_7d },
                          { label: 'Onboarded', value: adminSummary.onboarded_users },
                          { label: 'Total Focus', value: formatStudyTime(adminSummary.total_study_minutes) },
                        ].map((k) => (
                          <div
                            key={k.label}
                            className="p-3 rounded-2xl border"
                            style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
                          >
                            <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                              {k.label}
                            </div>
                            <div className="text-xl font-bold mt-1 tabular-nums" style={{ color: 'var(--text-1)' }}>
                              {k.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Search filter */}
                    <div className="relative">
                      <Search
                        size={14}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2"
                        style={{ color: 'var(--text-3)' }}
                      />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by name, email, or exam..."
                        className="input-premium pl-9 text-base sm:text-sm"
                        style={{ height: 40 }}
                      />
                    </div>

                    {/* User List */}
                    {adminLoading ? (
                      <div className="space-y-2.5">
                        {[1, 2, 3].map((i) => (
                          <div key={i} className="h-16 rounded-2xl skeleton" />
                        ))}
                      </div>
                    ) : filteredUsers.length === 0 ? (
                      <div
                        className="p-8 text-center rounded-2xl border text-sm"
                        style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)', color: 'var(--text-3)' }}
                      >
                        No users found matching your filter.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {filteredUsers.map((u) => (
                          <div
                            key={u.id}
                            className="p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-sm truncate" style={{ color: 'var(--text-1)' }}>
                                  {u.full_name}
                                </span>
                                {u.target_exam && (
                                  <span className="badge uppercase">{u.target_exam}</span>
                                )}
                                <span
                                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                                  style={{
                                    background: u.onboarded ? 'rgba(5,150,105,0.1)' : 'var(--surface-4)',
                                    color: u.onboarded ? 'var(--color-success)' : 'var(--text-3)',
                                  }}
                                >
                                  {u.onboarded ? 'Onboarded' : 'Pending'}
                                </span>
                              </div>
                              <div className="text-xs truncate mt-0.5" style={{ color: 'var(--text-3)' }}>
                                {u.email}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
                              <span className="flex items-center gap-1 font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
                                <Zap size={12} /> {u.xp} XP (Lv {u.level})
                              </span>
                              <span className="flex items-center gap-1 font-semibold tabular-nums" style={{ color: 'var(--color-warning)' }}>
                                <Flame size={12} /> {u.current_streak}d
                              </span>
                              <span className="flex items-center gap-1 font-medium tabular-nums" style={{ color: 'var(--text-2)' }}>
                                <Clock size={12} /> {formatStudyTime(u.study_minutes)} ({u.sessions_count}s)
                              </span>
                              <span className="text-[11px] font-medium" style={{ color: 'var(--text-3)' }}>
                                Seen {formatRelativeTime(u.last_login_at)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 1. FOUNDER'S DIARY TAB */}
                {activeTab === 'diary' && (
                  <div className="space-y-5">
                    <div
                      className="p-5 rounded-2xl border"
                      style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
                    >
                      <h3 className="text-base font-bold mb-3 flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
                        <Sparkles size={16} style={{ color: 'var(--accent)' }} /> Why I&apos;m Building Work Flow AI
                      </h3>
                      <div className="text-sm leading-relaxed space-y-3" style={{ color: 'var(--text-2)' }}>
                        <p>
                          &ldquo;Hey! I&apos;m Ayush, a 17-year-old student preparing for JEE. Like millions of students across India, I was stuck between high academic goals and modern digital distractions.&rdquo;
                        </p>
                        <p>
                          Generic tools weren&apos;t built for Indian exam prep—they don&apos;t solve mock test mistake analysis, the 75% attendance anxiety, or staying focused without switching tabs.
                        </p>
                        <p>
                          So I built <strong>Work Flow AI</strong> — a personal operating system designed around real student pain points: Error Matrix, The Bunk Meter, Focus Duel, and Zen Lock.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { label: 'Founder', value: 'Class 12 JEE Aspirant', color: 'var(--color-success)' },
                        { label: 'Market', value: '30M+ Indian Students', color: 'var(--color-info)' },
                        { label: 'Mission', value: 'Turn Time into Progress', color: 'var(--accent)' },
                      ].map((card) => (
                        <div
                          key={card.label}
                          className="p-4 rounded-2xl border text-center"
                          style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
                        >
                          <div className="text-[11px] uppercase tracking-wider font-semibold mb-1" style={{ color: 'var(--text-3)' }}>
                            {card.label}
                          </div>
                          <div className="text-sm font-bold" style={{ color: card.color }}>
                            {card.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. CONNECT & SOCIALS TAB */}
                {activeTab === 'connect' && (
                  <div className="space-y-4">
                    <p className="text-sm" style={{ color: 'var(--text-2)' }}>
                      Follow the build-in-public journey and reach out anytime:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <a
                        href="https://x.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="card-hover p-4 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-black flex items-center justify-center text-white">
                            <Twitter size={18} />
                          </div>
                          <div>
                            <div className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>X (Twitter)</div>
                            <div className="text-xs" style={{ color: 'var(--text-3)' }}>Build in public updates</div>
                          </div>
                        </div>
                        <ExternalLink size={15} style={{ color: 'var(--text-3)' }} />
                      </a>

                      <a
                        href="https://linkedin.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="card-hover p-4 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white">
                            <Linkedin size={18} />
                          </div>
                          <div>
                            <div className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>LinkedIn</div>
                            <div className="text-xs" style={{ color: 'var(--text-3)' }}>Founder profile</div>
                          </div>
                        </div>
                        <ExternalLink size={15} style={{ color: 'var(--text-3)' }} />
                      </a>

                      <a
                        href="https://instagram.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="card-hover p-4 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 flex items-center justify-center text-white">
                            <Instagram size={18} />
                          </div>
                          <div>
                            <div className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>Instagram</div>
                            <div className="text-xs" style={{ color: 'var(--text-3)' }}>Behind the scenes</div>
                          </div>
                        </div>
                        <ExternalLink size={15} style={{ color: 'var(--text-3)' }} />
                      </a>

                      <button
                        onClick={handleCopyEmail}
                        className="card-hover p-4 flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                            style={{ background: 'var(--accent)' }}
                          >
                            <Mail size={18} />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>Email Founder</div>
                            <div className="text-xs font-mono truncate" style={{ color: 'var(--accent)' }}>
                              ayushraj.builds@gmail.com
                            </div>
                          </div>
                        </div>
                        {copiedEmail ? (
                          <Check size={16} style={{ color: 'var(--color-success)' }} />
                        ) : (
                          <Copy size={15} style={{ color: 'var(--text-3)' }} />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* 3. FEATURE SHORTCUTS LAUNCHER */}
                {activeTab === 'launcher' && (
                  <div className="space-y-3">
                    <p className="text-sm" style={{ color: 'var(--text-2)' }}>
                      Jump directly to any module in Work Flow AI:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { id: 'focus', title: 'Focus Mode (Zen Lock)', desc: 'Fullscreen distraction shield', icon: Target, color: '#0284c7' },
                        { id: 'mistake_book', title: 'Error Matrix', desc: 'Spaced repetition & AI rules', icon: BookMarked, color: '#7c3aed' },
                        { id: 'attendance', title: 'The Bunk Meter', desc: '75% attendance calculator', icon: CalendarCheck, color: '#059669' },
                        { id: 'planner', title: 'AI Task Planner', desc: 'Daily study schedule', icon: Calendar, color: '#2563eb' },
                        { id: 'insights', title: 'Study Analytics', desc: 'Weekly focus telemetry', icon: BarChart3, color: '#d97706' },
                        { id: 'leaderboard', title: 'Leaderboard', desc: 'Live XP ranking', icon: Trophy, color: '#e11d48' },
                      ].map((item) => (
                        <button
                          key={item.id}
                          onClick={() => handleLaunchFeature(item.id as PageId)}
                          className="card-hover p-3.5 text-left flex items-center justify-between"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                              style={{ background: `${item.color}15` }}
                            >
                              <item.icon size={18} style={{ color: item.color }} />
                            </div>
                            <div>
                              <div className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>{item.title}</div>
                              <div className="text-xs" style={{ color: 'var(--text-3)' }}>{item.desc}</div>
                            </div>
                          </div>
                          <Zap size={15} style={{ color: 'var(--text-3)' }} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 4. PITCH DECK SUMMARY TAB */}
                {activeTab === 'pitch' && (
                  <div
                    className="p-5 rounded-2xl border space-y-3"
                    style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
                        <Rocket size={17} style={{ color: 'var(--accent)' }} /> Executive Summary
                      </h3>
                      <span className="badge">Pre-Seed</span>
                    </div>
                    <div className="text-sm leading-relaxed space-y-2.5" style={{ color: 'var(--text-2)' }}>
                      <p>
                        <strong>Product:</strong> Work Flow AI is a cognitive performance OS combining deep focus lock-in, AI error analysis, attendance planning, and 1v1 accountability duels.
                      </p>
                      <p>
                        <strong>Market:</strong> 30M+ JEE, NEET, CBSE, and competitive exam students in India.
                      </p>
                      <p>
                        <strong>Business Model:</strong> Freemium B2C (₹199/mo Pro Tier for unlimited AI Insights &amp; Error Matrix scanning).
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div
                className="px-5 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs shrink-0"
                style={{
                  background: 'var(--surface-2)',
                  borderTop: '1px solid var(--border-default)',
                  color: 'var(--text-3)',
                }}
              >
                <span>Work Flow AI • Built by Ayush Raj</span>
                <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                  Turn your time into progress.
                </span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
