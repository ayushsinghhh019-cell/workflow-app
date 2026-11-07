'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Rocket, Target, GraduationCap, BookOpen, Brain,
  ChevronRight, ChevronLeft, Sparkles, Clock, Check,
  Flame, Zap
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

/* ─── Data ─────────────────────────────────────────────────────────── */
const EXAMS = [
  { id: 'jee',      label: 'JEE Main / Advanced', icon: '⚡', desc: 'Engineering' },
  { id: 'neet',     label: 'NEET UG',              icon: '🩺', desc: 'Medical' },
  { id: 'upsc',     label: 'UPSC CSE',             icon: '🏛️', desc: 'Civil Services' },
  { id: 'cat',      label: 'CAT / MBA',            icon: '📊', desc: 'Management' },
  { id: 'gate',     label: 'GATE',                 icon: '⚙️', desc: 'Engineering PG' },
  { id: 'cbse-12',  label: 'CBSE Class 12',        icon: '📗', desc: 'Board' },
  { id: 'cbse-10',  label: 'CBSE Class 10',        icon: '📘', desc: 'Board' },
  { id: 'clat',     label: 'CLAT',                 icon: '⚖️', desc: 'Law' },
  { id: 'nda',      label: 'NDA',                  icon: '🎖️', desc: 'Defence' },
  { id: 'ssc',      label: 'SSC CGL',              icon: '📋', desc: 'Government' },
  { id: 'other',    label: 'Other',                icon: '🎯', desc: 'Custom Goal' },
];

const DAILY_TARGETS = [
  { id: '2',  label: '2 hrs',  desc: 'Light — building habit',  color: 'from-emerald-500 to-teal-500' },
  { id: '4',  label: '4 hrs',  desc: 'Moderate — steady grind', color: 'from-blue-500 to-cyan-500' },
  { id: '6',  label: '6 hrs',  desc: 'Intense — serious mode',  color: 'from-purple-500 to-violet-500' },
  { id: '8',  label: '8 hrs',  desc: 'Elite — full focus',      color: 'from-rose-500 to-orange-500' },
  { id: '10', label: '10+ hrs',desc: 'Beast mode 🔥',            color: 'from-red-500 to-pink-500' },
];

const SUBJECTS_MAP: Record<string, string[]> = {
  jee:     ['Physics', 'Chemistry', 'Mathematics'],
  neet:    ['Physics', 'Chemistry', 'Biology'],
  upsc:    ['General Studies', 'History', 'Geography', 'Polity', 'Economy'],
  cat:     ['Quantitative Aptitude', 'Verbal Ability', 'Data Interpretation', 'Logical Reasoning'],
  gate:    ['Engineering Mathematics', 'Aptitude', 'Core Subject'],
  'cbse-12': ['Physics', 'Chemistry', 'Mathematics', 'English', 'Biology'],
  'cbse-10': ['Mathematics', 'Science', 'Social Science', 'English', 'Hindi'],
  clat:    ['Legal Reasoning', 'English', 'Logical Reasoning', 'General Knowledge', 'Mathematics'],
  nda:     ['Mathematics', 'General Ability', 'English'],
  ssc:     ['General Intelligence', 'General Awareness', 'Quantitative Aptitude', 'English'],
  other:   ['Mathematics', 'Science', 'English', 'History', 'Custom'],
};

interface OnboardingProps {
  userId: string;
  onComplete: () => void;
}

const TOTAL_STEPS = 4; // Step 0 (Welcome) through Step 3 (Daily Target)

export default function Onboarding({ userId, onComplete }: OnboardingProps) {
  const [step, setStep]               = useState(0);
  const [name, setName]               = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('workflow_name') || '';
    }
    return '';
  });
  const [exam, setExam]               = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('workflow_exam') || null;
    }
    return null;
  });
  const [subjects, setSubjects]       = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const s = localStorage.getItem('workflow_subjects');
        if (s) return JSON.parse(s);
      } catch (e) {}
    }
    return [];
  });
  const [dailyTarget, setDailyTarget] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('workflow_daily_target') || '4';
    }
    return '4';
  });
  const [saving, setSaving]           = useState(false);

  // Auto-fill name from auth session or user profile if empty
  useEffect(() => {
    if (!name) {
      (async () => {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          const metaName = session?.user?.user_metadata?.full_name;
          if (metaName && metaName.trim()) {
            setName(metaName.trim());
            return;
          }
          const { data } = await supabase
            .from('user_profiles')
            .select('full_name')
            .eq('id', userId)
            .maybeSingle();
          if (data?.full_name && data.full_name.trim()) {
            setName(data.full_name.trim());
          }
        } catch (e) {
          /* ignore non-blocking */
        }
      })();
    }
  }, [userId, name]);

  // Auto-select all subjects when exam changes if none selected yet
  useEffect(() => {
    if (exam && subjects.length === 0) {
      setSubjects(SUBJECTS_MAP[exam] ?? []);
    }
  }, [exam, subjects.length]);

  const toggleSubject = (sub: string) => {
    setSubjects(prev =>
      prev.includes(sub) ? prev.filter(s => s !== sub) : [...prev, sub]
    );
  };

  const canNext = () => {
    if (step === 0) return name.trim().length > 0;
    if (step === 1) return !!exam;
    if (step === 2) return subjects.length > 0;
    if (step === 3) return !!dailyTarget;
    return false;
  };

  const handleFinish = async () => {
    setSaving(true);
    const trimmedName = name.trim();

    // 1. Immediately persist to localStorage synchronously so details can NEVER be lost
    try {
      localStorage.setItem('workflow_name', trimmedName);
      localStorage.setItem('workflow_onboarded', 'true');
      localStorage.setItem(`workflow_onboarded_${userId}`, 'true');
      if (exam) localStorage.setItem('workflow_exam', exam);
      if (subjects.length > 0) localStorage.setItem('workflow_subjects', JSON.stringify(subjects));
      if (dailyTarget) localStorage.setItem('workflow_daily_target', dailyTarget);
    } catch (e) {
      console.warn('LocalStorage save error:', e);
    }

    // 2. Persist to Supabase with resilient fallbacks
    try {
      const { error: upsertErr } = await supabase.from('user_profiles').upsert({
        id: userId,
        full_name: trimmedName,
        onboarded: true,
        last_login_at: new Date().toISOString()
      }, { onConflict: 'id' });

      if (upsertErr) {
        await supabase.from('user_profiles').update({
          full_name: trimmedName,
          onboarded: true
        }).eq('id', userId);
      }

      await supabase.auth.updateUser({
        data: { full_name: trimmedName }
      }).catch(() => {});
    } catch (err) {
      console.warn('DB update note:', err);
    }

    setSaving(false);
    onComplete();
  };

  // Floating particles
  const particles = Array.from({ length: 25 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 3 + 1,
    duration: Math.random() * 14 + 8,
    delay: Math.random() * 6,
  }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
      style={{ background: 'var(--color-bg-base)' }}
    >
      {/* Animated background orbs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <motion.div
          className="absolute top-[-20%] left-[-10%] w-[55%] h-[55%] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.18) 0%, transparent 70%)', filter: 'blur(60px)' }}
          animate={{ x: [0, 40, -20, 0], y: [0, -30, 20, 0], scale: [1, 1.15, 0.9, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute bottom-[-20%] right-[-10%] w-[45%] h-[45%] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(6,182,212,0.15) 0%, transparent 70%)', filter: 'blur(60px)' }}
          animate={{ x: [0, -30, 15, 0], y: [0, 20, -40, 0], scale: [1, 0.85, 1.1, 1] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        />
        {particles.map(p => (
          <motion.div
            key={p.id}
            className="absolute rounded-full"
            style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.size, height: p.size, background: 'rgba(168,85,247,0.3)' }}
            animate={{ y: [0, -70, 0], opacity: [0, 0.7, 0] }}
            transition={{ duration: p.duration, repeat: Infinity, delay: p.delay, ease: 'easeInOut' }}
          />
        ))}
      </div>

      {/* Progress bar */}
      <div className="absolute top-0 left-0 right-0 h-1 z-20" style={{ background: 'var(--color-border)' }}>
        <motion.div
          className="h-full rounded-full"
          style={{ background: 'var(--gradient-brand)' }}
          animate={{ width: `${((step) / (TOTAL_STEPS - 1)) * 100}%` }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        />
      </div>

      {/* Step counter */}
      <div className="absolute top-6 right-6 text-xs font-bold z-20" style={{ color: 'var(--color-text-muted)' }}>
        {step + 1} / {TOTAL_STEPS}
      </div>

      {/* Back button */}
      {step > 0 && (
        <button
          onClick={() => setStep(s => s - 1)}
          className="absolute top-5 left-6 z-20 flex items-center gap-1 text-sm font-medium transition-colors"
          style={{ color: 'var(--color-text-muted)' }}
        >
          <ChevronLeft size={18} /> Back
        </button>
      )}

      {/* ── STEPS ── */}
      <AnimatePresence mode="wait">

        {/* STEP 0: Welcome + Name */}
        {step === 0 && (
          <motion.div
            key="step-0"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="relative z-10 flex flex-col items-center text-center px-6 max-w-lg w-full"
          >
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 220, damping: 14, delay: 0.1 }}
              className="w-24 h-24 rounded-3xl flex items-center justify-center mb-8"
              style={{ background: 'var(--gradient-brand)', boxShadow: '0 0 60px rgba(124,58,237,0.45)' }}
            >
              <Rocket size={42} className="text-white" />
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="text-5xl font-extrabold mb-3 leading-tight"
              style={{ color: 'var(--color-text-primary)' }}
            >
              Welcome to{' '}
              <span style={{ background: 'var(--gradient-brand)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                Work Flow AI
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="text-base mb-10 leading-relaxed"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              Your AI-powered cognitive performance OS. Let&apos;s set you up in 30 seconds.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="w-full max-w-sm mb-8"
            >
              <label className="text-xs uppercase tracking-[0.2em] font-bold block mb-2"
                style={{ color: 'var(--color-text-muted)' }}
              >
                What should we call you?
              </label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && canNext() && setStep(1)}
                placeholder="Your name..."
                autoFocus
                className="w-full rounded-2xl py-4 px-5 text-center text-xl font-semibold focus:outline-none transition-all"
                style={{
                  background: 'var(--color-bg-input)',
                  border: `1px solid ${name.trim() ? 'var(--color-accent)' : 'var(--color-border)'}`,
                  color: 'var(--color-text-primary)',
                  boxShadow: name.trim() ? '0 0 24px var(--color-accent-glow)' : 'none',
                }}
              />
            </motion.div>

            <NextButton disabled={!canNext()} onClick={() => setStep(1)} label="Let's Go" />

            {/* 3 feature teasers */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7 }}
              className="flex gap-6 mt-10 text-xs"
              style={{ color: 'var(--color-text-muted)' }}
            >
              {[
                { icon: Flame,  text: 'Streak System' },
                { icon: Zap,    text: 'XP & Levels'   },
                { icon: Target, text: 'AI Planner'     },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex flex-col items-center gap-1.5">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'var(--color-accent-subtle)' }}>
                    <Icon size={18} style={{ color: 'var(--color-accent)' }} />
                  </div>
                  <span>{text}</span>
                </div>
              ))}
            </motion.div>
          </motion.div>
        )}

        {/* STEP 1: Choose Exam */}
        {step === 1 && (
          <motion.div
            key="step-1"
            initial={{ opacity: 0, x: 80 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -80 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="relative z-10 flex flex-col items-center text-center px-6 max-w-2xl w-full"
          >
            <StepIcon icon={GraduationCap} color="from-amber-500 to-orange-500" delay={0} />

            <h2 className="text-3xl font-extrabold mb-1" style={{ color: 'var(--color-text-primary)' }}>
              What are you preparing for?
            </h2>
            <p className="text-sm mb-8" style={{ color: 'var(--color-text-muted)' }}>
              We&apos;ll tailor your experience around it
            </p>

            <div className="grid grid-cols-3 md:grid-cols-4 gap-3 w-full mb-8">
              {EXAMS.map((ex, i) => (
                <motion.button
                  key={ex.id}
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.05 * i, type: 'spring', stiffness: 400 }}
                  whileHover={{ scale: 1.05, y: -3 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setExam(ex.id)}
                  className="p-3 rounded-xl border text-center relative transition-all"
                  style={{
                    background: exam === ex.id ? 'var(--color-accent-subtle)' : 'var(--color-bg-card)',
                    borderColor: exam === ex.id ? 'var(--color-accent)' : 'var(--color-border)',
                    boxShadow: exam === ex.id ? 'var(--color-active-shadow)' : 'none',
                  }}
                >
                  <div className="text-2xl mb-1">{ex.icon}</div>
                  <div className="text-xs font-bold" style={{ color: 'var(--color-text-primary)' }}>{ex.label}</div>
                  {ex.desc && <div className="text-[10px] mt-0.5" style={{ color: 'var(--color-text-muted)' }}>{ex.desc}</div>}
                  {exam === ex.id && (
                    <motion.div
                      layoutId="exam-check"
                      className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full flex items-center justify-center"
                      style={{ background: 'var(--color-accent)' }}
                    >
                      <Check size={10} className="text-white" />
                    </motion.div>
                  )}
                </motion.button>
              ))}
            </div>

            <NextButton disabled={!canNext()} onClick={() => setStep(2)} label="Next" />
          </motion.div>
        )}

        {/* STEP 2: Select Subjects */}
        {step === 2 && (
          <motion.div
            key="step-2"
            initial={{ opacity: 0, x: 80 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -80 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="relative z-10 flex flex-col items-center text-center px-6 max-w-xl w-full"
          >
            <StepIcon icon={BookOpen} color="from-cyan-500 to-blue-500" delay={0} />

            <h2 className="text-3xl font-extrabold mb-1" style={{ color: 'var(--color-text-primary)' }}>
              Your subjects
            </h2>
            <p className="text-sm mb-8" style={{ color: 'var(--color-text-muted)' }}>
              Tap to deselect any you don&apos;t need — you can change this later
            </p>

            <div className="flex flex-wrap justify-center gap-3 w-full mb-8">
              {(SUBJECTS_MAP[exam ?? 'other'] ?? SUBJECTS_MAP.other).map((sub, i) => {
                const selected = subjects.includes(sub);
                return (
                  <motion.button
                    key={sub}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.06 * i }}
                    whileHover={{ scale: 1.06 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => toggleSubject(sub)}
                    className="px-5 py-3 rounded-xl font-semibold text-sm border transition-all"
                    style={{
                      background: selected ? 'var(--color-accent-subtle)' : 'var(--color-bg-card)',
                      borderColor: selected ? 'var(--color-accent)' : 'var(--color-border)',
                      color: selected ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                      boxShadow: selected ? 'var(--color-active-shadow)' : 'none',
                    }}
                  >
                    {selected && <Check size={13} className="inline mr-1.5 -mt-0.5" />}
                    {sub}
                  </motion.button>
                );
              })}
            </div>

            <p className="text-xs mb-6" style={{ color: 'var(--color-text-muted)' }}>
              {subjects.length} subject{subjects.length !== 1 ? 's' : ''} selected
            </p>

            <NextButton disabled={!canNext()} onClick={() => setStep(3)} label="Next" />
          </motion.div>
        )}

        {/* STEP 3: Daily Target */}
        {step === 3 && (
          <motion.div
            key="step-3"
            initial={{ opacity: 0, x: 80 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -80 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="relative z-10 flex flex-col items-center text-center px-6 max-w-xl w-full"
          >
            <StepIcon icon={Clock} color="from-purple-500 to-violet-500" delay={0} />

            <h2 className="text-3xl font-extrabold mb-1" style={{ color: 'var(--color-text-primary)' }}>
              Daily study goal?
            </h2>
            <p className="text-sm mb-8" style={{ color: 'var(--color-text-muted)' }}>
              Set a realistic target — your streak tracks this every day
            </p>

            <div className="flex flex-col gap-3 w-full max-w-sm mb-8">
              {DAILY_TARGETS.map((t, i) => (
                <motion.button
                  key={t.id}
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.06 * i }}
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setDailyTarget(t.id)}
                  className="flex items-center gap-4 p-4 rounded-2xl border text-left transition-all"
                  style={{
                    background: dailyTarget === t.id ? 'var(--color-accent-subtle)' : 'var(--color-bg-card)',
                    borderColor: dailyTarget === t.id ? 'var(--color-accent)' : 'var(--color-border)',
                    boxShadow: dailyTarget === t.id ? 'var(--color-active-shadow)' : 'none',
                  }}
                >
                  {/* Colour swatch */}
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${t.color} flex-shrink-0 flex items-center justify-center`}>
                    <span className="text-white font-extrabold text-sm">{t.label.split(' ')[0]}</span>
                  </div>
                  <div>
                    <div className="font-bold text-base" style={{ color: 'var(--color-text-primary)' }}>{t.label}</div>
                    <div className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{t.desc}</div>
                  </div>
                  {dailyTarget === t.id && (
                    <motion.div
                      layoutId="target-check"
                      className="ml-auto w-6 h-6 rounded-full flex items-center justify-center"
                      style={{ background: 'var(--color-accent)' }}
                    >
                      <Check size={14} className="text-white" />
                    </motion.div>
                  )}
                </motion.button>
              ))}
            </div>

            {/* Launch button */}
            <motion.button
              whileHover={{ scale: 1.04, boxShadow: '0 0 40px rgba(124,58,237,0.5)' }}
              whileTap={{ scale: 0.96 }}
              onClick={handleFinish}
              disabled={!canNext() || saving}
              className="flex items-center gap-3 px-10 py-4 rounded-2xl text-white font-bold text-lg disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ background: 'var(--gradient-brand)' }}
            >
              {saving ? 'Setting up...' : `Let's go, ${name.split(' ')[0]}!`}
              <Sparkles size={20} />
            </motion.button>

            <p className="text-xs mt-4" style={{ color: 'var(--color-text-muted)' }}>
              You can change all of this from your Profile anytime
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── Shared sub-components ────────────────────────────────────────── */
function StepIcon({ icon: Icon, color, delay }: { icon: React.ElementType; color: string; delay: number }) {
  return (
    <motion.div
      initial={{ scale: 0, rotate: -90 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 16, delay }}
      className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${color} flex items-center justify-center mb-6 shadow-lg`}
    >
      <Icon size={28} className="text-white" />
    </motion.div>
  );
}

function NextButton({ disabled, onClick, label }: { disabled: boolean; onClick: () => void; label: string }) {
  return (
    <motion.button
      whileHover={disabled ? {} : { scale: 1.04, boxShadow: '0 0 40px rgba(124,58,237,0.45)' }}
      whileTap={disabled ? {} : { scale: 0.96 }}
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-2 px-8 py-4 rounded-2xl text-white font-bold text-lg disabled:opacity-30 disabled:cursor-not-allowed transition-all"
      style={{ background: 'var(--gradient-brand)' }}
    >
      {label} <ChevronRight size={20} />
    </motion.button>
  );
}
