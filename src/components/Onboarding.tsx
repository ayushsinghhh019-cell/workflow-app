'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Rocket, Target, GraduationCap, BookOpen,
  ChevronRight, ChevronLeft, Sparkles, Clock, Check,
  Flame, Zap, Bell,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useNotifications } from '@/hooks/useNotifications';
import { useTimerStore } from '@/store/useTimerStore';

const EXAMS = [
  { id: 'jee',      label: 'JEE Main / Adv', icon: '⚡', desc: 'Engineering' },
  { id: 'neet',     label: 'NEET UG',        icon: '🩺', desc: 'Medical' },
  { id: 'upsc',     label: 'UPSC CSE',       icon: '🏛️', desc: 'Civil Services' },
  { id: 'cat',      label: 'CAT / MBA',      icon: '📊', desc: 'Management' },
  { id: 'gate',     label: 'GATE',           icon: '⚙️', desc: 'Engineering PG' },
  { id: 'cbse-12',  label: 'CBSE Class 12',  icon: '📗', desc: 'Board' },
  { id: 'cbse-10',  label: 'CBSE Class 10',  icon: '📘', desc: 'Board' },
  { id: 'clat',     label: 'CLAT',           icon: '⚖️', desc: 'Law' },
  { id: 'nda',      label: 'NDA',            icon: '🎖️', desc: 'Defence' },
  { id: 'ssc',      label: 'SSC CGL',        icon: '📋', desc: 'Government' },
  { id: 'other',    label: 'Other',          icon: '🎯', desc: 'Custom Goal' },
];

const DAILY_TARGETS = [
  { id: '2',  label: '2 hrs',   desc: 'Light — building habit',  color: 'from-emerald-500 to-teal-500' },
  { id: '4',  label: '4 hrs',   desc: 'Moderate — steady grind', color: 'from-blue-500 to-cyan-500' },
  { id: '6',  label: '6 hrs',   desc: 'Intense — serious mode',  color: 'from-indigo-500 to-violet-500' },
  { id: '8',  label: '8 hrs',   desc: 'Elite — full focus',      color: 'from-rose-500 to-orange-500' },
  { id: '10', label: '10+ hrs', desc: 'Beast mode 🔥',           color: 'from-red-500 to-pink-500' },
];

const SUBJECTS_MAP: Record<string, string[]> = {
  jee:       ['Physics', 'Chemistry', 'Mathematics'],
  neet:      ['Physics', 'Chemistry', 'Biology'],
  upsc:      ['General Studies', 'History', 'Geography', 'Polity', 'Economy'],
  cat:       ['Quantitative Aptitude', 'Verbal Ability', 'Data Interpretation', 'Logical Reasoning'],
  gate:      ['Engineering Mathematics', 'Aptitude', 'Core Subject'],
  'cbse-12': ['Physics', 'Chemistry', 'Mathematics', 'English', 'Biology'],
  'cbse-10': ['Mathematics', 'Science', 'Social Science', 'English', 'Hindi'],
  clat:      ['Legal Reasoning', 'English', 'Logical Reasoning', 'General Knowledge', 'Mathematics'],
  nda:       ['Mathematics', 'General Ability', 'English'],
  ssc:       ['General Intelligence', 'General Awareness', 'Quantitative Aptitude', 'English'],
  other:     ['Mathematics', 'Science', 'English', 'History', 'Custom'],
};

interface OnboardingProps {
  userId: string;
  onComplete: () => void;
}

const TOTAL_STEPS = 4;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

export default function Onboarding({ userId, onComplete }: OnboardingProps) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(() => {
    if (typeof window !== 'undefined') return localStorage.getItem(`workflow_name_${userId}`) || '';
    return '';
  });
  const [exam, setExam] = useState<string | null>(() => {
    if (typeof window !== 'undefined') return localStorage.getItem(`workflow_exam_${userId}`) || null;
    return null;
  });
  const [subjects, setSubjects] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const s = localStorage.getItem(`workflow_subjects_${userId}`);
        if (s) return JSON.parse(s);
      } catch {}
    }
    return [];
  });
  const [dailyTarget, setDailyTarget] = useState<string | null>(() => {
    if (typeof window !== 'undefined') return localStorage.getItem(`workflow_daily_target_${userId}`) || '4';
    return '4';
  });
  const [enableReminders, setEnableReminders] = useState(true);
  const [saving, setSaving] = useState(false);
  const { permission: notifPermission, requestPermission: askNotifPermission } = useNotifications();
  const setSubject = useTimerStore((state) => state.setSubject);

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
          } else if (session?.user?.email) {
            const emailPrefix = session.user.email.split('@')[0].replace(/[._-]+/g, ' ').trim();
            if (emailPrefix) setName(emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1));
          }
        } catch {}
      })();
    }
  }, [userId, name]);

  // Auto-select subjects when exam is chosen
  const handleSelectExam = (examId: string) => {
    setExam(examId);
    setSubjects(SUBJECTS_MAP[examId] ?? SUBJECTS_MAP.other);
  };

  const toggleSubject = (sub: string) => {
    setSubjects((prev) =>
      prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub]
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

    try {
      localStorage.setItem(`workflow_name_${userId}`, trimmedName);
      localStorage.setItem(`workflow_onboarded_${userId}`, 'true');
      localStorage.setItem('workflow_name', trimmedName);
      localStorage.setItem('workflow_onboarded', 'true');
      if (exam) {
        localStorage.setItem(`workflow_exam_${userId}`, exam);
        localStorage.setItem('workflow_exam', exam);
      }
      if (subjects.length > 0) {
        localStorage.setItem(`workflow_subjects_${userId}`, JSON.stringify(subjects));
        localStorage.setItem('workflow_subjects', JSON.stringify(subjects));
        localStorage.setItem('workflow_selected_subject', subjects[0]);
        setSubject(subjects[0]);
      }
      if (dailyTarget) {
        localStorage.setItem(`workflow_daily_target_${userId}`, dailyTarget);
        localStorage.setItem('workflow_daily_target', dailyTarget);
      }
    } catch {}

    // Never block workspace entry if notification permission or Service Worker registration stalls
    if (enableReminders && notifPermission === 'default') {
      void withTimeout(askNotifPermission().catch(() => false), 2500);
      try {
        localStorage.setItem('workflow_notif_banner_dismissed', '1');
      } catch {}
    }

    try {
      await withTimeout(
        (async () => {
          const { data: { session } } = await supabase.auth.getSession();
          const email = session?.user?.email;

          const { error: upsertErr } = await supabase.from('user_profiles').upsert(
            {
              id: userId,
              ...(email ? { email } : {}),
              full_name: trimmedName,
              onboarded: true,
              last_login_at: new Date().toISOString(),
            },
            { onConflict: 'id' }
          );

          if (upsertErr) {
            await supabase
              .from('user_profiles')
              .update({
                full_name: trimmedName,
                onboarded: true,
                last_login_at: new Date().toISOString(),
              })
              .eq('id', userId);
          }

          await supabase.auth
            .updateUser({
              data: {
                full_name: trimmedName,
                target_exam: exam,
                subjects,
                daily_target: dailyTarget,
                onboarded: true,
              },
            })
            .catch(() => {});
        })(),
        4000
      );
    } catch (err) {
      console.warn('Onboarding DB sync note:', err);
    }

    setSaving(false);
    useTimerStore.getState().hydrateSettings();
    void useTimerStore.getState().fetchProfile();
    onComplete();
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      style={{ background: 'var(--surface-0)', color: 'var(--text-1)' }}
    >
      {/* Top progress bar */}
      <div className="fixed top-0 left-0 right-0 h-1 z-30" style={{ background: 'var(--surface-4)' }}>
        <motion.div
          className="h-full rounded-full"
          style={{ background: 'var(--accent-grad)' }}
          animate={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      {/* Top navigation bar */}
      <div className="max-w-2xl mx-auto px-5 pt-6 flex items-center justify-between">
        <div>
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="inline-flex items-center gap-1 text-sm font-semibold py-1.5 px-2.5 rounded-lg transition-colors"
              style={{ color: 'var(--text-2)', background: 'var(--surface-3)' }}
            >
              <ChevronLeft size={16} /> Back
            </button>
          ) : (
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
              Study Flow AI
            </span>
          )}
        </div>
        <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--text-3)' }}>
          Step {step + 1} of {TOTAL_STEPS}
        </span>
      </div>

      {/* Centered content container */}
      <div className="min-h-[calc(100dvh-72px)] flex items-center justify-center px-5 py-8">
        <AnimatePresence mode="wait">
          {/* STEP 0: Welcome + Name */}
          {step === 0 && (
            <motion.div
              key="step-0"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center text-center max-w-md w-full"
            >
              <img
                src="/logo.png"
                alt="Study Flow AI"
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover mb-6 shadow-md"
              />

              <h1 className="text-3xl sm:text-4xl font-bold mb-2.5" style={{ color: 'var(--text-1)' }}>
                Welcome to{' '}
                <span className="glow-text">Study Flow AI</span>
              </h1>
              <p className="text-sm sm:text-base mb-8" style={{ color: 'var(--text-2)' }}>
                Your AI-powered cognitive performance OS. Let&apos;s personalize your workspace in 30 seconds.
              </p>

              <div className="w-full mb-7 text-left">
                <label
                  className="text-xs uppercase tracking-widest font-semibold block mb-2 text-center"
                  style={{ color: 'var(--text-3)' }}
                >
                  What should we call you?
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && canNext() && setStep(1)}
                  placeholder="Enter your name..."
                  autoFocus
                  className="input-premium text-center text-base sm:text-lg font-semibold"
                  style={{ height: 52 }}
                />
              </div>

              <NextButton disabled={!canNext()} onClick={() => setStep(1)} label="Continue" />

              <div className="flex gap-6 mt-9 text-xs" style={{ color: 'var(--text-3)' }}>
                {[
                  { icon: Flame,  text: 'Streak System' },
                  { icon: Zap,    text: 'XP & Levels' },
                  { icon: Target, text: 'AI Planner' },
                ].map(({ icon: Icon, text }) => (
                  <div key={text} className="flex flex-col items-center gap-1.5">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center"
                      style={{ background: 'var(--accent-subtle)' }}
                    >
                      <Icon size={16} style={{ color: 'var(--accent)' }} />
                    </div>
                    <span className="font-medium">{text}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* STEP 1: Choose Exam */}
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center text-center max-w-2xl w-full"
            >
              <StepIcon icon={GraduationCap} color="from-amber-500 to-orange-500" />
              <h2 className="text-2xl sm:text-3xl font-bold mb-1.5" style={{ color: 'var(--text-1)' }}>
                What are you preparing for?
              </h2>
              <p className="text-sm mb-6" style={{ color: 'var(--text-3)' }}>
                We&apos;ll tailor your subjects and insights around your goal.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3 w-full mb-7">
                {EXAMS.map((ex) => {
                  const active = exam === ex.id;
                  return (
                    <motion.button
                      key={ex.id}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => handleSelectExam(ex.id)}
                      className="p-3 rounded-xl border text-center relative transition-colors"
                      style={{
                        background: active ? 'var(--accent-subtle)' : 'var(--surface-2)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-default)',
                        boxShadow: 'var(--shadow-sm)',
                      }}
                    >
                      <div className="text-2xl mb-1">{ex.icon}</div>
                      <div className="text-xs font-bold" style={{ color: 'var(--text-1)' }}>{ex.label}</div>
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-3)' }}>{ex.desc}</div>
                      {active && (
                        <div
                          className="absolute top-2 right-2 w-4 h-4 rounded-full flex items-center justify-center"
                          style={{ background: 'var(--accent)' }}
                        >
                          <Check size={10} className="text-white" />
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </div>

              <NextButton disabled={!canNext()} onClick={() => setStep(2)} label="Next" />
            </motion.div>
          )}

          {/* STEP 2: Select Subjects */}
          {step === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center text-center max-w-xl w-full"
            >
              <StepIcon icon={BookOpen} color="from-cyan-500 to-blue-500" />
              <h2 className="text-2xl sm:text-3xl font-bold mb-1.5" style={{ color: 'var(--text-1)' }}>
                Your subjects
              </h2>
              <p className="text-sm mb-6" style={{ color: 'var(--text-3)' }}>
                Tap to toggle subjects — you can update these anytime.
              </p>

              <div className="flex flex-wrap justify-center gap-2.5 w-full mb-6">
                {(SUBJECTS_MAP[exam ?? 'other'] ?? SUBJECTS_MAP.other).map((sub) => {
                  const selected = subjects.includes(sub);
                  return (
                    <motion.button
                      key={sub}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => toggleSubject(sub)}
                      className="px-4 py-2.5 rounded-xl font-semibold text-sm border transition-colors"
                      style={{
                        background: selected ? 'var(--accent-subtle)' : 'var(--surface-2)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border-default)',
                        color: selected ? 'var(--accent)' : 'var(--text-2)',
                        boxShadow: 'var(--shadow-sm)',
                      }}
                    >
                      {selected && <Check size={14} className="inline mr-1.5 -mt-0.5" />}
                      {sub}
                    </motion.button>
                  );
                })}
              </div>

              <p className="text-xs mb-6 font-medium" style={{ color: 'var(--text-3)' }}>
                {subjects.length} subject{subjects.length !== 1 ? 's' : ''} selected
              </p>

              <NextButton disabled={!canNext()} onClick={() => setStep(3)} label="Next" />
            </motion.div>
          )}

          {/* STEP 3: Daily Target */}
          {step === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center text-center max-w-md w-full"
            >
              <StepIcon icon={Clock} color="from-indigo-500 to-violet-500" />
              <h2 className="text-2xl sm:text-3xl font-bold mb-1.5" style={{ color: 'var(--text-1)' }}>
                Daily study goal?
              </h2>
              <p className="text-sm mb-6" style={{ color: 'var(--text-3)' }}>
                Set a realistic target — your dashboard ring tracks this every day.
              </p>

              <div className="flex flex-col gap-2.5 w-full mb-7">
                {DAILY_TARGETS.map((t) => {
                  const active = dailyTarget === t.id;
                  return (
                    <motion.button
                      key={t.id}
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setDailyTarget(t.id)}
                      className="flex items-center gap-3.5 p-3.5 rounded-2xl border text-left transition-colors"
                      style={{
                        background: active ? 'var(--accent-subtle)' : 'var(--surface-2)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-default)',
                        boxShadow: 'var(--shadow-sm)',
                      }}
                    >
                      <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${t.color} flex-shrink-0 flex items-center justify-center`}>
                        <span className="text-white font-extrabold text-sm">{t.label.split(' ')[0]}</span>
                      </div>
                      <div className="flex-1">
                        <div className="font-bold text-sm sm:text-base" style={{ color: 'var(--text-1)' }}>{t.label}</div>
                        <div className="text-xs" style={{ color: 'var(--text-3)' }}>{t.desc}</div>
                      </div>
                      {active && (
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                          style={{ background: 'var(--accent)' }}
                        >
                          <Check size={14} className="text-white" />
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </div>

              {notifPermission !== 'granted' && (
                <button
                  type="button"
                  onClick={() => setEnableReminders((v) => !v)}
                  className="w-full p-3.5 rounded-2xl border flex items-center gap-3 text-left mb-6 transition-colors"
                  style={{
                    background: enableReminders ? 'var(--accent-subtle)' : 'var(--surface-2)',
                    borderColor: enableReminders ? 'var(--accent)' : 'var(--border-default)',
                  }}
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'var(--surface-1)', color: 'var(--accent)' }}
                  >
                    <Bell size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--text-1)' }}>
                      Enable Background Study Reminders
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>
                      Smart streak guard &amp; timer completion alerts
                    </div>
                  </div>
                  <div
                    className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0"
                    style={{
                      background: enableReminders ? 'var(--accent)' : 'transparent',
                      borderColor: enableReminders ? 'var(--accent)' : 'var(--border-strong)',
                    }}
                  >
                    {enableReminders && <Check size={12} className="text-white" />}
                  </div>
                </button>
              )}

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handleFinish}
                disabled={!canNext() || saving}
                className="btn-primary w-full sm:w-auto px-8"
                style={{ height: 50, fontSize: 16 }}
              >
                {saving ? 'Saving workspace...' : `Let's go, ${name.trim().split(' ')[0] || 'Scholar'}!`}
                <Sparkles size={18} />
              </motion.button>

              <p className="text-xs mt-4" style={{ color: 'var(--text-3)' }}>
                You can update your profile anytime.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function StepIcon({ icon: Icon, color }: { icon: React.ElementType; color: string }) {
  return (
    <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${color} flex items-center justify-center mb-5 shadow-md`}>
      <Icon size={26} className="text-white" />
    </div>
  );
}

function NextButton({ disabled, onClick, label }: { disabled: boolean; onClick: () => void; label: string }) {
  return (
    <motion.button
      type="button"
      whileTap={disabled ? {} : { scale: 0.97 }}
      onClick={onClick}
      disabled={disabled}
      className="btn-primary w-full sm:w-auto px-8"
      style={{ height: 48, fontSize: 15 }}
    >
      {label} <ChevronRight size={18} />
    </motion.button>
  );
}
