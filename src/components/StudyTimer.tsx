'use client';

import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, RotateCcw, Volume2, CloudRain, Coffee, Flame, Trees } from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';

const subjects = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Custom'];
const presets = [25, 45, 60, 90];

export default function StudyTimer() {
  const {
    initialTime, timeLeft, isActive, selectedSubject, activeSound,
    toggleTimer, resetTimer, setPreset, setSubject, setSound, tick
  } = useTimerStore();

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isActive && timeLeft > 0) {
      interval = setInterval(() => {
        tick();
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isActive, timeLeft, tick]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = ((initialTime - timeLeft) / initialTime) * 100;

  return (
    <div className="p-8 max-w-5xl mx-auto w-full flex flex-col items-center">
      {/* Subject Selector */}
      <div className="flex flex-wrap justify-center gap-2 mb-12">
        {subjects.map((sub) => (
          <button
            key={sub}
            onClick={() => setSubject(sub)}
            className={`px-4 py-2 rounded-full text-sm transition-all ${
              selectedSubject === sub 
                ? 'bg-purple-500 text-white shadow-glow-sm' 
                : 'bg-white/5 text-white/60 hover:bg-white/10 hover:text-white/90 border border-white/10'
            }`}
          >
            {sub}
          </button>
        ))}
      </div>

      {/* Main Timer */}
      <div className="relative w-80 h-80 flex items-center justify-center mb-12">
        <svg className="absolute w-full h-full transform -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="2" />
          <motion.circle 
            cx="50" cy="50" r="46" fill="none" stroke="url(#timer-gradient)" 
            strokeWidth="4" 
            strokeDasharray="289" 
            strokeDashoffset={289 - (289 * progress) / 100} 
            strokeLinecap="round"
            className="drop-shadow-[0_0_15px_rgba(124,58,237,0.5)]"
          />
          <defs>
            <linearGradient id="timer-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7c3aed" />
              <stop offset="100%" stopColor="#06b6d4" />
            </linearGradient>
          </defs>
        </svg>

        <div className="text-center z-10">
          <div className="text-7xl font-extrabold text-white timer-text tracking-tighter mb-2" style={{ textShadow: '0 0 40px rgba(255,255,255,0.3)' }}>
            {formatTime(timeLeft)}
          </div>
          <p className="text-white/50 text-sm tracking-widest uppercase">{selectedSubject} Focus</p>
        </div>
        
        {isActive && (
          <motion.div 
            className="absolute inset-0 rounded-full border border-purple-500/20 pointer-events-none"
            animate={{ scale: [1, 1.1, 1], opacity: [0.5, 0, 0.5] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          />
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-6 mb-12">
        <button onClick={resetTimer} className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-white/70 hover:bg-white/10 hover:text-white transition-colors border border-white/10">
          <RotateCcw size={20} />
        </button>
        
        <button onClick={toggleTimer} className="w-20 h-20 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 flex items-center justify-center text-white shadow-glow-md hover:scale-105 transition-transform active:scale-95">
          {isActive ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" className="ml-1" />}
        </button>
        
        <button className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-white/70 hover:bg-white/10 hover:text-white transition-colors border border-white/10">
          <Volume2 size={20} />
        </button>
      </div>

      {/* Presets */}
      <div className="flex gap-4 mb-16">
        {presets.map(mins => (
          <button 
            key={mins} 
            onClick={() => setPreset(mins)}
            className="px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 transition-colors text-sm"
          >
            {mins} min
          </button>
        ))}
      </div>

      {/* Ambient Sounds */}
      <div className="glass-card p-4 flex gap-6">
        {[
          { id: 'rain', icon: CloudRain, label: 'Rain' },
          { id: 'cafe', icon: Coffee, label: 'Café' },
          { id: 'fire', icon: Flame, label: 'Fire' },
          { id: 'nature', icon: Trees, label: 'Nature' },
        ].map(sound => (
          <button 
            key={sound.id}
            onClick={() => setSound(activeSound === sound.id ? null : sound.id)}
            className={`flex flex-col items-center gap-2 p-2 rounded-xl transition-all hover:scale-105 active:scale-95 ${
              activeSound === sound.id ? 'text-purple-400' : 'text-white/40 hover:text-white/70'
            }`}
          >
            <sound.icon size={24} />
            <span className="text-xs">{sound.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
