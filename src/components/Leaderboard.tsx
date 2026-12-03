'use client';

import { motion } from 'framer-motion';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useTimerStore } from '@/store/useTimerStore';
import { Trophy, Medal, Crown, Star, Flame } from 'lucide-react';

interface LeaderboardUser {
  id: string;
  full_name: string;
  avatar_url: string;
  xp: number;
  level: number;
  current_streak: number;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
};

const itemVariants = {
  hidden: { opacity: 0, x: -20 },
  visible: { opacity: 1, x: 0, transition: { type: 'spring', stiffness: 100 } }
};

export default function Leaderboard() {
  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);
  const currentUser = useTimerStore(state => state.user);

  const SAMPLE_SCHOLARS: LeaderboardUser[] = [
    { id: 'sc-1', full_name: 'Aarav Sharma (IIT Bombay Aspirant)', avatar_url: '', xp: 1420, level: 15, current_streak: 18 },
    { id: 'sc-2', full_name: 'Ananya Verma (AIIMS New Delhi Prep)', avatar_url: '', xp: 1280, level: 13, current_streak: 14 },
    { id: 'sc-3', full_name: 'Dev Patel (JEE Advanced Target)', avatar_url: '', xp: 950, level: 10, current_streak: 9 },
    { id: 'sc-4', full_name: 'Rohan Mehra', avatar_url: '', xp: 820, level: 9, current_streak: 6 },
    { id: 'sc-5', full_name: 'Sneha Kulkarni', avatar_url: '', xp: 640, level: 7, current_streak: 5 },
  ];

  useEffect(() => {
    async function fetchLeaderboard() {
      try {
        const { data, error } = await supabase
          .from('user_profiles')
          .select('id, full_name, avatar_url, xp, level, current_streak')
          .order('xp', { ascending: false })
          .limit(50);

        if (!error && data && data.length > 0) {
          setUsers(data);
        } else {
          setUsers(SAMPLE_SCHOLARS);
        }
      } catch (err) {
        console.warn('Leaderboard fetch fallback engaged:', err);
        setUsers(SAMPLE_SCHOLARS);
      } finally {
        setLoading(false);
      }
    }

    fetchLeaderboard();
  }, []);

  const getRankIcon = (index: number) => {
    if (index === 0) return <Crown size={24} className="text-yellow-400 drop-shadow-[0_0_10px_rgba(250,204,21,0.8)]" />;
    if (index === 1) return <Medal size={24} className="text-slate-400 drop-shadow-[0_0_10px_rgba(148,163,184,0.45)]" />;
    if (index === 2) return <Medal size={24} className="text-amber-600 drop-shadow-[0_0_10px_rgba(217,119,6,0.5)]" />;
    return (
      <span className="text-lg font-bold w-6 text-center" style={{ color: 'var(--text-3)' }}>
        {index + 1}
      </span>
    );
  };

  const getRankStyle = (index: number) => {
    if (index === 0) return 'border-yellow-400/50 bg-yellow-400/10 shadow-[0_0_20px_rgba(250,204,21,0.15)]';
    if (index === 1) return 'border-slate-300/60 bg-slate-300/10';
    if (index === 2) return 'border-amber-600/50 bg-amber-600/10';
    return 'border-white/5 bg-white/5 hover:bg-white/10';
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto w-full">
      <div className="mb-8 md:mb-10 text-center relative">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-purple-500/20 rounded-full blur-[40px] pointer-events-none"></div>
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 15 }}
          className="inline-flex items-center justify-center w-14 h-14 md:w-16 md:h-16 rounded-2xl bg-gradient-to-br from-purple-500 to-cyan-500 mb-4 md:mb-6 shadow-glow-md"
        >
          <Trophy size={28} style={{ color: '#FFFFFF' }} />
        </motion.div>
        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl md:text-4xl font-extrabold tracking-tight mb-2 md:mb-3"
          style={{ color: 'var(--text-1)' }}
        >
          Global Arena
        </motion.h1>
        <motion.p 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="text-sm md:text-lg max-w-lg mx-auto"
          style={{ color: 'var(--text-2)' }}
        >
          Compete with students worldwide. Turn your focus into XP and climb the ranks.
        </motion.p>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col gap-3"
        >
          {users.map((user, index) => {
            const isCurrentUser = currentUser?.id === user.id;
            
            return (
              <motion.div
                key={user.id}
                variants={itemVariants}
                className={`relative flex items-center p-3 sm:p-4 rounded-2xl border transition-all duration-300 ${getRankStyle(index)} ${isCurrentUser ? 'ring-2 ring-purple-500/50' : ''}`}
              >
                {/* Rank */}
                <div className="w-8 sm:w-12 flex justify-center shrink-0">
                  {getRankIcon(index)}
                </div>

                {/* Avatar */}
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-dark-800 border-2 border-white/10 flex items-center justify-center text-base sm:text-lg font-bold shrink-0 mx-2.5 sm:mx-4 overflow-hidden">
                  {user.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.avatar_url} alt={user.full_name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-white/70">{user.full_name?.charAt(0).toUpperCase() || 'S'}</span>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold truncate text-sm sm:text-lg" style={{ color: 'var(--text-1)' }}>
                      {user.full_name || 'Anonymous Scholar'}
                    </h3>
                    {isCurrentUser && (
                      <span className="text-[10px] uppercase tracking-wider font-bold bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded-full shrink-0">
                        You
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs sm:text-sm mt-0.5 sm:mt-1">
                    <span className="flex items-center gap-1 text-cyan-500 font-medium">
                      <Star size={13} /> Level {user.level || 1}
                    </span>
                    {user.current_streak > 0 && (
                      <span className="flex items-center gap-1 text-amber-500 font-medium">
                        <Flame size={13} /> {user.current_streak} Day{user.current_streak > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                </div>

                {/* XP */}
                <div className="text-right shrink-0 ml-2 sm:ml-4">
                  <div className="text-lg sm:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-cyan-500 tabular-nums">
                    {user.xp?.toLocaleString() || 0}
                  </div>
                  <div className="text-[10px] sm:text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                    XP
                  </div>
                </div>
              </motion.div>
            );
          })}

          {users.length === 0 && (
            <div className="text-center p-12 glass-card">
              <Trophy size={48} className="mx-auto mb-4 opacity-30" style={{ color: 'var(--text-2)' }} />
              <h3 className="text-xl font-bold mb-2" style={{ color: 'var(--text-1)' }}>The Arena is Empty</h3>
              <p style={{ color: 'var(--text-2)' }}>Be the first to start a focus session and claim the #1 spot!</p>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
