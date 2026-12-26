'use client';

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useMistakeStore, ERROR_REASON_MAP, generateAiGoldenRule, type MistakeLog } from '@/store/useMistakeStore';
import { useTimerStore } from '@/store/useTimerStore';
import type { PageId } from '@/components/Sidebar';
import { ProgressRing } from '@/components/VisualRing';
import {
  BookMarked,
  Plus,
  Sparkles,
  CheckCircle2,
  Trash2,
  Search,
  Brain,
  Repeat,
  Lightbulb,
  X,
  Camera,
  MessageSquare,
  CalendarClock,
  Eye,
} from 'lucide-react';
import MistakeScannerModal from './MistakeScannerModal';

const RADAR_BAR_COLORS: Record<string, string> = {
  conceptual: 'var(--accent)',
  calculation: '#d97706',
  time: '#dc2626',
  misread: '#0284c7',
  formula: '#059669',
};

const INTERVAL_DAYS = [1, 3, 7, 14, 30];

export default function MistakeNotebook({
  setCurrentPage,
}: {
  setCurrentPage?: (page: PageId) => void;
}) {
  const { user, showNotification, updateXP, openTutorWithMistake } = useTimerStore();
  const { mistakes, fetchMistakes, addMistake, updateReviewStage, deleteMistake } = useMistakeStore();

  const [activeTab, setActiveTab] = useState<'my_mistakes' | 'revision' | 'insights'>('my_mistakes');
  const [composerOpen, setComposerOpen] = useState(false);
  const [revealedCards, setRevealedCards] = useState<Record<string, boolean>>({});

  // Form State
  const [subject, setSubject] = useState('Physics');
  const [chapter, setChapter] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [errorReason, setErrorReason] = useState<'conceptual' | 'calculation' | 'time' | 'misread' | 'formula'>('calculation');
  const [aiTakeaway, setAiTakeaway] = useState('');
  const [solutionNotes, setSolutionNotes] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSubject, setFilterSubject] = useState('All');

  useEffect(() => {
    if (user) {
      fetchMistakes(user.id);
    }
  }, [user, fetchMistakes]);

  const handleGenerateAi = () => {
    if (!questionText.trim()) {
      showNotification('Missing Question', 'Type or paste your question first to generate a rule.', 'warning');
      return;
    }
    setIsGeneratingAi(true);
    setTimeout(() => {
      const generatedRule = generateAiGoldenRule(subject, chapter || 'General', questionText, errorReason);
      setAiTakeaway(generatedRule);
      setIsGeneratingAi(false);
    }, 350);
  };

  const handleApplyScannedData = (data: any) => {
    if (data.subject) setSubject(data.subject);
    if (data.chapter) setChapter(data.chapter);
    if (data.question_text) setQuestionText(data.question_text);
    if (data.correct_answer) setCorrectAnswer(data.correct_answer);
    if (data.error_reason) setErrorReason(data.error_reason);
    if (data.ai_takeaway) setAiTakeaway(data.ai_takeaway);
    if (data.solution_notes) setSolutionNotes(data.solution_notes);
    setActiveTab('my_mistakes');
    setComposerOpen(true);
    showNotification('OCR Applied', 'Review the extracted mistake and save it to your Vault.', 'success');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !questionText.trim()) return;

    const finalTakeaway =
      aiTakeaway.trim() || generateAiGoldenRule(subject, chapter || 'General', questionText, errorReason);

    await addMistake(user.id, {
      subject,
      chapter: chapter.trim() || 'General Concept',
      question_text: questionText.trim(),
      correct_answer: correctAnswer.trim() || undefined,
      error_reason: errorReason,
      ai_takeaway: finalTakeaway,
      solution_notes: solutionNotes.trim() || undefined,
    });

    setQuestionText('');
    setCorrectAnswer('');
    setChapter('');
    setSolutionNotes('');
    setAiTakeaway('');
    setComposerOpen(false);

    await updateXP(15);
    showNotification('Saved to Mistake Vault', 'First spaced-repetition review scheduled for tomorrow.', 'success');
  };

  const now = new Date();
  const revisionQueue = useMemo(
    () => mistakes.filter((m) => new Date(m.next_review_at) <= now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mistakes]
  );

  const handleReviewAction = async (m: MistakeLog, gotItRight: boolean) => {
    await updateReviewStage(m.id, gotItRight);
    if (gotItRight) {
      const nextStage = Math.min(m.review_stage + 1, INTERVAL_DAYS.length - 1);
      const nextDays = INTERVAL_DAYS[nextStage];
      await updateXP(20);
      showNotification('Review Mastered', `Rescheduled automatically in ${nextDays} day${nextDays > 1 ? 's' : ''}.`, 'success');
    } else {
      showNotification('Queued for Tomorrow', 'Reset to Stage 1 for a fresh look tomorrow.', 'warning');
    }
  };

  const handleAskTutor = (m: MistakeLog) => {
    openTutorWithMistake(m);
    setCurrentPage?.('tutor');
  };

  const totalMistakes = mistakes.length;
  const masteredCount = mistakes.filter((m) => m.review_stage >= 3).length;

  const reasonCounts: Record<string, number> = {
    conceptual: 0,
    calculation: 0,
    time: 0,
    misread: 0,
    formula: 0,
  };
  const subjectCounts: Record<string, number> = {};

  mistakes.forEach((m) => {
    if (reasonCounts[m.error_reason] !== undefined) reasonCounts[m.error_reason]++;
    subjectCounts[m.subject] = (subjectCounts[m.subject] || 0) + 1;
  });

  const topWeakSubject = Object.entries(subjectCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';

  const filteredMistakes = mistakes.filter((m) => {
    const matchesSubject = filterSubject === 'All' || m.subject === filterSubject;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      m.question_text.toLowerCase().includes(q) ||
      m.chapter.toLowerCase().includes(q) ||
      m.subject.toLowerCase().includes(q);
    return matchesSubject && matchesSearch;
  });

  const upcomingSchedule = [...mistakes]
    .filter((m) => new Date(m.next_review_at) > now)
    .sort((a, b) => new Date(a.next_review_at).getTime() - new Date(b.next_review_at).getTime())
    .slice(0, 5);

  return (
    <div className="page-shell space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pr-11 md:pr-0">
        <div className="flex items-center gap-4">
          <ProgressRing
            value={totalMistakes > 0 ? Math.round((masteredCount / totalMistakes) * 100) : 100}
            size={62}
            strokeWidth={6}
            color="var(--color-success)"
            label={totalMistakes > 0 ? `${Math.round((masteredCount / totalMistakes) * 100)}%` : '0%'}
            sublabel="Mastery"
          />
          <div>
            <p className="section-eyebrow">Mistake Vault</p>
            <h1 className="page-title mt-1">Turn Errors into Mastery</h1>
            <p className="page-subtitle font-mono-stat text-xs">
              {totalMistakes} logged · {revisionQueue.length} due today · Spaced repetition
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsScannerOpen(true)}
            className="btn-secondary h-10 px-3.5 text-xs"
          >
            <Camera size={14} /> Snap Photo
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('my_mistakes');
              setComposerOpen((o) => !o);
            }}
            className="btn-primary h-10 px-4 text-xs"
          >
            <Plus size={14} /> {composerOpen ? 'Close Form' : 'Add Mistake'}
          </button>
        </div>
      </header>

      {/* 3 Clean Navigation Tabs */}
      <div
        className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl border w-fit"
        style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
      >
        {[
          { id: 'my_mistakes', label: `My Mistakes (${totalMistakes})`, icon: BookMarked },
          { id: 'revision', label: `Revision Queue (${revisionQueue.length})`, icon: Repeat },
          { id: 'insights', label: 'Insights', icon: Brain },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all"
              style={{
                background: active ? 'var(--accent)' : 'transparent',
                color: active ? '#ffffff' : 'var(--text-2)',
              }}
            >
              <tab.icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MY MISTAKES */}
      {activeTab === 'my_mistakes' && (
        <div className="space-y-4">
          <AnimatePresence>
            {composerOpen && (
              <motion.form
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                onSubmit={handleFormSubmit}
                className="card p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold" style={{ color: 'var(--text-1)' }}>
                    Add Mistake to Vault
                  </h2>
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    className="p-1.5 rounded-lg"
                    style={{ color: 'var(--text-3)' }}
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] uppercase tracking-wider font-semibold block mb-1" style={{ color: 'var(--text-3)' }}>
                      Subject
                    </label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="input-premium text-base sm:text-sm"
                      style={{ height: 42 }}
                    >
                      <option value="Physics">Physics</option>
                      <option value="Chemistry">Chemistry</option>
                      <option value="Mathematics">Mathematics</option>
                      <option value="Biology">Biology</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] uppercase tracking-wider font-semibold block mb-1" style={{ color: 'var(--text-3)' }}>
                      Chapter / Topic
                    </label>
                    <input
                      type="text"
                      value={chapter}
                      onChange={(e) => setChapter(e.target.value)}
                      placeholder="e.g. Rotational Dynamics"
                      className="input-premium text-base sm:text-sm"
                      style={{ height: 42 }}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] uppercase tracking-wider font-semibold block mb-1" style={{ color: 'var(--text-3)' }}>
                      Root Cause
                    </label>
                    <select
                      value={errorReason}
                      onChange={(e) => setErrorReason(e.target.value as any)}
                      className="input-premium text-base sm:text-sm"
                      style={{ height: 42 }}
                    >
                      {Object.entries(ERROR_REASON_MAP).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.icon} {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] uppercase tracking-wider font-semibold block mb-1" style={{ color: 'var(--text-3)' }}>
                    Question / Problem Statement *
                  </label>
                  <textarea
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    placeholder="Type or paste the question you got wrong..."
                    rows={3}
                    required
                    className="w-full rounded-xl border p-3 text-base sm:text-sm outline-none"
                    style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)', color: 'var(--text-1)' }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] uppercase tracking-wider font-semibold block mb-1" style={{ color: 'var(--text-3)' }}>
                      Correct Answer / Key Step
                    </label>
                    <input
                      type="text"
                      value={correctAnswer}
                      onChange={(e) => setCorrectAnswer(e.target.value)}
                      placeholder="e.g. a = (5/7) g sin θ"
                      className="input-premium text-base sm:text-sm"
                      style={{ height: 42 }}
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: 'var(--text-3)' }}>
                        Golden Rule Takeaway
                      </label>
                      <button
                        type="button"
                        onClick={handleGenerateAi}
                        disabled={isGeneratingAi}
                        className="text-[11px] font-bold"
                        style={{ color: 'var(--accent)' }}
                      >
                        {isGeneratingAi ? 'Generating...' : 'Auto-Generate'}
                      </button>
                    </div>
                    <input
                      type="text"
                      value={aiTakeaway}
                      onChange={(e) => setAiTakeaway(e.target.value)}
                      placeholder="Short rule to remember next time..."
                      className="input-premium text-base sm:text-sm"
                      style={{ height: 42 }}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setComposerOpen(false)} className="btn-secondary h-10 px-4 text-xs">
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary h-10 px-5 text-xs">
                    <Sparkles size={14} /> Save &amp; Schedule Review
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Search + Subject Filter */}
          <div className="flex flex-col sm:flex-row gap-3 justify-between sm:items-center">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-3)' }} size={16} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search mistakes or chapters..."
                className="input-premium pl-10 text-base sm:text-sm"
                style={{ height: 42 }}
              />
            </div>

            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="input-premium w-full sm:w-44 text-base sm:text-sm"
              style={{ height: 42 }}
            >
              <option value="All">All Subjects</option>
              <option value="Physics">Physics</option>
              <option value="Chemistry">Chemistry</option>
              <option value="Mathematics">Mathematics</option>
              <option value="Biology">Biology</option>
            </select>
          </div>

          {filteredMistakes.length === 0 ? (
            <div className="card p-10 text-center space-y-2">
              <p className="text-sm font-semibold" style={{ color: 'var(--text-2)' }}>
                No mistakes match your filter
              </p>
              <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                Click “Add Mistake” or “Snap Photo” above to log one cleanly.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredMistakes.map((item) => {
                const reasonInfo = ERROR_REASON_MAP[item.error_reason] || ERROR_REASON_MAP.conceptual;
                const isDue = new Date(item.next_review_at) <= now;
                return (
                  <div key={item.id} className="card p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="badge" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
                          {item.subject}
                        </span>
                        <span className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                          {item.chapter}
                        </span>
                        <span className="badge">
                          {reasonInfo.icon} {reasonInfo.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                          style={{
                            background: isDue ? 'rgba(217,119,6,0.12)' : 'var(--surface-3)',
                            color: isDue ? 'var(--color-warning)' : 'var(--text-2)',
                          }}
                        >
                          {isDue
                            ? 'Due for Review'
                            : `Next: ${new Date(item.next_review_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}`}
                        </span>
                        <button
                          onClick={() => deleteMistake(item.id)}
                          className="p-1.5 rounded-lg transition-colors"
                          style={{ color: 'var(--text-3)' }}
                          aria-label="Delete mistake"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed font-medium" style={{ color: 'var(--text-1)' }}>
                      {item.question_text}
                    </p>

                    {item.correct_answer && (
                      <div
                        className="text-xs p-3 rounded-xl border"
                        style={{ background: 'rgba(5,150,105,0.06)', borderColor: 'rgba(5,150,105,0.18)', color: 'var(--text-1)' }}
                      >
                        <strong style={{ color: 'var(--color-success)' }}>Solution:</strong> {item.correct_answer}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-xs truncate max-w-xl" style={{ color: 'var(--text-2)' }}>
                        {item.ai_takeaway ? `💡 ${item.ai_takeaway}` : `Stage ${item.review_stage + 1} of 5`}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleAskTutor(item)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors shrink-0"
                        style={{
                          background: 'var(--surface-3)',
                          borderColor: 'var(--border-default)',
                          color: 'var(--accent)',
                        }}
                      >
                        <MessageSquare size={13} /> Explain with Nova
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REVISION QUEUE (SPACED REPETITION) */}
      {activeTab === 'revision' && (
        <div>
          {revisionQueue.length === 0 ? (
            <div className="card p-10 text-center space-y-3">
              <CheckCircle2 size={42} className="mx-auto" style={{ color: 'var(--color-success)' }} />
              <h3 className="text-lg font-bold" style={{ color: 'var(--text-1)' }}>
                Revision Queue Clear
              </h3>
              <p className="max-w-md mx-auto text-xs sm:text-sm" style={{ color: 'var(--text-2)' }}>
                All due spaced-repetition cards are finished. Upcoming mistakes will resurface automatically on schedule.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {revisionQueue.map((item) => {
                const isRevealed = Boolean(revealedCards[item.id]);
                const nextInterval = INTERVAL_DAYS[Math.min(item.review_stage + 1, INTERVAL_DAYS.length - 1)];

                return (
                  <div key={item.id} className="card p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="badge" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
                          {item.subject}
                        </span>
                        <span className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                          {item.chapter}
                        </span>
                      </div>
                      <span className="text-xs font-semibold" style={{ color: 'var(--text-3)' }}>
                        Stage {item.review_stage + 1} / 5
                      </span>
                    </div>

                    <div className="p-4 rounded-xl border" style={{ background: 'var(--surface-3)', borderColor: 'var(--border-subtle)' }}>
                      <p className="text-sm sm:text-base font-medium leading-relaxed" style={{ color: 'var(--text-1)' }}>
                        {item.question_text}
                      </p>
                    </div>

                    {!isRevealed ? (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setRevealedCards((prev) => ({ ...prev, [item.id]: true }))}
                          className="btn-secondary h-10 px-4 text-xs"
                        >
                          <Eye size={14} /> Reveal Solution &amp; Golden Rule
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAskTutor(item)}
                          className="text-xs font-semibold px-3 py-2 inline-flex items-center gap-1.5"
                          style={{ color: 'var(--accent)' }}
                        >
                          <MessageSquare size={13} /> Stuck? Ask Nova
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {item.correct_answer && (
                          <div className="p-3.5 rounded-xl border" style={{ background: 'rgba(5,150,105,0.06)', borderColor: 'rgba(5,150,105,0.20)' }}>
                            <div className="text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--color-success)' }}>
                              Correct Solution
                            </div>
                            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-1)' }}>
                              {item.correct_answer}
                            </p>
                          </div>
                        )}
                        {item.ai_takeaway && (
                          <div className="p-3.5 rounded-xl border flex items-start gap-2.5" style={{ background: 'var(--accent-subtle)', borderColor: 'var(--border-default)' }}>
                            <Lightbulb size={16} className="shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                            <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--text-1)' }}>
                              {item.ai_takeaway}
                            </p>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                          <button
                            type="button"
                            onClick={() => handleAskTutor(item)}
                            className="text-xs font-semibold inline-flex items-center gap-1.5"
                            style={{ color: 'var(--accent)' }}
                          >
                            <MessageSquare size={13} /> Deep-Dive in Nova
                          </button>

                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleReviewAction(item, false)}
                              className="px-4 py-2 rounded-xl text-xs font-bold border"
                              style={{ background: 'rgba(220,38,38,0.08)', borderColor: 'rgba(220,38,38,0.22)', color: 'var(--color-danger)' }}
                            >
                              Needs Review (1d)
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewAction(item, true)}
                              className="px-4 py-2 rounded-xl text-xs font-bold text-white"
                              style={{ background: 'var(--color-success)' }}
                            >
                              Got It (+{nextInterval}d)
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: INSIGHTS */}
      {activeTab === 'insights' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            {[
              { label: 'Total Logged', value: String(totalMistakes) },
              { label: 'Due Today', value: String(revisionQueue.length) },
              { label: 'Mastered (Stage 4+)', value: String(masteredCount) },
              { label: 'Top Focus Subject', value: topWeakSubject },
            ].map((s) => (
              <div key={s.label} className="card p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                  {s.label}
                </div>
                <div className="text-xl font-bold mt-1" style={{ color: 'var(--text-1)' }}>
                  {s.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-bold" style={{ color: 'var(--text-1)' }}>
                Error Pattern Breakdown
              </h2>
              <div className="space-y-3.5">
                {Object.entries(ERROR_REASON_MAP).map(([key, info]) => {
                  const count = reasonCounts[key] || 0;
                  const pct = totalMistakes > 0 ? Math.round((count / totalMistakes) * 100) : 0;
                  return (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span style={{ color: 'var(--text-1)' }}>
                          {info.icon} {info.label}
                        </span>
                        <span className="tabular-nums" style={{ color: 'var(--accent)' }}>
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-3)' }}>
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, background: RADAR_BAR_COLORS[key] || 'var(--accent)' }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
                <CalendarClock size={17} style={{ color: 'var(--accent)' }} /> Upcoming Revision Schedule
              </h2>
              {upcomingSchedule.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                  No future scheduled reviews yet — complete items in Revision Queue to schedule next intervals automatically.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {upcomingSchedule.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl flex items-center justify-between gap-3"
                      style={{ background: 'var(--surface-3)' }}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate" style={{ color: 'var(--text-1)' }}>
                          {m.subject} · {m.chapter}
                        </div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--text-2)' }}>
                          {m.question_text}
                        </div>
                      </div>
                      <span className="text-[11px] font-bold shrink-0" style={{ color: 'var(--accent)' }}>
                        {new Date(m.next_review_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <MistakeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onApplyToForm={handleApplyScannedData}
      />
    </div>
  );
}
