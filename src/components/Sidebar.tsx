'use client';

import { motion } from 'framer-motion';
import { LayoutDashboard, Timer, Calendar, BarChart3, MessageSquare, Target, User, Trophy, CalendarCheck, BookMarked, Swords, Sun, Moon } from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';
import { useThemeStore } from '@/store/useThemeStore';
import { useEffect } from 'react';

export type PageId = 'dashboard' | 'timer' | 'duel' | 'planner' | 'insights' | 'tutor' | 'focus' | 'leaderboard' | 'attendance' | 'mistake_book' | 'profile';

interface SidebarProps {
  currentPage: PageId;
  setCurrentPage: (page: PageId) => void;
}

export default function Sidebar({ currentPage, setCurrentPage }: SidebarProps) {
  const navItems = [
    { id: 'dashboard',    icon: LayoutDashboard, label: 'Dashboard' },
    { id: 'timer',        icon: Timer,            label: 'Timer' },
    { id: 'duel',         icon: Swords,           label: 'Focus Duel' },
    { id: 'planner',      icon: Calendar,         label: 'Planner' },
    { id: 'mistake_book', icon: BookMarked,        label: 'Error Matrix' },
    { id: 'leaderboard',  icon: Trophy,           label: 'Leaderboard' },
    { id: 'attendance',   icon: CalendarCheck,    label: 'Attendance' },
    { id: 'insights',     icon: BarChart3,        label: 'Insights' },
    { id: 'tutor',        icon: MessageSquare,    label: 'AI Tutor' },
    { id: 'focus',        icon: Target,           label: 'Focus Mode' },
  ];

  const { isActive, timeLeft } = useTimerStore();
  const { theme, toggleTheme, _load } = useThemeStore();

  // Load saved theme on first render
  useEffect(() => {
    _load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // NOTE: tick interval is owned by StudyTimer — Sidebar only reads timeLeft for the mini display

  const formatMiniTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const isLight = theme === 'light';

  return (
    <div
      className="fixed bottom-0 left-0 w-full h-[72px] md:top-0 md:h-full md:w-[72px] border-t md:border-t-0 md:border-r flex flex-row md:flex-col items-center py-2 md:py-6 z-50 justify-between md:justify-start"
      style={{
        background: 'var(--surface-1)',
        borderColor: 'var(--border-default)',
      }}
    >
      {/* Logo */}
      <div
        className="hidden md:flex w-10 h-10 rounded-xl items-center justify-center mb-8 shadow-sm relative flex-shrink-0"
        style={{ background: 'var(--accent)' }}
      >
        <span className="text-white font-bold text-xl">W</span>
        {isActive && currentPage !== 'timer' && (
          <div
            className="absolute -bottom-2 -right-2 text-white text-[9px] font-bold px-1 rounded-sm shadow-sm"
            style={{ background: 'var(--accent-light)' }}
          >
            {formatMiniTime(timeLeft)}
          </div>
        )}
      </div>

      {/* Nav Items */}
      <nav className="flex-1 flex flex-row md:flex-col justify-start gap-1 md:gap-3 w-full px-2 md:px-3 overflow-x-auto md:overflow-visible no-scrollbar">
        {navItems.map((item) => (
          <div key={item.id} className="relative group flex justify-center">
            <button
              onClick={() => setCurrentPage(item.id as PageId)}
              className="p-2 md:p-3 rounded-xl transition-all duration-200 relative z-10 flex flex-col md:block items-center"
              style={{ color: currentPage === item.id ? 'var(--text-1)' : 'var(--text-3)' }}
            >
              <item.icon size={20} className="md:w-5 md:h-5" strokeWidth={currentPage === item.id ? 2.5 : 2} />
              {currentPage === item.id && (
                <motion.div
                  layoutId="active-pill"
                  className="absolute inset-0 rounded-xl -z-10"
                  style={{
                    background: 'var(--surface-3)',
                    border: '1px solid var(--border-default)',
                  }}
                  transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                />
              )}
            </button>
            {/* Desktop tooltip */}
            <div
              className="hidden md:block absolute left-16 text-xs font-medium px-2.5 py-1 rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-opacity border z-50 shadow-sm"
              style={{
                background: 'var(--surface-3)',
                color: 'var(--text-1)',
                borderColor: 'var(--border-default)',
              }}
            >
              {item.label}
            </div>
          </div>
        ))}

        {/* Profile */}
        <div className="relative group flex justify-center md:mt-auto">
          <button
            onClick={() => setCurrentPage('profile')}
            className="p-2 md:p-3 rounded-xl transition-all duration-200 relative z-10 flex flex-col md:block items-center"
            style={{ color: currentPage === 'profile' ? 'var(--text-1)' : 'var(--text-3)' }}
          >
            <User size={20} className="md:w-5 md:h-5" strokeWidth={currentPage === 'profile' ? 2.5 : 2} />
            {currentPage === 'profile' && (
              <motion.div
                layoutId="active-pill"
                className="absolute inset-0 rounded-xl -z-10"
                style={{
                  background: 'var(--surface-3)',
                  border: '1px solid var(--border-default)',
                }}
                transition={{ type: 'spring', stiffness: 350, damping: 25 }}
              />
            )}
          </button>
          <div
            className="hidden md:block absolute left-16 text-xs font-medium px-2.5 py-1 rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-opacity border z-50 shadow-sm"
            style={{ background: 'var(--surface-3)', color: 'var(--text-1)', borderColor: 'var(--border-default)' }}
          >
            Profile
          </div>
        </div>
      </nav>

      {/* ── THEME TOGGLE ── */}
      <div className="hidden md:flex flex-col items-center pb-2 mt-4">
        <button
          onClick={toggleTheme}
          title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          className="relative w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 group"
          style={{
            background: 'var(--surface-3)',
            border: '1px solid var(--border-default)',
            color: isLight ? '#f59e0b' : 'var(--text-2)',
          }}
        >
          <motion.div
            key={theme}
            initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            {isLight ? <Sun size={16} /> : <Moon size={16} />}
          </motion.div>
          {/* Tooltip */}
          <div
            className="absolute left-14 text-xs font-medium px-2.5 py-1 rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-opacity border z-50 shadow-sm"
            style={{ background: 'var(--surface-3)', color: 'var(--text-1)', borderColor: 'var(--border-default)' }}
          >
            {isLight ? 'Light Mode' : 'Dark Mode'}
          </div>
        </button>
      </div>

      {/* Mobile theme toggle — bottom nav slot */}
      <button
        onClick={toggleTheme}
        className="flex md:hidden p-2 rounded-xl transition-all duration-300 flex-shrink-0 mr-2"
        style={{
          color: isLight ? '#e11d48' : '#a78bfa',
          background: isLight ? 'rgba(225,29,72,0.08)' : 'rgba(255,255,255,0.05)',
        }}
      >
        <motion.div
          key={`mob-${theme}`}
          initial={{ rotate: -90, opacity: 0 }}
          animate={{ rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        >
          {isLight ? <Sun size={22} /> : <Moon size={22} />}
        </motion.div>
      </button>
    </div>
  );
}
