'use client';

import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUp,
  BookMarked,
  BookOpen,
  Brain,
  Camera,
  Coins,
  Heart,
  ImagePlus,
  Mic,
  Sparkles,
  Target,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import type { PageId } from '@/components/Sidebar';
import NovaCrest from '@/components/NovaCrest';
import NovaTutorMessage, { type TutorMessageData } from '@/components/NovaTutorMessage';
import { supabase } from '@/lib/supabase';
import { getAuthedJsonHeaders } from '@/lib/auth-headers';
import {
  buildStudentMemorySummary,
  extractMistakeDraftFromReply,
  prepareChatImageFile,
  type PreparedChatImage,
} from '@/lib/student-context';
import { useTimerStore } from '@/store/useTimerStore';
import { useMistakeStore, type MistakeLog } from '@/store/useMistakeStore';
import { useCreditsStore } from '@/store/useCreditsStore';

const NovaLiveVoice = dynamic(() => import('@/components/StudyFlowYaar'), { ssr: false });

interface AiTutorProps {
  initialInteractionMode?: 'chat' | 'voice';
  setCurrentPage?: (page: PageId) => void;
}

type AiMode = 'academic' | 'counselor';

export default function AiTutor({ initialInteractionMode = 'chat', setCurrentPage }: AiTutorProps) {
  const {
    user,
    sessions,
    sessionsLoaded,
    fetchSessions,
    currentStreak,
    selectedSubject,
    topic,
    tutorMistakeDraft,
    openTutorWithMistake,
    showNotification,
  } = useTimerStore();
  const { mistakes, fetchMistakes, addMistake } = useMistakeStore();
  const { wallet, costs, applyCreditBalance, refreshWallet, setBillingModalOpen } = useCreditsStore();

  const [interactionMode, setInteractionMode] = useState<'chat' | 'voice'>(initialInteractionMode);
  const [academicMessages, setAcademicMessages] = useState<TutorMessageData[]>([]);
  const [counselorMessages, setCounselorMessages] = useState<TutorMessageData[]>([]);
  const [latestNewAiId, setLatestNewAiId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [mode, setMode] = useState<AiMode>('academic');
  const [activeMistake, setActiveMistake] = useState<MistakeLog | null>(null);
  const [ratedMessages, setRatedMessages] = useState<Record<string, string>>({});
  const [savedVaultIds, setSavedVaultIds] = useState<Record<string, boolean>>({});
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [vaultPopoverOpen, setVaultPopoverOpen] = useState(false);
  const [attachedImage, setAttachedImage] = useState<PreparedChatImage | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const composerDockRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInteractionMode(initialInteractionMode);
  }, [initialInteractionMode]);

  useEffect(() => {
    if (user && !wallet) {
      void refreshWallet();
    }
  }, [user, wallet, refreshWallet]);

  // Close Vault/Memory popover cleanly on outside click or Escape
  useEffect(() => {
    if (!vaultPopoverOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (composerDockRef.current && !composerDockRef.current.contains(e.target as Node)) {
        setVaultPopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVaultPopoverOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [vaultPopoverOpen]);

  const messages = mode === 'academic' ? academicMessages : counselorMessages;

  useEffect(() => {
    if (user) {
      if (!sessionsLoaded) void fetchSessions();
      if (mistakes.length === 0) void fetchMistakes(user.id);
    }
  }, [user, sessionsLoaded, fetchSessions, mistakes.length, fetchMistakes]);

  const studentMemory = useMemo(
    () =>
      buildStudentMemorySummary({
        user,
        sessions,
        mistakes,
        streakDays: currentStreak,
        selectedSubject,
        topic,
      }),
    [user, sessions, mistakes, currentStreak, selectedSubject, topic],
  );

  const handleAttachFile = useCallback(
    async (file: File) => {
      try {
        const prepared = await prepareChatImageFile(file);
        setAttachedImage(prepared);
        setInteractionMode('chat');
      } catch (err: any) {
        showNotification('Could Not Attach Image', err?.message || 'Try a JPG, PNG, or WEBP photo.', 'warning');
      }
    },
    [showNotification],
  );

  // Allow Ctrl+V screenshot/photo paste directly inside Nova Chat
  useEffect(() => {
    if (interactionMode !== 'chat') return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            void handleAttachFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [interactionMode, handleAttachFile]);

  const sendPrompt = useCallback(
    async (
      promptText: string,
      attachedMistake: MistakeLog | null,
      targetMode: AiMode,
      imagePayload?: PreparedChatImage | null,
    ) => {
      const clean = promptText.trim();
      const hasImg = Boolean(imagePayload);
      if (!clean && !hasImg) return;

      const effectivePrompt = clean || 'Please solve and explain this uploaded question step-by-step.';
      const userMsg: TutorMessageData = {
        id: String(Date.now()),
        role: 'user',
        content: effectivePrompt,
        imagePreviewUrl: imagePayload?.dataUrl,
      };
      const currentList = targetMode === 'academic' ? academicMessages : counselorMessages;
      const nextList = [...currentList, userMsg];

      if (targetMode === 'academic') setAcademicMessages(nextList);
      else setCounselorMessages(nextList);

      setIsTyping(true);

      try {
        const reqId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
        const headers = await getAuthedJsonHeaders(reqId);
        const wireMessages = nextList.map((m) => ({ role: m.role, content: m.content }));
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            messages: wireMessages,
            mode: targetMode,
            mistakeContext: targetMode === 'academic' ? attachedMistake : null,
            studentContext: memoryEnabled ? studentMemory : null,
            image: imagePayload
              ? {
                  base64: imagePayload.base64,
                  mimeType: imagePayload.mimeType,
                }
              : null,
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (Number.isFinite(data?.creditsRemaining)) {
          applyCreditBalance(Number(data.creditsRemaining));
        }

        if (!response.ok) {
          if (response.status === 402) {
            setBillingModalOpen(true);
          }
          const errId = String(Date.now() + 1);
          const errAiMsg: TutorMessageData = {
            id: errId,
            role: 'ai',
            content: data?.error || 'Session expired or rate limit reached. Please try again in a moment.',
          };
          setLatestNewAiId(errId);
          if (targetMode === 'academic') {
            setAcademicMessages((prev) => [...prev, errAiMsg]);
          } else {
            setCounselorMessages((prev) => [...prev, errAiMsg]);
          }
          return;
        }

        if (data.message) {
          const aiId = String(Date.now() + 1);
          const aiResponse: TutorMessageData = {
            id: aiId,
            role: 'ai',
            content: data.message.content,
            sourcePrompt: effectivePrompt,
          };
          setLatestNewAiId(aiId);
          if (targetMode === 'academic') {
            setAcademicMessages((prev) => [...prev, aiResponse]);
          } else {
            setCounselorMessages((prev) => [...prev, aiResponse]);
          }

          if (user && !user.id.startsWith('guest-')) {
            try {
              await supabase.from('ai_chat_logs').insert({
                user_id: user.id,
                mode: targetMode,
                user_message: hasImg ? `[Snap & Solve] ${effectivePrompt}` : effectivePrompt,
                ai_response: aiResponse.content,
              });
            } catch {}
          }
        }
      } catch {
        const fbId = String(Date.now() + 1);
        const fallbackMsg: TutorMessageData = {
          id: fbId,
          role: 'ai',
          content: 'Unable to reach the tutor right now. Please check your connection and try again.',
        };
        setLatestNewAiId(fbId);
        if (targetMode === 'academic') {
          setAcademicMessages((prev) => [...prev, fallbackMsg]);
        } else {
          setCounselorMessages((prev) => [...prev, fallbackMsg]);
        }
      } finally {
        setIsTyping(false);
      }
    },
    [academicMessages, counselorMessages, user, memoryEnabled, studentMemory, applyCreditBalance, setBillingModalOpen],
  );

  // Auto-explain handoff from Mistake Vault -> Nova Chat
  useEffect(() => {
    if (!tutorMistakeDraft) return;
    const draft = tutorMistakeDraft;
    openTutorWithMistake(null);
    setInteractionMode('chat');
    setMode('academic');
    setActiveMistake(draft);
    const prompt = `Explain this ${draft.subject} (${draft.chapter}) mistake step by step:\n"${draft.question_text}"`;
    void sendPrompt(prompt, draft, 'academic');
  }, [tutorMistakeDraft, openTutorWithMistake, sendPrompt]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSend = async () => {
    if ((!input.trim() && !attachedImage) || isTyping) return;
    const text = input;
    const imgToSend = attachedImage;
    setInput('');
    setAttachedImage(null);
    setVaultPopoverOpen(false);
    await sendPrompt(text, activeMistake, mode, imgToSend);
  };

  const handleSaveToMistakeVault = async (msg: TutorMessageData) => {
    if (!user || savedVaultIds[msg.id]) return;
    const draft = extractMistakeDraftFromReply({
      questionPrompt: msg.sourcePrompt || 'Solved with Nova Chat',
      aiReply: msg.content,
      fallbackSubject: activeMistake?.subject || selectedSubject,
    });
    await addMistake(user.id, draft);
    setSavedVaultIds((prev) => ({ ...prev, [msg.id]: true }));
    showNotification('Saved to Mistake Vault', `${draft.subject} · ${draft.chapter} added to spaced repetition.`, 'success');
  };

  const handlePickMistake = (m: MistakeLog) => {
    setMode('academic');
    setActiveMistake(m);
    setVaultPopoverOpen(false);
    const prompt = `Walk me through this mistake from my Vault (${m.subject} · ${m.chapter}): "${m.question_text}"`;
    void sendPrompt(prompt, m, 'academic');
  };

  const handleRateMessage = async (msg: TutorMessageData, rating: 'up' | 'down' | 'inaccurate') => {
    setRatedMessages((prev) => ({ ...prev, [msg.id]: rating }));
    try {
      const headers = await getAuthedJsonHeaders();
      const idx = messages.findIndex((m) => m.id === msg.id);
      const prevPrompt = idx > 0 ? messages[idx - 1]?.content : '';
      await fetch('/api/ai/feedback', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          feature: mode === 'counselor' ? 'chat_counselor' : 'chat_tutor',
          rating,
          issueCategory: rating === 'inaccurate' ? 'accuracy' : rating === 'down' ? 'clarity' : 'general',
          topic: activeMistake?.subject || mode,
          promptSnippet: prevPrompt,
          responseSnippet: msg.content,
          consentedForEval: Boolean(wallet?.aiImprovementConsent),
        }),
      });
      showNotification('Feedback Saved', 'Thanks for helping improve Study Flow AI.', 'success');
    } catch {}
  };

  const isCounselor = mode === 'counselor';
  const isVoice = interactionMode === 'voice';
  const replyCost = costs[isCounselor ? 'chat_counselor' : 'chat_tutor']?.credits ?? 2;

  if (isVoice) {
    return (
      <NovaLiveVoice
        embedded
        setCurrentPage={setCurrentPage}
        onBackToChat={() => setInteractionMode('chat')}
      />
    );
  }

  return (
    <div className="page-shell h-[100dvh] flex flex-col !pt-3 sm:!pt-4 !pb-20 sm:!pb-6">
      {/* Ultra-Clean Single-Row Top Bar */}
      <header
        className="flex items-center justify-between gap-2 pb-3 mb-2 border-b shrink-0"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <NovaCrest
            size="sm"
            state={isTyping ? 'thinking' : 'idle'}
            tone={isCounselor ? 'counselor' : 'accent'}
          />
          <span className="font-display text-base font-bold tracking-tight" style={{ color: 'var(--text-1)' }}>
            Nova
          </span>
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ background: isCounselor ? 'var(--color-success)' : '#10b981' }}
          />
        </div>

        {/* Centered Study / Real Talk Switch */}
        <div
          className="flex items-center p-0.5 rounded-full border shrink-0"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
        >
          <button
            type="button"
            onClick={() => setMode('academic')}
            className="relative px-3 py-1 rounded-full text-xs font-bold transition-colors inline-flex items-center gap-1.5"
            style={{ color: !isCounselor ? '#ffffff' : 'var(--text-2)' }}
          >
            {!isCounselor && (
              <motion.span
                layoutId="nova-mode-pill"
                className="absolute inset-0 rounded-full"
                style={{ background: '#13161E' }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              />
            )}
            <BookOpen size={12} className="relative z-10" />
            <span className="relative z-10">Study</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('counselor')}
            className="relative px-3 py-1 rounded-full text-xs font-bold transition-colors inline-flex items-center gap-1.5"
            style={{ color: isCounselor ? '#ffffff' : 'var(--text-2)' }}
          >
            {isCounselor && (
              <motion.span
                layoutId="nova-mode-pill"
                className="absolute inset-0 rounded-full"
                style={{ background: 'var(--color-success)' }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              />
            )}
            <Heart size={12} className="relative z-10" />
            <span className="relative z-10">Real Talk</span>
          </button>
        </div>

        {/* Right: Credits + Voice Orb Launch */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setBillingModalOpen(true)}
            className="font-mono-stat inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold transition-colors hover:border-[var(--accent)]"
            style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
            title={`~${replyCost} FC per reply — click for plans`}
          >
            <Coins size={12} style={{ color: 'var(--color-warning)' }} />
            <span>{wallet?.creditsRemaining ?? 60} FC</span>
          </button>
          <button
            type="button"
            onClick={() => setInteractionMode('voice')}
            className="w-8 h-8 rounded-full flex items-center justify-center text-white shadow-sm transition-transform hover:scale-105"
            style={{ background: 'var(--accent-grad)' }}
            title="Switch to Nova Live Voice Orb"
            aria-label="Open Nova Live Voice"
          >
            <Mic size={14} />
          </button>
        </div>
      </header>

      {/* Main Breathing Chat Canvas (85%+ height) */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-1 sm:px-4 py-3">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-3 py-6 max-w-lg mx-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="mb-5"
            >
              <NovaCrest size="lg" state="idle" tone={isCounselor ? 'counselor' : 'accent'} />
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ color: 'var(--text-1)' }}
            >
              {isCounselor ? 'Breathe. Talk.' : 'Drop a doubt.'}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-xs mt-1.5 mb-7"
              style={{ color: 'var(--text-3)' }}
            >
              {isCounselor
                ? 'Private & judgment-free · Voice or text'
                : memoryEnabled
                ? `Memory ON · ${studentMemory.exam}${
                    studentMemory.dueCount > 0 ? ` · ${studentMemory.dueCount} Vault due` : ''
                  }`
                : 'Memory OFF · Fresh session'}
            </motion.p>

            {/* 3 Kinetic Icon-First Tiles */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14 }}
              className="grid grid-cols-3 gap-2.5 sm:gap-3 w-full"
            >
              {isCounselor ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      void sendPrompt("Syllabus feels overwhelming right now — help me clear my head", null, 'counselor')
                    }
                    className="card-hover p-3.5 sm:p-4 rounded-2xl text-left flex flex-col justify-between gap-3"
                  >
                    <Waves size={18} style={{ color: 'var(--color-success)' }} />
                    <div>
                      <div className="text-xs font-bold" style={{ color: 'var(--text-1)' }}>Unwind</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>Slow down</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void sendPrompt('Give me a 15-min zero-friction comeback plan tonight', null, 'counselor')
                    }
                    className="card-hover p-3.5 sm:p-4 rounded-2xl text-left flex flex-col justify-between gap-3"
                  >
                    <Target size={18} style={{ color: 'var(--accent)' }} />
                    <div>
                      <div className="text-xs font-bold" style={{ color: 'var(--text-1)' }}>Reset Plan</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>1 tiny win</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInteractionMode('voice')}
                    className="card-hover p-3.5 sm:p-4 rounded-2xl text-left flex flex-col justify-between gap-3"
                  >
                    <Mic size={18} style={{ color: 'var(--accent)' }} />
                    <div>
                      <div className="text-xs font-bold" style={{ color: 'var(--text-1)' }}>Vent Live</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>Voice call</div>
                    </div>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="card-hover p-3.5 sm:p-4 rounded-2xl text-left flex flex-col justify-between gap-3"
                  >
                    <Camera size={18} style={{ color: 'var(--accent)' }} />
                    <div>
                      <div className="text-xs font-bold" style={{ color: 'var(--text-1)' }}>Snap Doubt</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>Photo / Ctrl+V</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (mistakes.length > 0) handlePickMistake(mistakes[0]);
                      else setInput('Give me the sharpest trick for rolling motion problems');
                    }}
                    className="card-hover p-3.5 sm:p-4 rounded-2xl text-left flex flex-col justify-between gap-3"
                  >
                    <Zap size={18} style={{ color: 'var(--color-warning)' }} />
                    <div>
                      <div className="text-xs font-bold" style={{ color: 'var(--text-1)' }}>
                        {mistakes.length > 0 ? 'Vault Drill' : 'Trap Drill'}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>
                        {mistakes.length > 0 ? `${studentMemory.dueCount || mistakes.length} saved` : 'High-yield'}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInteractionMode('voice')}
                    className="card-hover p-3.5 sm:p-4 rounded-2xl text-left flex flex-col justify-between gap-3"
                  >
                    <Mic size={18} style={{ color: 'var(--accent)' }} />
                    <div>
                      <div className="text-xs font-bold" style={{ color: 'var(--text-1)' }}>Voice Viva</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>Speak live</div>
                    </div>
                  </button>
                </>
              )}
            </motion.div>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto space-y-6 pb-4">
            {messages.map((msg, idx) => (
              <NovaTutorMessage
                key={msg.id}
                message={msg}
                isCounselor={isCounselor}
                isLatest={idx === messages.length - 1 && msg.role === 'ai'}
                isNew={msg.id === latestNewAiId}
                canSaveVault={!isCounselor && Boolean(user)}
                savedToVault={Boolean(savedVaultIds[msg.id])}
                ratedValue={ratedMessages[msg.id]}
                onRate={(r) => void handleRateMessage(msg, r)}
                onSaveVault={() => void handleSaveToMistakeVault(msg)}
                onQuickFollowUp={(followPrompt) => void sendPrompt(followPrompt, activeMistake, mode)}
              />
            ))}

            {isTyping && (
              <div className="flex gap-3.5 items-center pt-1">
                <NovaCrest size="sm" state="thinking" tone={isCounselor ? 'counselor' : 'accent'} />
                <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-3)' }}>
                  <Sparkles size={12} className="animate-pulse" style={{ color: 'var(--accent)' }} />
                  <span>Thinking through it...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Floating Bottom Pill Composer + Vault Popover */}
      <div ref={composerDockRef} className="pt-1 shrink-0">
        <div className="max-w-2xl mx-auto relative space-y-2">
          {/* Active Context Pill (only when a Mistake Vault item is pinned) */}
          {!isCounselor && activeMistake && (
            <div className="flex items-center justify-between px-1">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold"
                style={{
                  background: 'var(--accent-subtle)',
                  borderColor: 'var(--accent)',
                  color: 'var(--accent)',
                }}
              >
                <BookMarked size={11} />
                <span className="truncate max-w-[230px]">
                  {activeMistake.subject}: {activeMistake.chapter || activeMistake.question_text.slice(0, 28)}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveMistake(null)}
                  className="hover:opacity-75"
                  aria-label="Clear mistake context"
                >
                  <X size={11} />
                </button>
              </span>
            </div>
          )}

          {/* Snap & Solve Preview */}
          {attachedImage && (
            <div
              className="p-2.5 rounded-2xl border flex items-center justify-between gap-2.5"
              style={{ background: 'var(--surface-1)', borderColor: 'var(--accent)' }}
            >
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={attachedImage.dataUrl}
                  alt="Question preview"
                  className="w-12 h-12 rounded-xl object-cover border shrink-0"
                  style={{ borderColor: 'var(--border-default)' }}
                />
                <div className="min-w-0 space-y-1">
                  <div className="text-[11px] font-bold" style={{ color: 'var(--text-1)' }}>
                    Photo Ready ({attachedImage.sizeLabel})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {['Solve step-by-step', 'Find my mistake', 'Hint only'].map((quick) => (
                      <button
                        key={quick}
                        type="button"
                        onClick={() => setInput(quick)}
                        className="px-2 py-0.5 rounded-lg border text-[10px] font-semibold transition-colors hover:border-[var(--accent)]"
                        style={{
                          background: 'var(--surface-2)',
                          borderColor: 'var(--border-default)',
                          color: 'var(--text-2)',
                        }}
                      >
                        {quick}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAttachedImage(null)}
                className="p-1.5 rounded-lg shrink-0"
                style={{ color: 'var(--text-3)' }}
                aria-label="Remove attached image"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Upward Vault & Memory Popover */}
          <AnimatePresence>
            {vaultPopoverOpen && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                className="absolute bottom-full left-0 mb-2.5 w-80 max-w-[calc(100vw-2rem)] p-3.5 rounded-2xl border shadow-xl space-y-3 z-30"
                style={{ background: 'var(--surface-1)', borderColor: 'var(--border-strong)' }}
              >
                <div
                  className="flex items-center justify-between gap-2 pb-2.5 border-b"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--text-1)' }}>
                    <Brain size={13} style={{ color: 'var(--accent)' }} />
                    <span>Student Memory</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMemoryEnabled((v) => !v)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors"
                    style={{
                      background: memoryEnabled ? 'var(--accent-subtle)' : 'var(--surface-2)',
                      borderColor: memoryEnabled ? 'var(--accent)' : 'var(--border-default)',
                      color: memoryEnabled ? 'var(--accent)' : 'var(--text-3)',
                    }}
                  >
                    {memoryEnabled ? `ON · ${studentMemory.exam}` : 'OFF'}
                  </button>
                </div>

                {!isCounselor && (
                  <div className="space-y-1.5">
                    <div
                      className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between"
                      style={{ color: 'var(--text-3)' }}
                    >
                      <span>Mistake Vault</span>
                      <span>{mistakes.length} saved</span>
                    </div>
                    {mistakes.length === 0 ? (
                      <p className="text-xs py-2" style={{ color: 'var(--text-3)' }}>
                        No mistakes saved yet — save any trap from chat or Mistake Vault.
                      </p>
                    ) : (
                      <div className="max-h-44 overflow-y-auto space-y-1.5 custom-scrollbar pr-0.5">
                        {mistakes.slice(0, 6).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => handlePickMistake(m)}
                            disabled={isTyping}
                            className="w-full p-2 rounded-xl border text-left text-xs transition-colors hover:border-[var(--accent)]"
                            style={{
                              background: activeMistake?.id === m.id ? 'var(--accent-subtle)' : 'var(--surface-0)',
                              borderColor: activeMistake?.id === m.id ? 'var(--accent)' : 'var(--border-default)',
                              color: 'var(--text-1)',
                            }}
                          >
                            <div className="font-bold truncate">
                              {m.subject} · {m.chapter || 'Concept'}
                            </div>
                            <div className="text-[11px] truncate opacity-75">{m.question_text}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Hidden File & Camera Inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/heic"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleAttachFile(f);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleAttachFile(f);
              e.target.value = '';
            }}
          />

          {/* Floating Glass Pill Composer */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer?.files?.[0];
              if (f) void handleAttachFile(f);
            }}
            className="p-1.5 rounded-2xl border flex items-center gap-1.5 transition-colors focus-within:border-[var(--accent)]"
            style={{
              background: 'var(--surface-1)',
              borderColor: dragOver ? 'var(--accent)' : 'var(--border-strong)',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            <button
              type="button"
              onClick={() => setVaultPopoverOpen((v) => !v)}
              title="Memory & Mistake Vault"
              aria-expanded={vaultPopoverOpen}
              className="h-9 px-2.5 rounded-xl border flex items-center gap-1.5 shrink-0 text-xs font-bold transition-colors"
              style={{
                background: vaultPopoverOpen || activeMistake ? 'var(--accent-subtle)' : 'var(--surface-2)',
                borderColor: vaultPopoverOpen || activeMistake ? 'var(--accent)' : 'var(--border-default)',
                color: vaultPopoverOpen || activeMistake ? 'var(--accent)' : 'var(--text-2)',
              }}
            >
              <BookMarked size={14} />
              <span className="hidden sm:inline">Vault</span>
              {(studentMemory.dueCount > 0 || memoryEnabled) && (
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: memoryEnabled ? 'var(--accent)' : 'var(--text-3)' }}
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              title="Snap photo with camera"
              aria-label="Snap photo with camera"
              className="h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors hover:border-[var(--accent)]"
              style={{
                background: 'var(--surface-2)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-2)',
              }}
            >
              <Camera size={15} />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Upload image (or Ctrl+V)"
              aria-label="Upload question image"
              className="h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors hover:border-[var(--accent)]"
              style={{
                background: 'var(--surface-2)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-2)',
              }}
            >
              <ImagePlus size={15} />
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder={
                attachedImage
                  ? 'Add note or press Enter...'
                  : activeMistake
                  ? `Follow up on ${activeMistake.subject}...`
                  : isCounselor
                  ? "Share what's on your mind..."
                  : 'Ask or paste photo...'
              }
              className="flex-1 bg-transparent border-none outline-none px-2 text-base sm:text-sm min-w-0"
              style={{ color: 'var(--text-1)' }}
            />

            <button
              type="button"
              onClick={() => setInteractionMode('voice')}
              title="Talk live with Nova"
              aria-label="Switch to Live Voice"
              className="h-9 w-9 rounded-full flex items-center justify-center text-white shrink-0 transition-transform hover:scale-105"
              style={{ background: 'var(--accent-grad)' }}
            >
              <Mic size={15} />
            </button>

            <button
              type="button"
              onClick={handleSend}
              disabled={(!input.trim() && !attachedImage) || isTyping}
              className="h-9 w-9 rounded-xl flex items-center justify-center text-white shrink-0 disabled:opacity-40 transition-opacity"
              style={{ background: '#13161E' }}
              aria-label="Send message"
            >
              <ArrowUp size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
