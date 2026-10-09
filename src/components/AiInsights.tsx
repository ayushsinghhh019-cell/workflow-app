'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Activity, Brain, TrendingUp, Clock, Flame, Target } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useTimerStore } from '@/store/useTimerStore';

interface StudySession {
  created_at: string;
  duration_minutes: number;
  subject: string;
}

export default function AiInsights() {
  const { user, xp, currentStreak } = useTimerStore();
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [subjectData, setSubjectData] = useState<{subject: string, minutes: number}[]>([]);
  const [weeklyTotal, setWeeklyTotal] = useState(0);

  useEffect(() => {
    async function fetchAnalytics() {
      if (!user) return;
      try {
        // Fetch sessions from the last 7 days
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

        // Calculate total weekly time
        const total = fetchedSessions.reduce((acc, curr) => acc + curr.duration_minutes, 0);
        setWeeklyTotal(total);

        // Aggregate by subject
        const subjectMap: Record<string, number> = {};
        fetchedSessions.forEach(session => {
          subjectMap[session.subject] = (subjectMap[session.subject] || 0) + session.duration_minutes;
        });

        const sortedSubjects = Object.entries(subjectMap)
          .map(([subject, minutes]) => ({ subject, minutes }))
          .sort((a, b) => b.minutes - a.minutes);

        setSubjectData(sortedSubjects);
      } catch (err) {
        console.error('Error fetching analytics:', err);
      } finally {
        setLoading(false);
      }
    }

    fetchAnalytics();
  }, [user]);

  const generateAIAnalysis = () => {
    if (weeklyTotal === 0) return "Our AI is waiting for data! Start a focus session to generate your personalized performance analysis.";
    if (subjectData.length === 1) return `You have laser focus on ${subjectData[0].subject}, but make sure you aren't neglecting your other subjects. A balanced workflow prevents burnout!`;
    return `Great consistency! You're prioritizing ${subjectData[0]?.subject} heavily (${Math.round((subjectData[0]?.minutes / weeklyTotal) * 100)}% of your time). Keep maintaining your ${currentStreak}-day streak to maximize your memory retention.`;
  };

  const formatHours = (minutes: number) => {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  };

  return (
    <div className="p-8 max-w-5xl mx-auto w-full h-full flex flex-col gap-6">
      
      <div className="flex items-center gap-4 mb-2">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-glow-sm relative">
          <Activity size={24} className="text-white" />
        </div>
        <div>
          <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white to-white/70">
            Study Analytics
          </h1>
          <p className="text-white/50">Your personal performance telemetry.</p>
        </div>
      </div>

      {loading ? (
        <div className="flex-1 flex justify-center items-center">
          <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left Column: Stats & AI */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            
            {/* Top Stats Row */}
            <div className="grid grid-cols-3 gap-4">
              <motion.div initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} className="glass-card p-5 rounded-2xl border border-white/10 bg-white/5">
                <Clock className="text-cyan-400 mb-2" size={20} />
                <div className="text-sm text-white/50 mb-1">7-Day Focus Time</div>
                <div className="text-2xl font-bold text-white">{formatHours(weeklyTotal)}</div>
              </motion.div>
              
              <motion.div initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} transition={{delay:0.1}} className="glass-card p-5 rounded-2xl border border-white/10 bg-white/5">
                <Flame className="text-amber-500 mb-2" size={20} />
                <div className="text-sm text-white/50 mb-1">Current Streak</div>
                <div className="text-2xl font-bold text-white">{currentStreak} Days</div>
              </motion.div>

              <motion.div initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} transition={{delay:0.2}} className="glass-card p-5 rounded-2xl border border-white/10 bg-white/5">
                <Target className="text-purple-400 mb-2" size={20} />
                <div className="text-sm text-white/50 mb-1">Total XP</div>
                <div className="text-2xl font-bold text-white">{xp.toLocaleString()}</div>
              </motion.div>
            </div>

            {/* AI Insights Card */}
            <motion.div initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} transition={{delay:0.3}} className="glass-card p-6 rounded-2xl border border-purple-500/30 bg-gradient-to-br from-purple-900/20 to-blue-900/10 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                <Brain size={120} />
              </div>
              <div className="flex items-center gap-2 mb-4">
                <Brain className="text-purple-400" size={24} />
                <h2 className="text-lg font-bold text-white">Nova AI Analysis</h2>
              </div>
              <p className="text-white/80 leading-relaxed relative z-10 text-lg">
                "{generateAIAnalysis()}"
              </p>
            </motion.div>

            {/* Subject Distribution */}
            <motion.div initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} transition={{delay:0.4}} className="glass-card p-6 rounded-2xl border border-white/10 bg-white/5 flex-1">
              <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                <TrendingUp size={20} className="text-cyan-400" /> Subject Focus Distribution
              </h2>
              
              {subjectData.length > 0 ? (
                <div className="space-y-4">
                  {subjectData.map((item, index) => {
                    const percentage = Math.round((item.minutes / weeklyTotal) * 100);
                    return (
                      <div key={item.subject} className="flex items-center gap-4">
                        <div className="w-24 text-sm font-medium text-white/70 truncate">{item.subject}</div>
                        <div className="flex-1 h-3 bg-white/5 rounded-full overflow-hidden relative">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${percentage}%` }}
                            transition={{ duration: 1, delay: 0.5 + (index * 0.1) }}
                            className="absolute top-0 left-0 h-full bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full"
                          />
                        </div>
                        <div className="w-16 text-right text-sm text-cyan-400 font-bold">{percentage}%</div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center text-white/40 py-8">
                  No subject data recorded this week.
                </div>
              )}
            </motion.div>
          </div>

          {/* Right Column: Recent Sessions */}
          <motion.div initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} transition={{delay:0.5}} className="glass-card p-6 rounded-2xl border border-white/10 bg-white/5 flex flex-col h-full">
            <h2 className="text-lg font-bold text-white mb-6">Recent Sessions</h2>
            
            <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-3">
              {sessions.length > 0 ? (
                [...sessions].reverse().map((session, i) => (
                  <div key={i} className="p-3 rounded-xl bg-white/5 border border-white/5 flex justify-between items-center hover:bg-white/10 transition-colors">
                    <div>
                      <div className="font-bold text-white/90 text-sm">{session.subject}</div>
                      <div className="text-xs text-white/40">
                        {new Date(session.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    <div className="text-cyan-400 font-bold text-sm bg-cyan-400/10 px-2 py-1 rounded-md">
                      +{session.duration_minutes}m
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center text-white/40 py-8 text-sm">
                  Your recent focus sessions will appear here.
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
