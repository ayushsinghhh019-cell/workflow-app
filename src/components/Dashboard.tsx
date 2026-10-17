'use client';

import { motion } from 'framer-motion';
import { Play, Calendar, Target, Sparkles, Flame, Clock, Swords, BookMarked, CalendarCheck } from 'lucide-react';
import { PageId } from '@/components/Sidebar';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useTimerStore } from '@/store/useTimerStore';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } }
};

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: { y: 0, opacity: 1, transition: { type: 'spring', stiffness: 100 } }
};

const listContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

const listItemVariants = {
  hidden: { opacity: 0, x: -10 },
  visible: { opacity: 1, x: 0, transition: { type: 'spring', stiffness: 100 } }
};

export default function Dashboard({ setCurrentPage }: { setCurrentPage: (page: PageId) => void }) {
  const currentDate = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  
  const [recentSessions, setRecentSessions] = useState<any[]>([]);
  const [userName, setUserName] = useState('');
  const { currentStreak, longestStreak, xp } = useTimerStore();

  const totalHours = Math.floor(xp / 60);
  const totalMins = xp % 60;
  const studyTimeString = xp > 0 ? `${totalHours}h ${totalMins}m` : '0h 0m';
  const goalMinutes = 120; // 2 hour daily target
  const percentOfGoal = Math.min(100, Math.round((xp / goalMinutes) * 100));

  // Time-aware greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'Good morning';
    if (hour >= 12 && hour < 17) return 'Good afternoon';
    if (hour >= 17 && hour < 22) return 'Good evening';
    return 'Good night'; // 10 PM to 4 AM
  };

  useEffect(() => {
    // Fetch user name
    async function fetchUserName() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          // Check DB first
          const { data } = await supabase
            .from('user_profiles')
            .select('full_name')
            .eq('id', session.user.id)
            .single();
            
          let nameToUse = '';
          
          if (data?.full_name && data.full_name.trim() !== '') {
            nameToUse = data.full_name;
          } else if (session.user.user_metadata?.full_name) {
            nameToUse = session.user.user_metadata.full_name;
          } else if (session.user.email) {
            nameToUse = session.user.email.split('@')[0];
          }

          if (nameToUse) {
            const firstName = nameToUse.trim().split(' ')[0];
            // Capitalize first letter just in case
            const formattedName = firstName.charAt(0).toUpperCase() + firstName.slice(1);
            setUserName(formattedName);
          }
        }
      } catch (err) {
        console.error('Failed to fetch user name:', err);
      }
    }
    fetchUserName();

    async function fetchSessions() {
      try {
        const { data, error } = await supabase
          .from('study_sessions')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(3);

        if (!error && data && data.length > 0) {
          const formatted = data.map((session: any) => {
            const d = new Date(session.created_at);
            return {
              subject: session.subject,
              duration: `${session.duration_minutes}m`,
              time: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              type: session.session_type
            };
          });
          setRecentSessions(formatted);
        }
      } catch (err) {
        console.error('Failed to fetch from Supabase:', err);
      }
    }
    fetchSessions();
  }, []);

  return (
    <motion.div 
      className="p-8 max-w-6xl mx-auto w-full"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">
          {getGreeting()}{userName ? ', ' : ' '}<span className="bg-gradient-to-r from-purple-400 to-cyan-400 bg-clip-text text-transparent">{userName || ''}</span> 👋
        </h1>
        <p className="text-white/60">{currentDate}</p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {/* Hero Stat Card */}
        <motion.div variants={itemVariants} className="glass-card p-6 col-span-1 md:col-span-2 relative overflow-hidden flex items-center justify-between group">
          <div className="absolute -right-20 -top-20 w-64 h-64 bg-purple-500/20 rounded-full blur-3xl group-hover:bg-purple-500/30 transition-all duration-500"></div>
          <div>
            <p className="text-white/60 font-medium mb-1">Today's Study Time</p>
            <h2 className={`text-4xl sm:text-5xl font-extrabold glow-text mb-4 ${xp > 0 ? 'text-white' : 'opacity-60'}`}>{studyTimeString}</h2>
            <div className={`flex items-center gap-2 rounded-full px-4 py-2 w-max border transition-all ${
              currentStreak > 0 
                ? 'bg-amber-500/10 border-amber-500/30 shadow-[0_0_15px_rgba(245,158,11,0.2)]' 
                : 'bg-white/5 border-white/10 opacity-50'
            }`}>
              <motion.div
                animate={currentStreak > 0 ? { scale: [1, 1.3, 1] } : {}}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
              >
                <Flame size={16} className={currentStreak > 0 ? 'text-amber-500' : 'text-white/30'} />
              </motion.div>
              <span className={`text-sm font-bold ${currentStreak > 0 ? 'text-amber-500' : 'text-white/30'}`}>
                {currentStreak} day{currentStreak !== 1 ? 's' : ''} streak
              </span>
            </div>
          </div>
          <div className="relative w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center">
             <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
               <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="8" />
               <circle 
                 cx="50" 
                 cy="50" 
                 r="45" 
                 fill="none" 
                 stroke="url(#purpleCyanGrad)" 
                 strokeWidth="8" 
                 strokeDasharray="283"
                 strokeDashoffset={283 - (283 * percentOfGoal) / 100}
                 strokeLinecap="round"
                 className="transition-all duration-1000 ease-out"
               />
               <defs>
                 <linearGradient id="purpleCyanGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                   <stop offset="0%" stopColor="#a855f7" />
                   <stop offset="100%" stopColor="#06b6d4" />
                 </linearGradient>
               </defs>
             </svg>
             <div className="absolute text-center">
               <span className="text-xl sm:text-2xl font-bold text-white">{percentOfGoal}%</span>
               <p className="text-[10px] text-white/50">of 2h goal</p>
             </div>
          </div>
        </motion.div>

        {/* AI Tip of the Day */}
        <motion.div variants={itemVariants} className="glass-card p-6 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-20">
            <Sparkles size={48} className="text-purple-400" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Sparkles size={20} className="text-purple-400" />
              <h3 className="font-semibold text-purple-400">AI Tip of the Day</h3>
            </div>
            <p className="text-white/50 leading-relaxed text-sm italic">
              "Complete your first study session to unlock personalized AI insights and tips."
            </p>
          </div>
        </motion.div>
      </div>

      {/* Quick Actions */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mb-8">
        {[
          { title: 'Study Timer', icon: Play, color: 'from-purple-500/20 to-purple-600/20', border: 'border-purple-500/30', iconColor: 'text-purple-400', target: 'timer' as PageId },
          { title: 'Focus Duel 1v1', icon: Swords, color: 'from-rose-500/20 to-purple-600/20', border: 'border-rose-500/30', iconColor: 'text-rose-400', target: 'duel' as PageId },
          { title: 'The Bunk Meter', icon: CalendarCheck, color: 'from-emerald-500/20 to-teal-600/20', border: 'border-emerald-500/30', iconColor: 'text-emerald-400', target: 'attendance' as PageId },
          { title: 'Error Matrix', icon: BookMarked, color: 'from-blue-500/20 to-cyan-600/20', border: 'border-blue-500/30', iconColor: 'text-cyan-400', target: 'mistake_book' as PageId },
        ].map((action, i) => (
          <button 
            key={i} 
            onClick={() => setCurrentPage(action.target)}
            className={`glass-card p-4 flex flex-col sm:flex-row items-center sm:items-center gap-3 md:gap-4 bg-gradient-to-r ${action.color} border ${action.border} hover:scale-105 transition-transform duration-300 text-center sm:text-left`}
          >
            <div className={`p-2.5 sm:p-3 rounded-full bg-white/5 ${action.iconColor} shrink-0`}>
              <action.icon size={22} />
            </div>
            <span className="font-bold text-xs sm:text-sm text-white/90">{action.title}</span>
          </button>
        ))}
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Subject Breakdown */}
        <motion.div variants={itemVariants} className="glass-card p-6 flex flex-col justify-center min-h-[250px]">
          <h3 className="font-semibold text-white/90 mb-6 flex items-center gap-2"><Clock size={18}/> Subject Breakdown</h3>
          <div className="flex-1 flex items-center justify-center">
            <p className="text-white/40 text-sm text-center">No data available yet.<br/>Start a session to see your breakdown.</p>
          </div>
        </motion.div>

        {/* Recent Sessions */}
        <motion.div variants={itemVariants} className="glass-card p-6">
          <h3 className="font-semibold text-white/90 mb-6">Recent Sessions</h3>
          <motion.div 
            variants={listContainerVariants}
            initial="hidden"
            animate="visible"
            className="space-y-4"
          >
            {recentSessions.map((session, i) => (
              <motion.div 
                key={i} 
                variants={listItemVariants}
                whileHover={{ scale: 1.02 }}
                className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <div>
                  <h4 className="text-sm font-medium text-white/90">{session.subject}</h4>
                  <p className="text-xs text-white/50">{session.type}</p>
                </div>
                <div className="text-right">
                  <div className="text-sm font-medium text-white/80">{session.duration}</div>
                  <div className="text-xs text-white/50">{session.time}</div>
                </div>
              </motion.div>
            ))}
            
            {recentSessions.length === 0 && (
              <div className="text-white/50 text-sm text-center py-4">No recent sessions found. Start studying!</div>
            )}
          </motion.div>
        </motion.div>
      </div>
    </motion.div>
  );
}
