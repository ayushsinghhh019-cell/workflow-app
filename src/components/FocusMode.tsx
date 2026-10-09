'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CloudRain, Coffee, Flame, Trees, ShieldAlert, ShieldCheck, Play, Pause, Users, Volume2, VolumeX } from 'lucide-react';
import type { PageId } from './Sidebar';
import { useTimerStore } from '@/store/useTimerStore';
import { supabase } from '@/lib/supabase';

const quotes = [
  "The secret of getting ahead is getting started.",
  "It always seems impossible until it's done.",
  "Focus on the step in front of you, not the whole staircase.",
  "Don't stop until you're proud."
];

// Free ambient audio URLs (royalty-free looping sounds)
const SOUND_URLS: Record<string, string> = {
  rain: 'https://cdn.freesound.org/previews/531/531947_6270294-lq.mp3',
  cafe: 'https://cdn.freesound.org/previews/424/424899_4266646-lq.mp3',
  fire: 'https://cdn.freesound.org/previews/277/277021_5095790-lq.mp3',
  nature: 'https://cdn.freesound.org/previews/527/527420_2354487-lq.mp3',
};

export default function FocusMode({ setCurrentPage }: { setCurrentPage: (page: PageId) => void }) {
  const { timeLeft, isActive, toggleTimer, setSound, activeSound, user, zenMode, toggleZenMode, addPenalty, penalties } = useTimerStore();
  const [quote] = useState(quotes[Math.floor(Math.random() * quotes.length)]);
  const [activeStudents, setActiveStudents] = useState(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Multiplayer presence
  useEffect(() => {
    if (!user) return;

    const room = supabase.channel('global_study_room', {
      config: {
        presence: {
          key: user.id,
        },
      },
    });

    room
      .on('presence', { event: 'sync' }, () => {
        const newState = room.presenceState();
        const userCount = Object.keys(newState).length;
        setActiveStudents(Math.max(1, userCount));
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await room.track({ 
            online_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      supabase.removeChannel(room);
    };
  }, [user]);

  // Zen Mode (App Blocker / Fullscreen Enforcer)
  useEffect(() => {
    if (zenMode) {
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch((err) => {
          console.warn('Fullscreen blocked:', err);
        });
      }
    } else {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
  }, [zenMode]);

  // Tab switching detection (The Penalty mechanism)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && zenMode && isActive) {
        // User switched tabs while Zen Mode is active!
        addPenalty();
        // Pause timer if you want, but for now just penalize
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [zenMode, isActive, addPenalty]);

  // Fullscreen escape detection
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && zenMode && isActive) {
        addPenalty();
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }
  }, [zenMode, isActive, addPenalty]);

  // Audio playback effect
  useEffect(() => {
    // Stop any existing audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    if (activeSound && SOUND_URLS[activeSound]) {
      const audio = new Audio(SOUND_URLS[activeSound]);
      audio.loop = true;
      audio.volume = 0.5;
      audio.play().catch((e) => {
        console.warn('Audio autoplay blocked:', e);
      });
      audioRef.current = audio;
    }

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [activeSound]);

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Background visual based on active sound
  const getBackgroundClass = () => {
    switch (activeSound) {
      case 'rain': return 'bg-gradient-to-b from-slate-900 to-blue-900';
      case 'cafe': return 'bg-gradient-to-b from-stone-900 to-amber-900/40';
      case 'fire': return 'bg-gradient-to-b from-red-950 to-orange-900/30';
      case 'nature': return 'bg-gradient-to-b from-emerald-950 to-teal-900/40';
      default: return 'bg-dark-950';
    }
  };

  const getSoundLabel = (id: string) => {
    switch (id) {
      case 'rain': return 'Rain';
      case 'cafe': return 'Café';
      case 'fire': return 'Fireplace';
      case 'nature': return 'Forest';
      default: return '';
    }
  };

  return (
    <div className={`fixed inset-0 z-50 flex flex-col items-center justify-center transition-colors duration-1000 ${getBackgroundClass()}`}>
      
      {/* Background Visual Effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div 
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full blur-[120px] opacity-30"
          animate={{ scale: [1, 1.1, 1], opacity: [0.2, 0.4, 0.2] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          style={{ 
            backgroundColor: activeSound === 'fire' ? '#ea580c' 
              : activeSound === 'nature' ? '#10b981' 
              : activeSound === 'rain' ? '#3b82f6' 
              : '#06b6d4' 
          }}
        />
        {/* Simulate rain or particles based on activeSound */}
        {activeSound === 'rain' && (
          <div className="absolute inset-0 opacity-20 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] animate-slide-down"></div>
        )}
      </div>

      <div className="absolute top-8 left-8 z-10 flex gap-4">
        {/* Multiplayer Badge */}
        <div className="flex items-center gap-2 px-4 py-2 rounded-full border bg-white/5 border-white/10 text-white shadow-[0_0_15px_rgba(255,255,255,0.1)] backdrop-blur-md">
          <div className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
          </div>
          <span className="text-sm font-medium">
            🔥 {activeStudents} {activeStudents === 1 ? 'student is' : 'students are'} focusing right now
          </span>
        </div>

        <button 
          onClick={toggleZenMode}
          className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-all ${
            zenMode 
              ? 'bg-red-500/20 border-red-500/50 text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.3)]' 
              : 'bg-white/5 border-white/10 text-white/50 hover:text-white hover:bg-white/10'
          }`}
        >
          {zenMode ? <ShieldCheck size={18} /> : <ShieldAlert size={18} />}
          <span className="text-sm font-medium">{zenMode ? 'Zen Lock ON' : 'Zen Lock OFF'}</span>
        </button>
      </div>

      <button 
        onClick={() => {
          if (zenMode && isActive) {
            addPenalty();
            alert("Warning: Leaving Focus Mode with Zen Lock ON incurs an XP penalty!");
          }
          setCurrentPage('dashboard');
        }}
        className="absolute top-8 right-8 p-3 rounded-full bg-white/5 text-white/50 hover:text-white hover:bg-white/10 transition-colors z-10"
      >
        <X size={24} />
      </button>

      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1 }}
        className="text-center z-10 relative flex flex-col items-center"
      >
        {penalties > 0 && (
          <div className="absolute -top-16 bg-red-500/20 border border-red-500/50 text-red-400 px-4 py-1.5 rounded-full font-bold text-sm flex items-center gap-2 animate-bounce shadow-[0_0_15px_rgba(239,68,68,0.3)]">
            <ShieldAlert size={16} /> 
            {penalties} Distraction Penalt{penalties === 1 ? 'y' : 'ies'} (XP Deducted)
          </div>
        )}
        {/* Seconds label */}
        <div className="text-white/30 text-xs sm:text-sm uppercase tracking-[0.3em] mb-4 font-medium">
          {isActive ? '⏱ Every second counts' : 'Ready to focus?'}
        </div>

        <div 
          className="text-[80px] sm:text-[120px] md:text-[180px] font-bold text-white tracking-tighter timer-text leading-none mb-2 transition-shadow duration-1000 tabular-nums" 
          style={{ textShadow: `0 0 80px ${activeSound === 'fire' ? 'rgba(234,88,12,0.4)' : 'rgba(6,182,212,0.3)'}`, fontVariantNumeric: 'tabular-nums' }}
        >
          {formatTime(timeLeft)}
        </div>

        {/* Seconds indicator bar */}
        <div className="w-48 h-1 bg-white/10 rounded-full overflow-hidden mb-8">
          <motion.div 
            className="h-full bg-gradient-to-r from-cyan-400 to-purple-400"
            animate={{ width: `${((60 - (timeLeft % 60)) / 60) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
        
        <button 
          onClick={toggleTimer}
          className="w-16 h-16 mb-12 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md flex items-center justify-center text-white transition-all hover:scale-110 active:scale-95"
        >
          {isActive ? <Pause size={28} /> : <Play size={28} className="ml-1" />}
        </button>
        
        <p className="text-xl text-white/60 font-light tracking-wide max-w-lg mx-auto italic">
          &quot;{quote}&quot;
        </p>
      </motion.div>

      {/* Breathing indicator */}
      <div className="absolute bottom-36 flex flex-col items-center pointer-events-none">
        <motion.div 
          className="w-16 h-16 rounded-full border border-white/20 mb-4"
          animate={{ scale: [1, 2, 1], opacity: [0.2, 0.6, 0.2] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        />
        <span className="text-white/20 text-sm tracking-widest uppercase">Breathe</span>
      </div>

      {/* Ambient Sounds */}
      <div className="absolute bottom-8 flex gap-4 z-10">
        {[
          { id: 'rain', icon: CloudRain },
          { id: 'cafe', icon: Coffee },
          { id: 'fire', icon: Flame },
          { id: 'nature', icon: Trees },
        ].map(sound => (
          <button 
            key={sound.id}
            onClick={() => setSound(activeSound === sound.id ? null : sound.id)}
            className={`flex flex-col items-center gap-1 p-3 rounded-2xl transition-all hover:scale-110 active:scale-95 ${
              activeSound === sound.id 
                ? 'bg-white/20 text-white shadow-[0_0_20px_rgba(255,255,255,0.3)]' 
                : 'bg-white/5 text-white/30 hover:text-white/60 hover:bg-white/10'
            }`}
          >
            <sound.icon size={22} />
            <span className="text-[10px] uppercase tracking-wider">{getSoundLabel(sound.id)}</span>
            {activeSound === sound.id && (
              <Volume2 size={10} className="text-cyan-400 animate-pulse" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
