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
  is_self?: boolean;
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
        const { data: rpcData, error: rpcErr } = await supabase.rpc('get_public_leaderboard', { p_limit: 25 });
        if (!rpcErr && Array.isArray(rpcData) && rpcData.length > 0) {
          setUsers(
            rpcData.map((r: any, idx: number) => ({
              id: r.is_self && currentUser?.id ? currentUser.id : `rank-${idx}`,
              full_name: r.full_name || 'Scholar',
              avatar_url: r.avatar_url || '',
              xp: Number(r.xp || 0),
              level: Number(r.level || 1),
              current_streak: Number(r.current_streak || 0),
              is_self: Boolean(r.is_self),
            })),
          );
          return;
        }

        const { data, error } = await supabase
          .from('user_profiles')
          .select('id, full_name, avatar_url, xp, level, current_streak')
          .order('xp', { ascending: false })
          .limit(25);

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
  }, [currentUser?.id]);

  const getRankIcon = (index: number) => {
    if (index === 0) return <Crown size={20} style={{ color: '#eab308' }} />;
    if (index === 1) return <Medal size={20} style={{ color: '#94a3b8' }} />;
    if (index === 2) return <Medal size={20} style={{ color: '#d97706' }} />;
    return (
      <span className="font-mono-stat text-sm font-bold w-6 text-center" style={{ color: 'var(--text-3)' }}>
        {index + 1}
      </span>
    );
  };

  const podium = users.slice(0, 3);
  const runnersUp = users.slice(3);

  return (
    <div className="page-shell space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pr-11 md:pr-0">
        <div>
          <p className="section-eyebrow">Community Standings</p>
          <h1 className="page-title mt-1">Global Leaderboard</h1>
          <p className="page-subtitle">Earn 1 XP per focused minute and keep your streak alive.</p>
        </div>
        <div
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl border text-xs font-bold self-start sm:self-auto"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)', color: 'var(--text-1)' }}
        >
          <Trophy size={15} style={{ color: 'var(--color-warning)' }} />
          Top {users.length} Scholars
        </div>
      </header>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 rounded-2xl skeleton" />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Top-3 Visual Podium */}
          {podium.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {podium.map((user, idx) => {
                const isCurrentUser = Boolean(user.is_self) || currentUser?.id === user.id;
                const medalColors = ['#eab308', '#94a3b8', '#d97706'];
                return (
                  <motion.div
                    key={user.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.06 }}
                    className={`p-5 flex flex-col justify-between gap-4 border-t-2 ${idx === 0 ? 'card-hero' : 'card'}`}
                    style={{
                      borderTopColor: medalColors[idx],
                      boxShadow: isCurrentUser ? '0 0 0 2px var(--accent)' : undefined,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-mono-stat text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                        style={{ background: 'var(--surface-3)', color: medalColors[idx] }}
                      >
                        #{idx + 1} Rank
                      </span>
                      {getRankIcon(idx)}
                    </div>

                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center text-base font-bold shrink-0 overflow-hidden border"
                        style={{ background: 'var(--accent-subtle)', borderColor: 'var(--border-default)', color: 'var(--accent)' }}
                      >
                        {user.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={user.avatar_url} alt={user.full_name} className="w-full h-full object-cover" />
                        ) : (
                          user.full_name?.charAt(0).toUpperCase() || 'S'
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate flex items-center gap-1.5" style={{ color: 'var(--text-1)' }}>
                          <span className="truncate">{user.full_name || 'Scholar'}</span>
                          {isCurrentUser && (
                            <span
                              className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full shrink-0"
                              style={{ background: 'var(--accent)', color: '#fff' }}
                            >
                              You
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2.5 text-[11px] mt-0.5 font-mono-stat" style={{ color: 'var(--text-2)' }}>
                          <span className="inline-flex items-center gap-1">
                            <Star size={11} style={{ color: 'var(--accent)' }} /> L{user.level || 1}
                          </span>
                          {user.current_streak > 0 && (
                            <span className="inline-flex items-center gap-1" style={{ color: 'var(--color-warning)' }}>
                              <Flame size={11} /> {user.current_streak}d
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t flex items-baseline justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
                      <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                        Total XP
                      </span>
                      <span className="font-mono-stat text-xl font-black" style={{ color: 'var(--accent)' }}>
                        {user.xp?.toLocaleString() || 0}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Runners-Up List */}
          {runnersUp.length > 0 && (
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="card divide-y"
              style={{ borderColor: 'var(--border-default)' }}
            >
              {runnersUp.map((user, i) => {
                const index = i + 3;
                const isCurrentUser = Boolean(user.is_self) || currentUser?.id === user.id;
                return (
                  <motion.div
                    key={user.id}
                    variants={itemVariants}
                    className="flex items-center px-4 sm:px-5 py-3.5 gap-3 sm:gap-4"
                    style={{
                      background: isCurrentUser ? 'var(--accent-subtle)' : 'transparent',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="w-7 flex justify-center shrink-0">{getRankIcon(index)}</div>
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 overflow-hidden border"
                      style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)', color: 'var(--text-1)' }}
                    >
                      {user.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={user.avatar_url} alt={user.full_name} className="w-full h-full object-cover" />
                      ) : (
                        user.full_name?.charAt(0).toUpperCase() || 'S'
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold truncate text-sm" style={{ color: 'var(--text-1)' }}>
                          {user.full_name || 'Scholar'}
                        </h3>
                        {isCurrentUser && (
                          <span
                            className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0"
                            style={{ background: 'var(--accent)', color: '#fff' }}
                          >
                            You
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] font-mono-stat mt-0.5" style={{ color: 'var(--text-3)' }}>
                        <span>Level {user.level || 1}</span>
                        {user.current_streak > 0 && (
                          <span className="inline-flex items-center gap-1" style={{ color: 'var(--color-warning)' }}>
                            <Flame size={11} /> {user.current_streak}d
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono-stat">
                      <div className="text-base font-bold" style={{ color: 'var(--accent)' }}>
                        {user.xp?.toLocaleString() || 0}
                      </div>
                      <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                        XP
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
}
