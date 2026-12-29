'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Timer,
  Calendar,
  BarChart3,
  Sparkles,
  Target,
  User,
  Trophy,
  CalendarCheck,
  BookMarked,
  Swords,
  Sun,
  Moon,
  Feather,
  MoreHorizontal,
  Search,
  X,
  Flame,
  Mic,
  Play,
} from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';
import { useThemeStore } from '@/store/useThemeStore';
import { useStreakStore } from '@/store/useStreakStore';
import { supabase } from '@/lib/supabase';
import FoundersHub from '@/components/FoundersHub';
import UserAvatar, {
  AVATAR_UPDATED_EVENT,
  normalizeAvatarId,
  readStoredAvatarChoice,
} from '@/components/UserAvatar';

export type PageId =
  | 'dashboard'
  | 'timer'
  | 'duel'
  | 'yaar'
  | 'planner'
  | 'journal'
  | 'insights'
  | 'tutor'
  | 'focus'
  | 'leaderboard'
  | 'attendance'
  | 'mistake_book'
  | 'profile';

export type NavVisibility = 'visible' | 'soft-fade' | 'hidden';

interface SidebarProps {
  currentPage: PageId;
  setCurrentPage: (page: PageId) => void;
  navVisibility?: NavVisibility;
}

interface NavEntry {
  id: PageId;
  icon: React.ElementType;
  label: string;
  shortLabel: string;
  hint: string;
}

const ALL_PAGES: NavEntry[] = [
  { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard', shortLabel: 'Home', hint: 'Daily workspace & study overview' },
  { id: 'timer', icon: Timer, label: 'Focus Studio', shortLabel: 'Focus', hint: 'Cozy Rainy Window & deep timer' },
  { id: 'tutor', icon: Sparkles, label: 'Nova AI', shortLabel: 'Nova', hint: 'Chat, Snap & Solve, or Live Voice' },
  { id: 'planner', icon: Calendar, label: 'Planner', shortLabel: 'Planner', hint: 'Daily study blocks & calendar' },
  { id: 'mistake_book', icon: BookMarked, label: 'Mistake Vault', shortLabel: 'Vault', hint: 'Spaced repetition error tracker' },
  { id: 'journal', icon: Feather, label: 'Journal', shortLabel: 'Journal', hint: 'Distraction-free thoughts & logs' },
  { id: 'duel', icon: Swords, label: 'Study Rooms', shortLabel: 'Rooms', hint: 'Focus duels & quiet libraries' },
  { id: 'insights', icon: BarChart3, label: 'Insights', shortLabel: 'Insights', hint: 'Weekly hours & subject split' },
  { id: 'attendance', icon: CalendarCheck, label: 'Bunk Meter', shortLabel: 'Bunk', hint: '75% attendance safety shield' },
  { id: 'leaderboard', icon: Trophy, label: 'Leaderboard', shortLabel: 'Ranks', hint: 'Peer focus & XP rankings' },
  { id: 'focus', icon: Target, label: 'Zen Lock', shortLabel: 'Zen', hint: 'Fullscreen lock-in studio' },
  { id: 'profile', icon: User, label: 'Profile & Settings', shortLabel: 'Profile', hint: 'Account, notifications & plans' },
];

const DESKTOP_DOCK_IDS: PageId[] = ['dashboard', 'timer', 'tutor', 'planner', 'mistake_book'];
const MOBILE_DOCK_IDS: PageId[] = ['dashboard', 'timer', 'tutor', 'planner'];

const DESKTOP_MORE_IDS: PageId[] = ['journal', 'duel', 'insights', 'attendance', 'leaderboard', 'focus', 'profile'];
const MOBILE_MORE_IDS: PageId[] = ['mistake_book', 'journal', 'duel', 'insights', 'attendance', 'leaderboard', 'focus', 'profile'];

function formatMiniTime(seconds: number) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function Sidebar({
  currentPage,
  setCurrentPage,
  navVisibility = 'visible',
}: SidebarProps) {
  const { user, isActive, timeLeft, currentStreak: backendStreak, launchFocusTask } = useTimerStore();
  const { currentStreak: localStreak } = useStreakStore();
  const { theme, toggleTheme, _load } = useThemeStore();

  const [moreOpen, setMoreOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdSelectedIndex, setCmdSelectedIndex] = useState(0);
  const [avatarChoice, setAvatarChoice] = useState<string>('monogram');

  const isLight = theme === 'light';
  const streak = Math.max(backendStreak || 0, localStreak || 0);
  const activePage = currentPage === 'yaar' ? 'tutor' : currentPage;

  useEffect(() => {
    _load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setAvatarChoice(readStoredAvatarChoice(user));
    if (user && !user.id.startsWith('guest-')) {
      supabase
        .from('user_profiles')
        .select('avatar_url')
        .eq('id', user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.avatar_url) {
            setAvatarChoice(normalizeAvatarId(data.avatar_url));
          }
        }, () => {});
    }
    const onAvatarChange = (e: Event) => {
      const next = (e as CustomEvent<string>).detail;
      if (typeof next === 'string') setAvatarChoice(normalizeAvatarId(next));
    };
    window.addEventListener(AVATAR_UPDATED_EVENT, onAvatarChange);
    return () => window.removeEventListener(AVATAR_UPDATED_EVENT, onAvatarChange);
  }, [user]);

  // Close overlays cleanly when switching views or entering immersive hide
  useEffect(() => {
    if (navVisibility === 'hidden') {
      setMoreOpen(false);
    }
  }, [navVisibility]);

  useEffect(() => {
    setMoreOpen(false);
  }, [currentPage]);

  // Global Cmd/Ctrl + K Quick Jump shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMoreOpen(false);
        setCmdOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setMoreOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const userInitial = useMemo(() => {
    if (typeof window !== 'undefined') {
      const scoped = user?.id ? localStorage.getItem(`workflow_name_${user.id}`) : null;
      const saved = scoped || localStorage.getItem('workflow_name');
      if (saved?.trim()) return saved.trim()[0].toUpperCase();
    }
    const metaName = user?.user_metadata?.full_name || user?.email || 'A';
    return String(metaName).trim()[0]?.toUpperCase() || 'A';
  }, [user]);

  const filteredPages = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return ALL_PAGES;
    return ALL_PAGES.filter(
      (p) => p.label.toLowerCase().includes(q) || p.hint.toLowerCase().includes(q),
    );
  }, [cmdQuery]);

  useEffect(() => {
    setCmdSelectedIndex(0);
  }, [cmdQuery, cmdOpen]);

  const navigateTo = (id: PageId) => {
    setMoreOpen(false);
    setCmdOpen(false);
    setCmdQuery('');
    setCurrentPage(id);
  };

  const chromeVisibilityClass =
    navVisibility === 'hidden'
      ? 'opacity-0 pointer-events-none'
      : navVisibility === 'soft-fade'
      ? 'opacity-25 hover:opacity-100 focus-within:opacity-100'
      : 'opacity-100';

  const topTranslateClass = navVisibility === 'hidden' ? '-translate-y-full' : 'translate-y-0';
  const dockTranslateClass = navVisibility === 'hidden' ? 'translate-y-24' : 'translate-y-0';

  const desktopMoreActive = DESKTOP_MORE_IDS.includes(activePage);
  const mobileMoreActive = MOBILE_MORE_IDS.includes(activePage);

  return (
    <>
      {/* ── MINIMAL TOP UTILITY BAR ── */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 px-3 sm:px-6 pt-2.5 sm:pt-3 transition-all duration-500 ${chromeVisibilityClass} ${topTranslateClass}`}
      >
        <div
          className="atelier-chrome max-w-[1080px] mx-auto h-12 px-3 sm:px-4 rounded-2xl border flex items-center justify-between gap-2"
        >
          {/* Left: Brand + Live Running Timer Pill */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigateTo('dashboard')}
              className="flex items-center gap-2.5 group text-left"
              title="Go to Dashboard"
            >
              <div
                className="w-8 h-8 rounded-xl overflow-hidden border shrink-0 shadow-sm transition-transform group-hover:scale-105"
                style={{ background: '#13161E', borderColor: 'var(--border-default)' }}
              >
                <img src="/logo.png" alt="Study Flow AI" className="w-full h-full object-cover" />
              </div>
              <span
                className="font-display text-sm sm:text-base font-bold tracking-tight truncate"
                style={{ color: 'var(--text-1)' }}
              >
                Study Flow AI
              </span>
            </button>

            {isActive && activePage !== 'timer' && activePage !== 'focus' && (
              <button
                type="button"
                onClick={() => navigateTo('timer')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold font-mono-stat border transition-colors"
                style={{
                  background: 'rgba(16, 185, 129, 0.12)',
                  borderColor: 'rgba(16, 185, 129, 0.28)',
                  color: 'var(--color-success)',
                }}
                title="Return to active Focus Studio session"
              >
                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'var(--color-success)' }} />
                {formatMiniTime(timeLeft)}
              </button>
            )}
          </div>

          {/* Right: Cmd+K Quick Jump + Streak + Theme + Founder Menu + Avatar */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                setCmdOpen(true);
              }}
              className="h-8 px-2.5 sm:px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors hover:border-[var(--accent)]"
              style={{
                background: 'var(--surface-1)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-2)',
              }}
              aria-label="Quick jump search"
              title="Quick Jump (Ctrl+K)"
            >
              <Search size={13} />
              <span className="hidden sm:inline">Search or Jump</span>
              <kbd
                className="hidden md:inline-block px-1.5 py-0.5 rounded text-[10px] font-mono-stat border"
                style={{
                  background: 'var(--surface-3)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-3)',
                }}
              >
                ⌘K
              </kbd>
            </button>

            <div
              className="hidden xs:inline-flex sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-xl border text-xs font-bold font-mono-stat"
              style={{
                background: streak > 0 ? 'rgba(217,119,6,0.10)' : 'var(--surface-1)',
                borderColor: streak > 0 ? 'rgba(217,119,6,0.28)' : 'var(--border-default)',
                color: streak > 0 ? 'var(--color-warning)' : 'var(--text-2)',
              }}
              title="Daily study streak"
            >
              <Flame size={13} />
              <span>{streak}d</span>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              title={isLight ? 'Switch to Midnight Obsidian' : 'Switch to Light Ivory'}
              aria-label="Toggle color theme"
              className="w-8 h-8 rounded-xl border flex items-center justify-center transition-colors hover:border-[var(--accent)]"
              style={{
                background: 'var(--surface-1)',
                borderColor: 'var(--border-default)',
                color: isLight ? '#d97706' : '#a5b4fc',
              }}
            >
              {isLight ? <Sun size={14} /> : <Moon size={14} />}
            </button>

            <FoundersHub inline setCurrentPage={setCurrentPage} />

            <button
              type="button"
              onClick={() => navigateTo('profile')}
              title="Profile & Settings — Pick Avatar"
              aria-label="Open Profile"
              className="rounded-full transition-transform hover:scale-105 focus:outline-none"
            >
              <UserAvatar avatarChoice={avatarChoice} name={userInitial} sizePx={32} roundedClass="rounded-full" />
            </button>
          </div>
        </div>
      </header>

      {/* ── CENTERED FLOATING BOTTOM DOCK (DESKTOP & MOBILE) ── */}
      <nav
        aria-label="Primary navigation"
        className={`fixed left-0 right-0 z-50 flex justify-center px-3 transition-all duration-500 ${chromeVisibilityClass} ${dockTranslateClass}`}
        style={{ bottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <div
          className="atelier-chrome relative flex items-center gap-1 sm:gap-1.5 px-2 py-1.5 rounded-2xl border max-w-full"
        >
          {/* Desktop Dock Items (5 core routes) */}
          <div className="hidden md:flex items-center gap-1">
            {DESKTOP_DOCK_IDS.map((id) => {
              const item = ALL_PAGES.find((p) => p.id === id)!;
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className="relative px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                  style={{
                    color: active ? '#ffffff' : 'var(--text-2)',
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="floating-dock-active-desktop"
                      className="absolute inset-0 rounded-xl shadow-sm"
                      style={{ background: 'var(--accent)' }}
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <item.icon size={15} className="relative z-10" strokeWidth={active ? 2.2 : 1.85} />
                  <span className="relative z-10">{item.shortLabel}</span>
                </button>
              );
            })}

            <div className="w-px h-5 mx-0.5" style={{ background: 'var(--border-default)' }} />

            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className="relative px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              style={{
                background: moreOpen || desktopMoreActive ? 'var(--accent-subtle)' : 'transparent',
                color: moreOpen || desktopMoreActive ? 'var(--accent)' : 'var(--text-2)',
              }}
              aria-expanded={moreOpen}
            >
              <MoreHorizontal size={15} />
              <span>More</span>
            </button>
          </div>

          {/* Mobile Dock Items (4 core + More sheet, crisp thumb labels) */}
          <div className="flex md:hidden items-center gap-0.5">
            {MOBILE_DOCK_IDS.map((id) => {
              const item = ALL_PAGES.find((p) => p.id === id)!;
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className="relative px-3 py-1.5 rounded-xl flex flex-col items-center justify-center min-w-[58px] transition-colors"
                  style={{ color: active ? '#ffffff' : 'var(--text-2)' }}
                >
                  {active && (
                    <motion.span
                      layoutId="floating-dock-active-mobile"
                      className="absolute inset-0 rounded-xl shadow-sm"
                      style={{ background: 'var(--accent)' }}
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <item.icon size={16} className="relative z-10" strokeWidth={active ? 2.2 : 1.8} />
                  <span className="relative z-10 text-[10px] font-semibold mt-0.5">{item.shortLabel}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className="px-3 py-1.5 rounded-xl flex flex-col items-center justify-center min-w-[58px] transition-colors"
              style={{
                background: moreOpen || mobileMoreActive ? 'var(--accent-subtle)' : 'transparent',
                color: moreOpen || mobileMoreActive ? 'var(--accent)' : 'var(--text-2)',
              }}
              aria-expanded={moreOpen}
            >
              <MoreHorizontal size={16} />
              <span className="text-[10px] font-semibold mt-0.5">More</span>
            </button>
          </div>
        </div>
      </nav>

      {/* ── MORE TOOLS SHEET / POPOVER ── */}
      <AnimatePresence>
        {moreOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              style={{ background: 'rgba(8, 9, 16, 0.25)' }}
              onClick={() => setMoreOpen(false)}
            />
            <div
              className="fixed inset-x-0 z-50 flex justify-center px-3 pointer-events-none"
              style={{ bottom: 'calc(78px + env(safe-area-inset-bottom))' }}
            >
              <motion.div
                initial={{ opacity: 0, y: 14, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 14, scale: 0.97 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto w-full max-w-[390px] rounded-3xl border p-4"
                style={{
                  background: 'var(--surface-2)',
                  borderColor: 'var(--border-default)',
                  boxShadow: 'var(--shadow-xl)',
                }}
              >
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span className="section-eyebrow">All Study Tools</span>
                  <button
                    type="button"
                    onClick={() => setMoreOpen(false)}
                    className="p-1 rounded-lg"
                    style={{ color: 'var(--text-3)' }}
                    aria-label="Close tools menu"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {ALL_PAGES.filter((p) => (typeof window !== 'undefined' && window.innerWidth < 768 ? MOBILE_MORE_IDS : DESKTOP_MORE_IDS).includes(p.id)).map((tool) => {
                    const active = activePage === tool.id;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => navigateTo(tool.id)}
                        className="p-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition-colors hover:border-[var(--accent)]"
                        style={{
                          background: active ? 'var(--accent-subtle)' : 'var(--surface-1)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent)' : 'var(--text-1)',
                        }}
                      >
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                          style={{
                            background: active ? 'var(--accent)' : 'var(--surface-3)',
                            color: active ? '#fff' : 'var(--text-2)',
                          }}
                        >
                          <tool.icon size={15} />
                        </div>
                        <span className="text-xs font-semibold truncate">{tool.label}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>

      {/* ── CMD+K QUICK JUMP PALETTE ── */}
      <AnimatePresence>
        {cmdOpen && (
          <div
            className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4"
            style={{ background: 'rgba(8, 9, 16, 0.55)', backdropFilter: 'blur(6px)' }}
            onClick={() => setCmdOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -10 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border overflow-hidden"
              style={{
                background: 'var(--surface-1)',
                borderColor: 'var(--border-default)',
                boxShadow: 'var(--shadow-xl)',
              }}
            >
              <div className="flex items-center gap-2.5 px-4 py-3 border-b" style={{ borderColor: 'var(--border-default)' }}>
                <Search size={16} style={{ color: 'var(--accent)' }} />
                <input
                  type="text"
                  autoFocus
                  value={cmdQuery}
                  onChange={(e) => setCmdQuery(e.target.value)}
                  placeholder="Jump to Focus, Nova, Mistake Vault, Planner..."
                  className="flex-1 bg-transparent outline-none text-sm"
                  style={{ color: 'var(--text-1)' }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' && filteredPages.length > 0) {
                      e.preventDefault();
                      setCmdSelectedIndex((idx) => (idx + 1) % filteredPages.length);
                    } else if (e.key === 'ArrowUp' && filteredPages.length > 0) {
                      e.preventDefault();
                      setCmdSelectedIndex((idx) => (idx - 1 + filteredPages.length) % filteredPages.length);
                    } else if (e.key === 'Enter' && filteredPages.length > 0) {
                      e.preventDefault();
                      const picked = filteredPages[cmdSelectedIndex] || filteredPages[0];
                      if (picked) navigateTo(picked.id);
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => setCmdOpen(false)}
                  className="p-1 rounded-lg"
                  style={{ color: 'var(--text-3)' }}
                  aria-label="Close quick jump"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="p-2.5 max-h-[55vh] overflow-y-auto custom-scrollbar space-y-1">
                {!cmdQuery.trim() && (
                  <div className="grid grid-cols-2 gap-1.5 pb-2 mb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <button
                      type="button"
                      onClick={() => {
                        launchFocusTask({ title: 'Deep Work Block', minutes: 25 });
                        navigateTo('timer');
                      }}
                      className="p-2.5 rounded-xl text-left text-xs font-bold flex items-center gap-2"
                      style={{ background: 'var(--accent)', color: '#fff' }}
                    >
                      <Play size={13} fill="currentColor" /> Start 25m Focus
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('yaar')}
                      className="p-2.5 rounded-xl text-left text-xs font-bold border flex items-center gap-2"
                      style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)', color: 'var(--text-1)' }}
                    >
                      <Mic size={13} style={{ color: 'var(--accent)' }} /> Nova Live Voice
                    </button>
                  </div>
                )}

                {filteredPages.map((p, idx) => {
                  const isHighlighted = idx === cmdSelectedIndex;
                  return (
                  <button
                    key={p.id}
                    type="button"
                    onMouseEnter={() => setCmdSelectedIndex(idx)}
                    onClick={() => navigateTo(p.id)}
                    className="w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-3 transition-colors"
                    style={{
                      background: isHighlighted ? 'var(--surface-3)' : 'transparent',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <p.icon size={15} style={{ color: activePage === p.id || isHighlighted ? 'var(--accent)' : 'var(--text-2)' }} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-1)' }}>
                          {p.label}
                        </div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--text-3)' }}>
                          {p.hint}
                        </div>
                      </div>
                    </div>
                    {activePage === p.id && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
                        Here
                      </span>
                    )}
                  </button>
                  );
                })}

                {filteredPages.length === 0 && (
                  <div className="py-6 text-center text-xs" style={{ color: 'var(--text-3)' }}>
                    No matching study tools found.
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
