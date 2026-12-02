'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useMistakeStore, ERROR_REASON_MAP, generateAiGoldenRule } from '@/store/useMistakeStore';
import { useTimerStore } from '@/store/useTimerStore';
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
} from 'lucide-react';
import MistakeScannerModal from './MistakeScannerModal';

const RADAR_BAR_COLORS: Record<string, string> = {
  conceptual: 'var(--accent)',
  calculation: '#d97706',
  time: '#dc2626',
  misread: '#0284c7',
  formula: '#059669',
};

export default function MistakeNotebook() {
  const { user, showNotification, updateXP } = useTimerStore();
  const { mistakes, fetchMistakes, addMistake, updateReviewStage, deleteMistake } = useMistakeStore();

  const [activeTab, setActiveTab] = useState<'log' | 'revision' | 'radar' | 'all'>('revision');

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
      showNotification('Missing Question', 'Type or paste your question first to generate an AI rule.', 'warning');
      return;
    }
    setIsGeneratingAi(true);
    setTimeout(() => {
      const generatedRule = generateAiGoldenRule(subject, chapter || 'General', questionText, errorReason);
      setAiTakeaway(generatedRule);
      setIsGeneratingAi(false);
      showNotification('AI Golden Rule Generated', 'Actionable takeaway attached to this log.', 'success');
    }, 500);
  };

  const handleApplyScannedData = (data: any) => {
    if (data.subject) setSubject(data.subject);
    if (data.chapter) setChapter(data.chapter);
    if (data.question_text) setQuestionText(data.question_text);
    if (data.correct_answer) setCorrectAnswer(data.correct_answer);
    if (data.error_reason) setErrorReason(data.error_reason);
    if (data.ai_takeaway) setAiTakeaway(data.ai_takeaway);
    if (data.solution_notes) setSolutionNotes(data.solution_notes);
    setActiveTab('log');
    showNotification('OCR Data Applied', 'Review the pre-filled fields and click Save.', 'success');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !questionText.trim()) return;

    let finalTakeaway = aiTakeaway;
    if (!finalTakeaway) {
      finalTakeaway = generateAiGoldenRule(subject, chapter || 'General', questionText, errorReason);
    }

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

    await updateXP(15);
    showNotification('Saved to Error Matrix', '+15 XP earned for analyzing your mistake.', 'success');
    setActiveTab('revision');
  };

  const today = new Date();
  const revisionQueue = mistakes.filter((m) => new Date(m.next_review_at) <= today);

  const handleReviewAction = async (id: string, gotItRight: boolean) => {
    await updateReviewStage(id, gotItRight);
    if (gotItRight) {
      await updateXP(20);
      showNotification('Mastered', '+20 XP! Review interval increased.', 'success');
    } else {
      showNotification('Needs Practice', 'Scheduled for review again tomorrow.', 'warning');
    }
  };

  const totalMistakes = mistakes.length;
  const reasonCounts: Record<string, number> = {
    conceptual: 0,
    calculation: 0,
    time: 0,
    misread: 0,
    formula: 0,
  };
  mistakes.forEach((m) => {
    if (reasonCounts[m.error_reason] !== undefined) {
      reasonCounts[m.error_reason]++;
    }
  });

  const filteredMistakes = mistakes.filter((m) => {
    const matchesSearch =
      m.question_text.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.chapter.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSubject = filterSubject === 'All' || m.subject === filterSubject;
    return matchesSearch && matchesSubject;
  });

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pr-11 md:pr-0">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
            style={{ background: 'var(--accent-grad)' }}
          >
            <BookMarked size={22} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-1)' }}>
              Error Matrix
            </h1>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-3)' }}>
              Turn mock-test mistakes into spaced-repetition mastery.
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsScannerOpen(true)}
          className="btn-primary text-xs sm:text-sm self-start md:self-auto"
          style={{ height: 40, padding: '0 16px' }}
        >
          <Camera size={16} />
          <span>Snap &amp; Solve Photo</span>
        </button>
      </div>

      {/* Tab Selector */}
      <div
        className="flex p-1.5 rounded-2xl border overflow-x-auto no-scrollbar gap-1"
        style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
      >
        {[
          { id: 'revision', label: `Revision (${revisionQueue.length})`, icon: Repeat },
          { id: 'log', label: 'Log Mistake', icon: Plus },
          { id: 'radar', label: 'Mistake Radar', icon: Brain },
          { id: 'all', label: `All Logs (${mistakes.length})`, icon: BookMarked },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
              style={{
                background: active ? 'var(--accent)' : 'transparent',
                color: active ? '#fff' : 'var(--text-2)',
              }}
            >
              <tab.icon size={15} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 1. REVISION QUEUE TAB */}
      {activeTab === 'revision' && (
        <div>
          {revisionQueue.length === 0 ? (
            <div className="card p-10 sm:p-12 text-center space-y-3">
              <CheckCircle2 size={44} className="mx-auto" style={{ color: 'var(--color-success)' }} />
              <h3 className="text-xl font-bold" style={{ color: 'var(--text-1)' }}>
                Revision Queue Clear
              </h3>
              <p className="max-w-md mx-auto text-xs sm:text-sm" style={{ color: 'var(--text-3)' }}>
                No mistake reviews due right now. Log a wrong question from your latest mock test to keep sharp.
              </p>
              <button
                onClick={() => setActiveTab('log')}
                className="btn-primary inline-flex mt-2"
                style={{ height: 42 }}
              >
                <Plus size={16} /> Log a Mistake
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base sm:text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
                  <Repeat size={17} style={{ color: 'var(--accent)' }} />
                  Due Today ({revisionQueue.length})
                </h2>
                <span className="badge" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
                  +20 XP per review
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {revisionQueue.map((item) => {
                  const reasonInfo = ERROR_REASON_MAP[item.error_reason] || ERROR_REASON_MAP.conceptual;

                  return (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="card p-5 sm:p-6 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="badge" style={{ background: 'var(--surface-4)', color: 'var(--text-1)' }}>
                            {item.subject}
                          </span>
                          <span className="text-sm font-bold" style={{ color: 'var(--text-2)' }}>
                            {item.chapter}
                          </span>
                        </div>
                        <span className="badge">
                          <span>{reasonInfo.icon}</span>
                          <span>{reasonInfo.label}</span>
                        </span>
                      </div>

                      {/* Question */}
                      <div
                        className="p-4 rounded-xl border"
                        style={{ background: 'var(--surface-3)', borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="text-[11px] uppercase tracking-wider font-semibold mb-1" style={{ color: 'var(--text-3)' }}>
                          Question
                        </div>
                        <p className="text-sm sm:text-base font-medium leading-relaxed" style={{ color: 'var(--text-1)' }}>
                          {item.question_text}
                        </p>
                      </div>

                      {/* Correct Answer */}
                      {item.correct_answer && (
                        <div
                          className="p-3.5 rounded-xl border"
                          style={{ background: 'rgba(5,150,105,0.07)', borderColor: 'rgba(5,150,105,0.22)' }}
                        >
                          <div className="text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--color-success)' }}>
                            Correct Solution
                          </div>
                          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-1)' }}>
                            {item.correct_answer}
                          </p>
                        </div>
                      )}

                      {/* AI Golden Rule */}
                      {item.ai_takeaway && (
                        <div
                          className="p-4 rounded-xl border flex items-start gap-3"
                          style={{ background: 'var(--accent-subtle)', borderColor: 'var(--border-default)' }}
                        >
                          <Lightbulb size={18} className="shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                          <div>
                            <div className="text-[11px] font-bold uppercase tracking-wider mb-0.5" style={{ color: 'var(--accent)' }}>
                              AI Golden Rule
                            </div>
                            <p className="text-xs sm:text-sm leading-relaxed font-medium" style={{ color: 'var(--text-1)' }}>
                              {item.ai_takeaway}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      <div
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <span className="text-xs font-medium" style={{ color: 'var(--text-3)' }}>
                          Spaced Repetition Stage {item.review_stage + 1} of 5
                        </span>
                        <div className="flex gap-2.5 w-full sm:w-auto">
                          <button
                            onClick={() => handleReviewAction(item.id, false)}
                            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm border flex items-center justify-center gap-1.5"
                            style={{
                              background: 'rgba(220,38,38,0.08)',
                              borderColor: 'rgba(220,38,38,0.25)',
                              color: 'var(--color-danger)',
                            }}
                          >
                            <X size={15} /> Still Tricky
                          </button>
                          <button
                            onClick={() => handleReviewAction(item.id, true)}
                            className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white flex items-center justify-center gap-1.5"
                            style={{ background: 'var(--color-success)' }}
                          >
                            <CheckCircle2 size={15} /> Got It (+20 XP)
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. LOG NEW MISTAKE TAB */}
      {activeTab === 'log' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base sm:text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
              <Plus size={18} style={{ color: 'var(--accent)' }} /> Log a Mistake
            </h2>
            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="btn-secondary text-xs"
              style={{ height: 34, padding: '0 12px' }}
            >
              <Camera size={14} /> Snap Photo Instead
            </button>
          </div>

          {/* Scanner Banner */}
          <div
            className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ background: 'var(--accent-subtle)', borderColor: 'var(--border-default)' }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                style={{ background: 'var(--accent)' }}
              >
                <Camera size={17} />
              </div>
              <div>
                <div className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                  Scan from photo or screenshot
                </div>
                <p className="text-xs" style={{ color: 'var(--text-2)' }}>
                  Gemini Vision extracts the question, solution, and AI rule automatically.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="btn-primary text-xs shrink-0"
              style={{ height: 36, padding: '0 14px' }}
            >
              <Sparkles size={13} /> Open Scanner
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] uppercase tracking-wider mb-1.5 block font-semibold" style={{ color: 'var(--text-3)' }}>
                  Subject
                </label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="input-premium text-base sm:text-sm"
                >
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="Biology">Biology</option>
                  <option value="General Prep">General / Aptitude</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider mb-1.5 block font-semibold" style={{ color: 'var(--text-3)' }}>
                  Chapter / Topic
                </label>
                <input
                  type="text"
                  value={chapter}
                  onChange={(e) => setChapter(e.target.value)}
                  placeholder="e.g. Rotational Motion"
                  className="input-premium text-base sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] uppercase tracking-wider mb-2 block font-semibold" style={{ color: 'var(--text-3)' }}>
                Root Cause
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {Object.entries(ERROR_REASON_MAP).map(([key, info]) => {
                  const selected = errorReason === key;
                  return (
                    <button
                      type="button"
                      key={key}
                      onClick={() => setErrorReason(key as any)}
                      className="p-3 rounded-xl border text-left flex items-start gap-2.5 transition-colors"
                      style={{
                        background: selected ? 'var(--accent-subtle)' : 'var(--surface-3)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border-default)',
                      }}
                    >
                      <span className="text-xl shrink-0">{info.icon}</span>
                      <div>
                        <div className="font-bold text-xs sm:text-sm" style={{ color: selected ? 'var(--accent)' : 'var(--text-1)' }}>
                          {info.label}
                        </div>
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-3)' }}>
                          {info.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[11px] uppercase tracking-wider mb-1.5 block font-semibold" style={{ color: 'var(--text-3)' }}>
                Question / Mistake Statement *
              </label>
              <textarea
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="Type or paste the question..."
                rows={3}
                required
                className="w-full rounded-xl border p-3.5 text-base sm:text-sm outline-none custom-scrollbar"
                style={{
                  background: 'var(--surface-3)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-1)',
                }}
              />
            </div>

            <div>
              <label className="text-[11px] uppercase tracking-wider mb-1.5 block font-semibold" style={{ color: 'var(--text-3)' }}>
                Correct Answer / Key Concept
              </label>
              <input
                type="text"
                value={correctAnswer}
                onChange={(e) => setCorrectAnswer(e.target.value)}
                placeholder="e.g. Torque = I * alpha"
                className="input-premium text-base sm:text-sm"
              />
            </div>

            <div
              className="p-4 rounded-2xl border space-y-3"
              style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                  <Sparkles size={16} style={{ color: 'var(--accent)' }} />
                  AI Golden Rule Takeaway
                </div>
                <button
                  type="button"
                  onClick={handleGenerateAi}
                  disabled={isGeneratingAi}
                  className="btn-secondary text-xs"
                  style={{ height: 32, padding: '0 12px' }}
                >
                  {isGeneratingAi ? 'Generating...' : 'Auto-Generate Rule'}
                </button>
              </div>
              <textarea
                value={aiTakeaway}
                onChange={(e) => setAiTakeaway(e.target.value)}
                placeholder="Click Auto-Generate Rule or write your personal takeaway..."
                rows={2}
                className="w-full rounded-xl border p-3 text-base sm:text-sm outline-none custom-scrollbar"
                style={{
                  background: 'var(--surface-2)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-1)',
                }}
              />
            </div>

            <button type="submit" className="btn-primary w-full" style={{ height: 48 }}>
              <BookMarked size={17} /> Save to Error Matrix (+15 XP)
            </button>
          </form>
        </motion.div>
      )}

      {/* 3. MISTAKE RADAR TAB */}
      {activeTab === 'radar' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
              <Brain size={18} style={{ color: 'var(--accent)' }} /> Mistake Radar Analytics
            </h2>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-3)' }}>
              Breakdown of why marks are lost in tests. Fix the top category first.
            </p>
          </div>

          {totalMistakes === 0 ? (
            <div className="text-center py-8 text-xs sm:text-sm" style={{ color: 'var(--text-3)' }}>
              No mistakes logged yet.
            </div>
          ) : (
            <div className="space-y-4">
              {Object.entries(ERROR_REASON_MAP).map(([key, info]) => {
                const count = reasonCounts[key] || 0;
                const percentage = totalMistakes > 0 ? Math.round((count / totalMistakes) * 100) : 0;

                return (
                  <div key={key} className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs sm:text-sm font-semibold">
                      <span className="flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
                        <span>{info.icon}</span>
                        <span>{info.label}</span>
                      </span>
                      <span className="tabular-nums font-bold" style={{ color: 'var(--accent)' }}>
                        {count} ({percentage}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full overflow-hidden" style={{ background: 'var(--surface-4)' }}>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${percentage}%` }}
                        transition={{ duration: 0.6 }}
                        className="h-full rounded-full"
                        style={{ background: RADAR_BAR_COLORS[key] || 'var(--accent)' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      )}

      {/* 4. ALL LOGS TAB */}
      {activeTab === 'all' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between sm:items-center">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-3)' }} size={16} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search questions or chapters..."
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
            <div className="card p-10 text-center text-xs sm:text-sm" style={{ color: 'var(--text-3)' }}>
              No mistake logs found matching your filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredMistakes.map((item) => {
                const reasonInfo = ERROR_REASON_MAP[item.error_reason] || ERROR_REASON_MAP.conceptual;

                return (
                  <div key={item.id} className="card p-4 sm:p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="badge" style={{ background: 'var(--surface-4)', color: 'var(--text-1)' }}>
                          {item.subject}
                        </span>
                        <span className="text-sm font-bold" style={{ color: 'var(--text-2)' }}>
                          {item.chapter}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          if (confirm('Delete this mistake log?')) deleteMistake(item.id);
                        }}
                        className="p-1.5 rounded-lg"
                        style={{ color: 'var(--text-3)' }}
                        aria-label="Delete log"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    <p className="text-sm font-medium line-clamp-2" style={{ color: 'var(--text-1)' }}>
                      {item.question_text}
                    </p>

                    {item.ai_takeaway && (
                      <div
                        className="text-xs p-2.5 rounded-xl border"
                        style={{ background: 'var(--accent-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-1)' }}
                      >
                        ⚡ {item.ai_takeaway}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-3)' }}>
                      <span className="flex items-center gap-1">
                        <span>{reasonInfo.icon}</span> {reasonInfo.label}
                      </span>
                      <span>Next Review: {new Date(item.next_review_at).toLocaleDateString('en-IN')}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      )}

      <MistakeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onApplyToForm={handleApplyScannedData}
      />
    </div>
  );
}
