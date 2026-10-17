'use client';

import { motion } from 'framer-motion';
import { LayoutDashboard, Timer, Calendar, BarChart3, MessageSquare, Target, User, Trophy, CalendarCheck, BookMarked, Swords } from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';
import { useEffect } from 'react';

export type PageId = 'dashboard' | 'timer' | 'duel' | 'planner' | 'insights' | 'tutor' | 'focus' | 'leaderboard' | 'attendance' | 'mistake_book' | 'profile';

interface SidebarProps {
  currentPage: PageId;
  setCurrentPage: (page: PageId) => void;
}

export default function Sidebar({ currentPage, setCurrentPage }: SidebarProps) {
  const navItems = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { id: 'timer', icon: Timer, label: 'Timer' },
    { id: 'duel', icon: Swords, label: 'Focus Duel' },
    { id: 'planner', icon: Calendar, label: 'Planner' },
    { id: 'mistake_book', icon: BookMarked, label: 'Error Matrix' },
    { id: 'leaderboard', icon: Trophy, label: 'Leaderboard' },
    { id: 'attendance', icon: CalendarCheck, label: 'Attendance' },
    { id: 'insights', icon: BarChart3, label: 'Insights' },
    { id: 'tutor', icon: MessageSquare, label: 'AI Tutor' },
    { id: 'focus', icon: Target, label: 'Focus Mode' },
  ];

  const { isActive, timeLeft, tick } = useTimerStore();

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isActive && timeLeft > 0) {
      interval = setInterval(() => {
        tick();
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isActive, timeLeft, tick]);

  const formatMiniTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed bottom-0 left-0 w-full h-[72px] md:top-0 md:h-full md:w-[72px] bg-dark-900/90 md:bg-white/5 backdrop-blur-2xl border-t md:border-t-0 md:border-r border-white/10 flex flex-row md:flex-col items-center py-2 md:py-6 z-50 justify-between md:justify-start">
      
      {/* Logo - Hidden on mobile, visible on desktop */}
      <div className="hidden md:flex w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-cyan-500 items-center justify-center mb-8 shadow-glow-sm relative">
        <span className="text-white font-bold text-xl">W</span>
        {isActive && currentPage !== 'timer' && (
          <div className="absolute -bottom-2 -right-2 bg-purple-500 text-[9px] font-bold px-1 rounded-sm shadow-glow-sm">
            {formatMiniTime(timeLeft)}
          </div>
        )}
      </div>

      {/* Nav Items Container */}
      <nav className="flex-1 flex flex-row md:flex-col justify-start md:justify-start gap-1 md:gap-4 w-full px-2 md:px-3 overflow-x-auto md:overflow-visible no-scrollbar">
        {navItems.map((item) => (
          <div key={item.id} className="relative group flex justify-center">
            <button
              onClick={() => setCurrentPage(item.id as PageId)}
              className={`p-2 md:p-3 rounded-xl transition-all duration-300 relative z-10 flex flex-col md:block items-center ${
                currentPage === item.id ? 'text-white' : 'text-white/50 hover:text-white/80'
              }`}
            >
              <item.icon size={22} className="md:w-6 md:h-6" strokeWidth={currentPage === item.id ? 2.5 : 2} />
              {/* Optional tiny text label on mobile, can hide if too cluttered */}
              {currentPage === item.id && (
                <motion.div
                  layoutId="active-pill"
                  className="absolute inset-0 bg-purple-500/20 rounded-xl -z-10 shadow-[0_0_15px_rgba(124,58,237,0.3)]"
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                />
              )}
            </button>
            {/* Tooltip for desktop only */}
            <div className="hidden md:block absolute left-16 bg-dark-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-opacity border border-white/10 z-50">
              {item.label}
            </div>
          </div>
        ))}
        
        {/* Profile Button - Integrated into nav loop on mobile, separate on desktop */}
        <div className="relative group flex justify-center md:mt-auto">
          <button
            onClick={() => setCurrentPage('profile')}
            className={`p-2 md:p-3 rounded-xl transition-all duration-300 relative z-10 flex flex-col md:block items-center ${
              currentPage === 'profile' ? 'text-white' : 'text-white/50 hover:text-white/80'
            }`}
          >
            <User size={22} className="md:w-6 md:h-6" strokeWidth={currentPage === 'profile' ? 2.5 : 2} />
            {currentPage === 'profile' && (
              <motion.div
                layoutId="active-pill"
                className="absolute inset-0 bg-purple-500/20 rounded-xl -z-10 shadow-[0_0_15px_rgba(124,58,237,0.3)]"
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              />
            )}
          </button>
          <div className="hidden md:block absolute left-16 bg-dark-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-opacity border border-white/10 z-50">
            Profile
          </div>
        </div>
      </nav>
    </div>
  );
}
