'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, GraduationCap, Target, Zap, ChevronRight, BookOpen, Brain, Rocket } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const COMPETITIVE_EXAMS = [
  { id: 'jee', label: 'JEE Main / Advanced', icon: '⚡', desc: 'Engineering' },
  { id: 'neet', label: 'NEET UG', icon: '🩺', desc: 'Medical' },
  { id: 'upsc', label: 'UPSC CSE', icon: '🏛️', desc: 'Civil Services' },
  { id: 'cat', label: 'CAT / MBA', icon: '📊', desc: 'Management' },
  { id: 'gate', label: 'GATE', icon: '⚙️', desc: 'Post Grad Engineering' },
  { id: 'clat', label: 'CLAT', icon: '⚖️', desc: 'Law' },
  { id: 'nda', label: 'NDA', icon: '🎖️', desc: 'Defence' },
  { id: 'ssc', label: 'SSC CGL / CHSL', icon: '📋', desc: 'Government Jobs' },
];

const BOARD_EXAMS = [
  { id: 'cbse-10', label: 'CBSE Class 10', icon: '📘' },
  { id: 'cbse-12', label: 'CBSE Class 12', icon: '📗' },
  { id: 'icse-10', label: 'ICSE Class 10', icon: '📕' },
  { id: 'isc-12', label: 'ISC Class 12', icon: '📙' },
  { id: 'state', label: 'State Board', icon: '📒' },
];

const FOCUS_MODES = [
  { id: 'exam-prep', label: 'Exam Prep', icon: GraduationCap, desc: 'Preparing for a specific exam', color: 'from-purple-500 to-blue-500' },
  { id: 'daily-study', label: 'Daily Study', icon: BookOpen, desc: 'Building a consistent study habit', color: 'from-cyan-500 to-emerald-500' },
  { id: 'skill-grind', label: 'Skill Grind', icon: Brain, desc: 'Learning new skills & concepts', color: 'from-amber-500 to-orange-500' },
];

interface OnboardingProps {
  userId: string;
  onComplete: () => void;
}

export default function Onboarding({ userId, onComplete }: OnboardingProps) {
  const [step, setStep] = useState(0);
  const [selectedMode, setSelectedMode] = useState<string | null>(null);
  const [selectedExam, setSelectedExam] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [userName, setUserName] = useState('');

  // Typewriter effect for headline
  const [displayText, setDisplayText] = useState('');
  const fullText = "What brings you here?";

  useEffect(() => {
    if (step === 1) {
      setDisplayText('');
      let i = 0;
      const interval = setInterval(() => {
        if (i < fullText.length) {
          setDisplayText(fullText.slice(0, i + 1));
          i++;
        } else {
          clearInterval(interval);
        }
      }, 50);
      return () => clearInterval(interval);
    }
  }, [step]);

  const handleFinish = async () => {
    setSaving(true);
    try {
      await supabase.from('user_profiles').update({
        onboarded: true,
        full_name: userName.trim(),
        primary_goal: selectedMode === 'exam-prep' ? selectedExam : selectedMode,
      }).eq('id', userId);
    } catch (err) {
      console.error('Failed to save onboarding:', err);
    }
    setSaving(false);
    onComplete();
  };

  // Floating particles for background
  const particles = Array.from({ length: 30 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 4 + 1,
    duration: Math.random() * 15 + 10,
    delay: Math.random() * 5,
  }));

  return (
    <div className="fixed inset-0 z-50 bg-dark-950 flex items-center justify-center overflow-hidden">
      
      {/* Animated Background */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Gradient Orbs */}
        <motion.div 
          className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-purple-600/15 rounded-full blur-[120px]"
          animate={{ 
            x: [0, 50, -30, 0], 
            y: [0, -40, 30, 0],
            scale: [1, 1.2, 0.9, 1] 
          }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div 
          className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-cyan-600/15 rounded-full blur-[120px]"
          animate={{ 
            x: [0, -40, 20, 0], 
            y: [0, 30, -50, 0],
            scale: [1, 0.8, 1.1, 1] 
          }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Floating Particles */}
        {particles.map((p) => (
          <motion.div
            key={p.id}
            className="absolute rounded-full bg-white/20"
            style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.size, height: p.size }}
            animate={{ 
              y: [0, -80, 0], 
              opacity: [0, 0.6, 0] 
            }}
            transition={{ 
              duration: p.duration, 
              repeat: Infinity, 
              delay: p.delay, 
              ease: 'easeInOut' 
            }}
          />
        ))}
      </div>

      {/* Content */}
      <AnimatePresence mode="wait">
        
        {/* Step 0: Welcome Splash */}
        {step === 0 && (
          <motion.div
            key="welcome"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -50, scale: 0.95 }}
            transition={{ duration: 0.5 }}
            className="relative z-10 flex flex-col items-center justify-center text-center px-6 max-w-xl"
          >
            {/* Logo Animation */}
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 200, damping: 15, delay: 0.2 }}
              className="w-24 h-24 bg-gradient-to-br from-purple-500 to-cyan-500 rounded-3xl flex items-center justify-center mb-8 shadow-[0_0_60px_rgba(168,85,247,0.4)]"
            >
              <Rocket size={40} className="text-white" />
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="text-5xl md:text-6xl font-extrabold mb-4"
            >
              <span className="bg-gradient-to-r from-white via-purple-200 to-cyan-200 bg-clip-text text-transparent">
                Welcome to StudyFlow
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="text-lg text-white/50 mb-8 max-w-sm leading-relaxed"
            >
              Your AI-powered study companion. Let&apos;s set you up in seconds.
            </motion.p>

            {/* Name Input */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
              className="w-full max-w-sm mb-8"
            >
              <label className="text-xs uppercase tracking-[0.2em] text-white/30 font-bold mb-2 block">What should we call you?</label>
              <input 
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Enter your name..."
                autoFocus
                className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-5 text-center text-xl text-white placeholder-white/20 focus:outline-none focus:border-purple-500/50 focus:bg-white/10 focus:shadow-[0_0_30px_rgba(168,85,247,0.15)] transition-all font-medium"
              />
            </motion.div>

            <motion.button
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 }}
              whileHover={{ scale: 1.05, boxShadow: '0 0 40px rgba(168,85,247,0.5)' }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setStep(1)}
              disabled={!userName.trim()}
              className="px-8 py-4 rounded-2xl bg-gradient-to-r from-purple-500 to-cyan-500 text-white font-bold text-lg flex items-center gap-3 shadow-glow-md disabled:opacity-30 disabled:cursor-not-allowed disabled:shadow-none"
            >
              Let&apos;s Go <ChevronRight size={20} />
            </motion.button>

            {/* Scroll indicator dots */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.2 }}
              className="flex gap-2 mt-12"
            >
              <div className="w-8 h-2 rounded-full bg-purple-500"></div>
              <div className="w-2 h-2 rounded-full bg-white/20"></div>
              <div className="w-2 h-2 rounded-full bg-white/20"></div>
            </motion.div>
          </motion.div>
        )}

        {/* Step 1: Choose Your Mode */}
        {step === 1 && (
          <motion.div
            key="mode"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -100 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="relative z-10 flex flex-col items-center text-center px-6 max-w-2xl w-full"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 15 }}
              className="w-16 h-16 bg-gradient-to-br from-purple-500/20 to-cyan-500/20 border border-white/10 rounded-2xl flex items-center justify-center mb-6"
            >
              <Target size={28} className="text-purple-400" />
            </motion.div>

            <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-2">
              {displayText}
              <motion.span 
                animate={{ opacity: [1, 0] }}
                transition={{ duration: 0.5, repeat: Infinity }}
                className="inline-block w-0.5 h-8 bg-purple-400 ml-1 align-middle"
              />
            </h2>
            <p className="text-white/40 mb-10 text-sm">Select the option that fits you best</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full mb-10">
              {FOCUS_MODES.map((mode, i) => (
                <motion.button
                  key={mode.id}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + i * 0.1, type: 'spring', stiffness: 300 }}
                  whileHover={{ scale: 1.04, y: -4 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    setSelectedMode(mode.id);
                    if (mode.id === 'exam-prep') {
                      setStep(2);
                    }
                  }}
                  className={`p-6 rounded-2xl border text-left transition-all relative overflow-hidden group ${
                    selectedMode === mode.id 
                      ? 'border-purple-500/50 bg-purple-500/10 shadow-[0_0_30px_rgba(168,85,247,0.2)]'
                      : 'border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10'
                  }`}
                >
                  {/* Hover Glow */}
                  <div className={`absolute inset-0 bg-gradient-to-br ${mode.color} opacity-0 group-hover:opacity-10 transition-opacity`}></div>
                  
                  <mode.icon size={28} className={`mb-3 ${selectedMode === mode.id ? 'text-purple-400' : 'text-white/50'}`} />
                  <div className="font-bold text-white text-lg mb-1">{mode.label}</div>
                  <div className="text-xs text-white/40">{mode.desc}</div>

                  {selectedMode === mode.id && (
                    <motion.div 
                      layoutId="selected-glow"
                      className="absolute top-3 right-3 w-3 h-3 rounded-full bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.6)]"
                    />
                  )}
                </motion.button>
              ))}
            </div>

            {selectedMode && selectedMode !== 'exam-prep' && (
              <motion.button
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ scale: 1.05, boxShadow: '0 0 40px rgba(168,85,247,0.5)' }}
                whileTap={{ scale: 0.95 }}
                onClick={handleFinish}
                disabled={saving}
                className="px-8 py-4 rounded-2xl bg-gradient-to-r from-purple-500 to-cyan-500 text-white font-bold text-lg flex items-center gap-3 shadow-glow-md disabled:opacity-50"
              >
                {saving ? 'Setting up...' : 'Launch StudyFlow'} <Sparkles size={20} />
              </motion.button>
            )}

            {/* Progress dots */}
            <div className="flex gap-2 mt-10">
              <div className="w-2 h-2 rounded-full bg-white/20"></div>
              <div className="w-8 h-2 rounded-full bg-purple-500"></div>
              <div className="w-2 h-2 rounded-full bg-white/20"></div>
            </div>
          </motion.div>
        )}

        {/* Step 2: Select Your Exam */}
        {step === 2 && (
          <motion.div
            key="exam"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -100 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="relative z-10 flex flex-col items-center text-center px-6 max-w-3xl w-full"
          >
            <motion.div
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 15 }}
              className="w-16 h-16 bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-white/10 rounded-2xl flex items-center justify-center mb-6"
            >
              <GraduationCap size={28} className="text-amber-400" />
            </motion.div>

            <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-2">Pick your exam</h2>
            <p className="text-white/40 mb-8 text-sm">We&apos;ll customize your experience around it</p>

            {/* Competitive Exams */}
            <h3 className="text-xs uppercase tracking-[0.2em] text-white/30 mb-4 w-full text-left font-bold">Competitive Exams</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 w-full mb-8">
              {COMPETITIVE_EXAMS.map((exam, i) => (
                <motion.button
                  key={exam.id}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.1 + i * 0.05, type: 'spring', stiffness: 400 }}
                  whileHover={{ scale: 1.06, y: -3 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setSelectedExam(exam.id)}
                  className={`p-4 rounded-xl border text-center transition-all relative overflow-hidden ${
                    selectedExam === exam.id 
                      ? 'border-purple-500/50 bg-purple-500/15 shadow-[0_0_25px_rgba(168,85,247,0.2)]'
                      : 'border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10'
                  }`}
                >
                  <div className="text-2xl mb-1">{exam.icon}</div>
                  <div className="text-sm font-bold text-white mb-0.5">{exam.label}</div>
                  {exam.desc && <div className="text-[10px] text-white/30">{exam.desc}</div>}

                  {selectedExam === exam.id && (
                    <motion.div 
                      layoutId="exam-selected"
                      className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.6)]"
                    />
                  )}
                </motion.button>
              ))}
            </div>

            {/* Board Exams */}
            <h3 className="text-xs uppercase tracking-[0.2em] text-white/30 mb-4 w-full text-left font-bold">Board Exams</h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 w-full mb-10">
              {BOARD_EXAMS.map((exam, i) => (
                <motion.button
                  key={exam.id}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.4 + i * 0.05, type: 'spring', stiffness: 400 }}
                  whileHover={{ scale: 1.06, y: -3 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setSelectedExam(exam.id)}
                  className={`p-4 rounded-xl border text-center transition-all relative overflow-hidden ${
                    selectedExam === exam.id 
                      ? 'border-purple-500/50 bg-purple-500/15 shadow-[0_0_25px_rgba(168,85,247,0.2)]'
                      : 'border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10'
                  }`}
                >
                  <div className="text-xl mb-1">{exam.icon}</div>
                  <div className="text-sm font-bold text-white">{exam.label}</div>

                  {selectedExam === exam.id && (
                    <motion.div 
                      layoutId="exam-selected"
                      className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.6)]"
                    />
                  )}
                </motion.button>
              ))}
            </div>

            {/* Launch Button */}
            {selectedExam && (
              <motion.button
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ scale: 1.05, boxShadow: '0 0 40px rgba(168,85,247,0.5)' }}
                whileTap={{ scale: 0.95 }}
                onClick={handleFinish}
                disabled={saving}
                className="px-8 py-4 rounded-2xl bg-gradient-to-r from-purple-500 to-cyan-500 text-white font-bold text-lg flex items-center gap-3 shadow-glow-md disabled:opacity-50"
              >
                {saving ? 'Setting up...' : 'Launch StudyFlow'} <Rocket size={20} />
              </motion.button>
            )}

            {/* Back button */}
            <button onClick={() => { setStep(1); setSelectedExam(null); }} className="text-white/30 hover:text-white/60 text-sm mt-6 transition-colors">
              ← Go back
            </button>

            {/* Progress dots */}
            <div className="flex gap-2 mt-6">
              <div className="w-2 h-2 rounded-full bg-white/20"></div>
              <div className="w-2 h-2 rounded-full bg-white/20"></div>
              <div className="w-8 h-2 rounded-full bg-purple-500"></div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
