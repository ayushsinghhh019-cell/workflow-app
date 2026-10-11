'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useMistakeStore, ERROR_REASON_MAP, generateAiGoldenRule, MistakeLog } from '@/store/useMistakeStore';
import { useTimerStore } from '@/store/useTimerStore';
import { BookMarked, Plus, Sparkles, CheckCircle2, AlertTriangle, Trash2, Search, Brain, Target, Repeat, Lightbulb, ChevronRight, X, Camera } from 'lucide-react';
import MistakeScannerModal from './MistakeScannerModal';

export default function MistakeNotebook() {
  const { user, showNotification, updateXP } = useTimerStore();
  const { mistakes, loading, fetchMistakes, addMistake, updateReviewStage, deleteMistake } = useMistakeStore();

  const [activeTab, setActiveTab] = useState<'log' | 'revision' | 'radar' | 'all'>('revision');

  // New Mistake Form State
  const [subject, setSubject] = useState('Physics');
  const [chapter, setChapter] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [errorReason, setErrorReason] = useState<'conceptual' | 'calculation' | 'time' | 'misread' | 'formula'>('calculation');
  const [aiTakeaway, setAiTakeaway] = useState('');
  const [solutionNotes, setSolutionNotes] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Search & Filter state for 'All Logs' tab
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSubject, setFilterSubject] = useState('All');

  useEffect(() => {
    if (user) {
      fetchMistakes(user.id);
    }
  }, [user, fetchMistakes]);

  // Handle AI Golden Rule Generation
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
      showNotification('AI Golden Rule Generated! ⚡', 'Actionable takeaway attached to this log.', 'success');
    }, 800);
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
    showNotification('OCR Data Applied! 📝', 'Review the pre-filled fields and click Save.', 'success');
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

    // Reset form
    setQuestionText('');
    setCorrectAnswer('');
    setChapter('');
    setSolutionNotes('');
    setAiTakeaway('');
    
    // Reward student with 15 XP for logging a mistake!
    await updateXP(15);
    showNotification('Saved to Error Matrix! 🧠', '+15 XP earned for analyzing your mistake.', 'success');
    setActiveTab('revision');
  };

  // Filter mistakes due for revision today
  const today = new Date();
  const revisionQueue = mistakes.filter(m => new Date(m.next_review_at) <= today);

  // Handle Revision Review
  const handleReviewAction = async (id: string, gotItRight: boolean) => {
    await updateReviewStage(id, gotItRight);
    if (gotItRight) {
      await updateXP(20);
      showNotification('Nailed It! 🎯', '+20 XP! Review interval increased.', 'success');
    } else {
      showNotification('Needs Practice 🔴', 'Scheduled for review again tomorrow.', 'warning');
    }
  };

  // Calculate Mistake Radar Analytics
  const totalMistakes = mistakes.length;
  const reasonCounts: Record<string, number> = {
    conceptual: 0,
    calculation: 0,
    time: 0,
    misread: 0,
    formula: 0
  };
  mistakes.forEach(m => {
    if (reasonCounts[m.error_reason] !== undefined) {
      reasonCounts[m.error_reason]++;
    }
  });

  // Filtered logs for 'All Logs' tab
  const filteredMistakes = mistakes.filter(m => {
    const matchesSearch = m.question_text.toLowerCase().includes(searchQuery.toLowerCase()) || m.chapter.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSubject = filterSubject === 'All' || m.subject === filterSubject;
    return matchesSearch && matchesSubject;
  });

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full pb-24 md:pb-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-glow-sm">
            <BookMarked size={24} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white to-white/70">
              Error Matrix 🧠
            </h1>
            <p className="text-white/50 text-sm md:text-base font-medium">Turn your mock test mistakes into 100% mastery.</p>
          </div>
        </div>

        {/* Snap & Solve Quick Button + Tab Selector */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <button
            onClick={() => setIsScannerOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-sm shadow-glow-sm border border-purple-400/30 transition-all hover:scale-105"
          >
            <Camera size={16} className="text-amber-300" />
            <span>Snap & Solve 📸</span>
          </button>

        {/* Tab Selector */}
        <div className="flex bg-dark-900/80 p-1.5 rounded-2xl border border-white/10 w-full md:w-auto overflow-x-auto custom-scrollbar">
          {[
            { id: 'revision', label: `Revision (${revisionQueue.length})`, icon: Repeat },
            { id: 'log', label: 'Log Mistake', icon: Plus },
            { id: 'radar', label: 'Mistake Radar', icon: Brain },
            { id: 'all', label: `All Logs (${mistakes.length})`, icon: BookMarked },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                activeTab === tab.id 
                  ? 'bg-purple-600 text-white shadow-glow-sm' 
                  : 'text-white/50 hover:text-white hover:bg-white/5'
              }`}
            >
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </div>

      {/* TABS CONTENT */}

      {/* 1. REVISION QUEUE TAB */}
      {activeTab === 'revision' && (
        <div>
          {revisionQueue.length === 0 ? (
            <div className="text-center p-12 glass-card border-purple-500/20 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-b from-purple-500/5 to-transparent pointer-events-none"></div>
              <CheckCircle2 size={56} className="mx-auto text-emerald-400 mb-4" />
              <h3 className="text-2xl font-extrabold text-white mb-2">Revision Queue Clear! 🎉</h3>
              <p className="text-white/60 max-w-md mx-auto mb-6 text-sm leading-relaxed">
                You have no mistake reviews due right now. Log new wrong questions from your mock tests or DPPs to keep your brain sharp!
              </p>
              <button
                onClick={() => setActiveTab('log')}
                className="bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 px-6 rounded-xl transition-all shadow-glow-sm inline-flex items-center gap-2"
              >
                <Plus size={18} /> Log a Mistake Now
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Repeat size={18} className="text-purple-400" /> Due for Review Today ({revisionQueue.length})
                </h2>
                <span className="text-xs text-purple-400 bg-purple-500/10 px-3 py-1 rounded-full border border-purple-500/30">
                  +20 XP per review
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6">
                {revisionQueue.map((item) => {
                  const reasonInfo = ERROR_REASON_MAP[item.error_reason] || ERROR_REASON_MAP.conceptual;

                  return (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="glass-card p-6 border-purple-500/30 relative overflow-hidden"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <div className="flex items-center gap-3">
                          <span className="px-3 py-1 rounded-lg text-xs font-bold bg-white/10 text-white border border-white/10">
                            {item.subject}
                          </span>
                          <span className="text-sm font-bold text-white/80">{item.chapter}</span>
                        </div>
                        
                        <div className={`px-3 py-1 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${reasonInfo.color}`}>
                          <span>{reasonInfo.icon}</span>
                          <span>{reasonInfo.label}</span>
                        </div>
                      </div>

                      {/* Question Text */}
                      <div className="bg-dark-950/60 p-4 rounded-xl border border-white/5 mb-4">
                        <div className="text-xs text-white/40 uppercase tracking-wider mb-1 font-bold">Question / Mistake</div>
                        <p className="text-white text-base leading-relaxed font-medium">{item.question_text}</p>
                      </div>

                      {/* Correct Answer / Solution if available */}
                      {item.correct_answer && (
                        <div className="mb-4 bg-emerald-500/10 p-3.5 rounded-xl border border-emerald-500/20">
                          <div className="text-xs text-emerald-400 font-bold uppercase tracking-wider mb-1">Correct Answer / Key Concept</div>
                          <p className="text-emerald-100 text-sm">{item.correct_answer}</p>
                        </div>
                      )}

                      {/* AI Golden Rule */}
                      {item.ai_takeaway && (
                        <div className="mb-6 bg-gradient-to-r from-purple-900/30 to-indigo-900/30 p-4 rounded-xl border border-purple-500/30 flex items-start gap-3">
                          <Lightbulb className="text-amber-400 shrink-0 mt-0.5" size={20} />
                          <div>
                            <div className="text-xs text-purple-300 font-bold uppercase tracking-wider mb-1">AI Golden Rule</div>
                            <p className="text-purple-100 text-sm leading-relaxed">{item.ai_takeaway}</p>
                          </div>
                        </div>
                      )}

                      {/* Review Buttons */}
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-white/10">
                        <span className="text-xs text-white/40 font-medium">Stage {item.review_stage + 1} of 5</span>
                        <div className="flex gap-3 w-full sm:w-auto">
                          <button
                            onClick={() => handleReviewAction(item.id, false)}
                            className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 font-bold text-sm transition-all flex items-center justify-center gap-1.5"
                          >
                            <X size={16} /> Still Tricky
                          </button>
                          <button
                            onClick={() => handleReviewAction(item.id, true)}
                            className="flex-1 sm:flex-none px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm transition-all shadow-glow-sm flex items-center justify-center gap-1.5"
                          >
                            <CheckCircle2 size={16} /> Got It Right! (+20 XP)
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
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="glass-card p-6 md:p-8 border-purple-500/30">
          <h2 className="text-xl font-bold text-white mb-6 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Plus size={20} className="text-purple-400" /> Log a Wrong Question / Mistake
            </span>
            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="text-xs font-bold text-purple-300 hover:text-white bg-purple-500/10 hover:bg-purple-500/20 px-3 py-1.5 rounded-lg border border-purple-500/30 flex items-center gap-1.5 transition-all"
            >
              <Camera size={14} className="text-amber-300" />
              <span>Snap Photo Instead</span>
            </button>
          </h2>

          {/* AI Scanner Banner */}
          <div className="bg-gradient-to-r from-purple-950/40 via-indigo-950/30 to-purple-950/20 p-4 rounded-2xl border border-purple-500/30 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-600/30 border border-purple-500/30 flex items-center justify-center text-purple-300 shrink-0">
                <Camera size={20} className="text-amber-300" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  Too tired to type out questions? 🥱
                </h4>
                <p className="text-xs text-white/50">Snap a photo of your notebook or paste a mock test screenshot. Gemini Vision will transcribe and analyze it automatically.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-glow-sm whitespace-nowrap flex items-center gap-2 shrink-0 transition-all"
            >
              <Sparkles size={14} className="text-amber-300" />
              <span>Open Scanner</span>
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Subject */}
              <div>
                <label className="text-xs text-white/60 uppercase tracking-wider mb-2 block font-bold">Subject</label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full bg-dark-900 border border-white/10 rounded-xl p-3.5 text-white focus:border-purple-500 outline-none font-medium"
                >
                  <option value="Physics">Physics ⚡</option>
                  <option value="Chemistry">Chemistry 🧪</option>
                  <option value="Mathematics">Mathematics 📐</option>
                  <option value="Biology">Biology 🩺</option>
                  <option value="General Prep">General / Aptitude 🎯</option>
                </select>
              </div>

              {/* Chapter */}
              <div>
                <label className="text-xs text-white/60 uppercase tracking-wider mb-2 block font-bold">Chapter / Topic</label>
                <input
                  type="text"
                  value={chapter}
                  onChange={(e) => setChapter(e.target.value)}
                  placeholder="e.g. Rotational Motion / Thermodynamics"
                  className="w-full bg-dark-900 border border-white/10 rounded-xl p-3.5 text-white focus:border-purple-500 outline-none"
                />
              </div>
            </div>

            {/* Error Reason Selector */}
            <div>
              <label className="text-xs text-white/60 uppercase tracking-wider mb-3 block font-bold">Why did you get it wrong? (Root Cause)</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {Object.entries(ERROR_REASON_MAP).map(([key, info]) => (
                  <div
                    key={key}
                    onClick={() => setErrorReason(key as any)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3 ${
                      errorReason === key
                        ? 'bg-purple-600/20 border-purple-500 shadow-glow-sm'
                        : 'bg-dark-900/60 border-white/5 hover:border-white/20'
                    }`}
                  >
                    <span className="text-2xl">{info.icon}</span>
                    <div>
                      <div className={`font-bold text-sm ${errorReason === key ? 'text-purple-300' : 'text-white/80'}`}>{info.label}</div>
                      <div className="text-[11px] text-white/40 mt-0.5">{info.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Question Text */}
            <div>
              <label className="text-xs text-white/60 uppercase tracking-wider mb-2 block font-bold">Question / Problem Statement *</label>
              <textarea
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="Type or paste the question text here..."
                rows={3}
                required
                className="w-full bg-dark-900 border border-white/10 rounded-xl p-3.5 text-white focus:border-purple-500 outline-none custom-scrollbar"
              />
            </div>

            {/* Correct Answer */}
            <div>
              <label className="text-xs text-white/60 uppercase tracking-wider mb-2 block font-bold">Correct Answer / Key Concept Solution</label>
              <input
                type="text"
                value={correctAnswer}
                onChange={(e) => setCorrectAnswer(e.target.value)}
                placeholder="e.g. Option (C) or Torque = I * alpha = 45 N.m"
                className="w-full bg-dark-900 border border-white/10 rounded-xl p-3.5 text-white focus:border-purple-500 outline-none"
              />
            </div>

            {/* AI Golden Rule Generation Box */}
            <div className="bg-gradient-to-r from-purple-900/20 to-indigo-900/20 p-5 rounded-2xl border border-purple-500/30">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-3">
                <div className="flex items-center gap-2 text-purple-300 font-bold text-sm">
                  <Sparkles size={18} className="text-amber-400" />
                  AI Golden Rule Takeaway
                </div>
                <button
                  type="button"
                  onClick={handleGenerateAi}
                  disabled={isGeneratingAi}
                  className="bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-glow-sm flex items-center gap-2"
                >
                  {isGeneratingAi ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <Sparkles size={14} />}
                  Auto-Generate Rule
                </button>
              </div>

              <textarea
                value={aiTakeaway}
                onChange={(e) => setAiTakeaway(e.target.value)}
                placeholder="Click 'Auto-Generate Rule' or write your key takeaway here to remember for next time..."
                rows={2}
                className="w-full bg-dark-950/80 border border-white/10 rounded-xl p-3 text-purple-100 text-sm focus:border-purple-500 outline-none custom-scrollbar"
              />
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold py-4 px-6 rounded-xl transition-all shadow-glow-sm text-base flex items-center justify-center gap-2"
            >
              <BookMarked size={20} /> Save to Error Matrix (+15 XP)
            </button>
          </form>
        </motion.div>
      )}

      {/* 3. MISTAKE RADAR TAB */}
      {activeTab === 'radar' && (
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <div className="glass-card p-6 border-purple-500/30">
            <h2 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
              <Brain className="text-purple-400" /> Mistake Radar Analytics
            </h2>
            <p className="text-white/50 text-sm mb-6">
              Visual breakdown of why you are losing marks in mock tests. Fix your highest error category first!
            </p>

            {totalMistakes === 0 ? (
              <div className="text-center py-8 text-white/40 text-sm">
                No mistakes logged yet. Log your first mistake to generate your Mistake Radar!
              </div>
            ) : (
              <div className="space-y-5">
                {Object.entries(ERROR_REASON_MAP).map(([key, info]) => {
                  const count = reasonCounts[key] || 0;
                  const percentage = totalMistakes > 0 ? Math.round((count / totalMistakes) * 100) : 0;

                  return (
                    <div key={key} className="space-y-2">
                      <div className="flex justify-between items-center text-sm font-bold">
                        <span className="flex items-center gap-2 text-white/90">
                          <span>{info.icon}</span>
                          <span>{info.label}</span>
                        </span>
                        <span className="text-purple-300 font-mono">{count} ({percentage}%)</span>
                      </div>
                      <div className="h-3 w-full bg-dark-900 rounded-full overflow-hidden border border-white/5 relative">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${percentage}%` }}
                          transition={{ duration: 0.8 }}
                          className={`h-full bg-gradient-to-r ${info.color.includes('purple') ? 'from-purple-500 to-indigo-500' : info.color.includes('amber') ? 'from-amber-500 to-orange-500' : info.color.includes('red') ? 'from-red-500 to-rose-500' : info.color.includes('blue') ? 'from-blue-500 to-cyan-500' : 'from-emerald-500 to-teal-500'}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* 4. ALL LOGS TAB */}
      {activeTab === 'all' && (
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          {/* Controls */}
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3.5 top-3.5 text-white/40" size={18} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search questions or chapters..."
                className="w-full bg-dark-900 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm focus:border-purple-500 outline-none"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-xs text-white/50 font-bold uppercase">Subject:</span>
              <select
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value)}
                className="bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:border-purple-500 outline-none"
              >
                <option value="All">All Subjects</option>
                <option value="Physics">Physics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="Mathematics">Mathematics</option>
                <option value="Biology">Biology</option>
              </select>
            </div>
          </div>

          {/* Logs List */}
          {filteredMistakes.length === 0 ? (
            <div className="text-center p-12 glass-card border-white/5">
              <p className="text-white/40 text-sm">No mistake logs found matching your filter.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredMistakes.map((item) => {
                const reasonInfo = ERROR_REASON_MAP[item.error_reason] || ERROR_REASON_MAP.conceptual;

                return (
                  <div key={item.id} className="glass-card p-5 border-white/10 hover:border-purple-500/30 transition-colors">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-white/10 text-white">{item.subject}</span>
                        <span className="text-sm font-bold text-white/80">{item.chapter}</span>
                      </div>
                      <button
                        onClick={() => { if (confirm('Delete this mistake log?')) deleteMistake(item.id); }}
                        className="text-white/20 hover:text-red-400 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <p className="text-white/90 text-sm mb-3 font-medium line-clamp-2">{item.question_text}</p>

                    {item.ai_takeaway && (
                      <div className="text-xs text-purple-300 bg-purple-500/10 p-2.5 rounded-lg border border-purple-500/20 mb-3">
                        ⚡ {item.ai_takeaway}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs text-white/40">
                      <span className="flex items-center gap-1">
                        <span>{reasonInfo.icon}</span> {reasonInfo.label}
                      </span>
                      <span>Next Review: {new Date(item.next_review_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      )}

      {/* Snap & Solve Modal */}
      <MistakeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onApplyToForm={handleApplyScannedData}
      />
    </div>
  );
}
