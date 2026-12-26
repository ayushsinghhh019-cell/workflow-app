'use client';

import { motion } from 'framer-motion';
import {
  LayoutDashboard, Timer, Calendar, BarChart3, Sparkles,
  Target, User, Trophy, CalendarCheck, BookMarked, Swords, Sun, Moon, Feather,
} from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';
import { useThemeStore } from '@/store/useThemeStore';
import { useEffect } from 'react';

export type PageId =
  | 'dashboard' | 'timer' | 'duel' | 'yaar' | 'planner' | 'journal' | 'insights'
  | 'tutor' | 'focus' | 'leaderboard' | 'attendance' | 'mistake_book' | 'profile';

interface SidebarProps {
  currentPage: PageId;
  setCurrentPage: (page: PageId) => void;
}

const NAV_ITEMS: { id: PageId; icon: React.ElementType; label: string; groupStart?: boolean }[] = [
  { id: 'dashboard',    icon: LayoutDashboard, label: 'Dashboard'   },
  { id: 'timer',        icon: Timer,           label: 'Focus Studio'},
  { id: 'duel',         icon: Swords,          label: 'Study Rooms' },
  { id: 'tutor',        icon: Sparkles,        label: 'Nova'        },
  { id: 'planner',      icon: Calendar,        label: 'Planner',      groupStart: true },
  { id: 'journal',      icon: Feather,         label: 'Journal'     },
  { id: 'mistake_book', icon: BookMarked,      label: 'Mistake Vault'},
  { id: 'leaderboard',  icon: Trophy,          label: 'Leaderboard',  groupStart: true },
  { id: 'attendance',   icon: CalendarCheck,   label: 'Attendance'  },
  { id: 'insights',     icon: BarChart3,       label: 'Insights'    },
  { id: 'focus',        icon: Target,          label: 'Zen Lock'    },
  { id: 'profile',      icon: User,            label: 'Profile'     },
];

function formatMiniTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function Sidebar({ currentPage, setCurrentPage }: SidebarProps) {
  const { isActive, timeLeft } = useTimerStore();
  const { theme, toggleTheme, _load } = useThemeStore();
  const isLight = theme === 'light';

  useEffect(() => { _load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className="fixed bottom-0 left-0 w-full min-h-[66px] md:top-0 md:h-full md:w-[74px] flex flex-row md:flex-col items-center py-1.5 md:py-5 z-50 justify-between md:justify-start border-t md:border-t-0 md:border-r"
      style={{
        background: 'var(--surface-1)',
        borderColor: 'var(--border-default)',
        boxShadow: 'var(--shadow-sm)',
        paddingBottom: 'max(6px, env(safe-area-inset-bottom))',
      }}
    >
      {/* ── Logo ── */}
      <motion.div
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setCurrentPage('dashboard')}
        title="Study Flow AI"
        className="hidden md:flex relative w-10 h-10 rounded-2xl items-center justify-center mb-5 shadow-md flex-shrink-0 cursor-pointer overflow-hidden border"
        style={{ background: '#13161E', borderColor: 'var(--border-default)' }}
      >
        <img
          src="/logo.png"
          alt="Study Flow AI"
          className="w-full h-full object-cover"
        />
        {isActive && currentPage !== 'timer' && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute -bottom-2 -right-1 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full shadow"
            style={{ background: 'var(--color-success)', fontSize: 8 }}
          >
            {formatMiniTime(timeLeft)}
          </motion.div>
        )}
      </motion.div>

      {/* ── Nav Items ── */}
      <nav className="flex-1 flex flex-row md:flex-col justify-start gap-0.5 md:gap-1 w-full px-2 md:px-2.5 overflow-x-auto md:overflow-visible no-scrollbar">
        {NAV_ITEMS.map((item) => {
          const activePage = currentPage === 'yaar' ? 'tutor' : currentPage;
          const isActive2 = activePage === item.id;
          return (
            <div key={item.id} className="relative group flex flex-col items-center">
              {item.groupStart && (
                <div
                  className="hidden md:block w-6 h-px my-1.5"
                  style={{ background: 'var(--border-default)' }}
                />
              )}
              <motion.button
                onClick={() => setCurrentPage(item.id)}
                whileTap={{ scale: 0.9 }}
                className="relative p-2.5 md:p-2.5 rounded-xl transition-colors duration-150 flex items-center justify-center"
                style={{ color: isActive2 ? 'var(--accent)' : 'var(--text-3)' }}
              >
                {isActive2 && (
                  <motion.div
                    layoutId="active-nav-pill"
                    className="absolute inset-0 rounded-xl"
                    style={{
                      background: 'var(--accent-subtle)',
                      border: '1px solid var(--border-default)',
                    }}
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  />
                )}
                {isActive2 && (
                  <span
                    className="hidden md:block absolute -left-2.5 top-2 bottom-2 w-[3px] rounded-r-full"
                    style={{ background: 'var(--accent)' }}
                  />
                )}
                <item.icon
                  size={19}
                  strokeWidth={isActive2 ? 2.3 : 1.75}
                  className="relative z-10"
                />
              </motion.button>

              {/* Tooltip — desktop only */}
              <div
                className="hidden md:block absolute left-14 top-1/2 -translate-y-1/2 text-xs font-semibold px-3 py-1.5 rounded-xl opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-all duration-150 border z-50"
                style={{
                  background: 'var(--surface-2)',
                  color: 'var(--text-1)',
                  borderColor: 'var(--border-default)',
                  boxShadow: 'var(--shadow-md)',
                }}
              >
                {item.label}
              </div>
            </div>
          );
        })}
      </nav>

      {/* ── Theme Toggle — Desktop ── */}
      <div className="hidden md:flex flex-col items-center pb-2 mt-2">
        <div className="relative group">
          <motion.button
            onClick={toggleTheme}
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.9 }}
            title={isLight ? 'Switch to Dark' : 'Switch to Light'}
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{
              background: 'var(--surface-3)',
              border: '1px solid var(--border-default)',
              color: isLight ? '#f59e0b' : '#a5b4fc',
            }}
          >
            <motion.div
              key={theme}
              initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
              animate={{ rotate: 0,  opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            >
              {isLight ? <Sun size={15} /> : <Moon size={15} />}
            </motion.div>
          </motion.button>
          <div
            className="absolute left-14 text-xs font-semibold px-2.5 py-1.5 rounded-xl opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-all duration-150 border z-50 shadow-md"
            style={{
              background: 'var(--surface-2)',
              color: 'var(--text-1)',
              borderColor: 'var(--border-default)',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            {isLight ? 'Light Mode' : 'Dark Mode'}
          </div>
        </div>
      </div>

      {/* ── Theme Toggle — Mobile ── */}
      <motion.button
        onClick={toggleTheme}
        whileTap={{ scale: 0.9 }}
        className="flex md:hidden p-2.5 rounded-xl flex-shrink-0 mr-1"
        style={{ color: isLight ? '#f59e0b' : '#a5b4fc', background: 'var(--surface-3)' }}
      >
        <motion.div
          key={`mob-${theme}`}
          initial={{ rotate: -90, opacity: 0 }}
          animate={{ rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        >
          {isLight ? <Sun size={19} /> : <Moon size={19} />}
        </motion.div>
      </motion.button>
    </div>
  );
}
