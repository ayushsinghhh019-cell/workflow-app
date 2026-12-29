'use client';

import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import {
  Send,
  User,
  Heart,
  BookOpen,
  BookMarked,
  X,
  Coins,
  ThumbsUp,
  ThumbsDown,
  AlertTriangle,
  Mic,
  MessageSquare,
  Camera,
  ImagePlus,
  Brain,
  Check,
} from 'lucide-react';
import type { PageId } from '@/components/Sidebar';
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

interface Message {
  id: string;
  role: 'user' | 'ai';
  content: string;
  imagePreviewUrl?: string;
  sourcePrompt?: string;
}

type AiMode = 'academic' | 'counselor';

function cleanMathNotation(expr: string): string {
  return expr
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)')
    .replace(/\\sum/g, 'Σ')
    .replace(/\\int/g, '∫')
    .replace(/\\alpha/g, 'α')
    .replace(/\\beta/g, 'β')
    .replace(/\\gamma/g, 'γ')
    .replace(/\\theta/g, 'θ')
    .replace(/\\omega/g, 'ω')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\pi/g, 'π')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\to/g, '→')
    .replace(/\\approx/g, '≈')
    .replace(/\\leq/g, '≤')
    .replace(/\\geq/g, '≥')
    .replace(/\\neq/g, '≠')
    .replace(/\\sin/g, 'sin')
    .replace(/\\cos/g, 'cos')
    .replace(/\\tan/g, 'tan')
    .replace(/\\([a-zA-Z]+)/g, '$1')
    .replace(/[{}]/g, '');
}

function renderInlineTokens(text: string): React.ReactNode[] {
  const tokenRegex = /(\$\$[^$]+\$\$|\$[^$\n]+\$|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      parts.push(
        <span
          key={key++}
          className="inline-block font-mono text-[13px] px-2 py-0.5 my-0.5 rounded-md"
          style={{ background: 'var(--surface-3)', color: 'var(--accent)' }}
        >
          {cleanMathNotation(token.slice(2, -2).trim())}
        </span>
      );
    } else if (token.startsWith('$') && token.endsWith('$')) {
      parts.push(
        <span
          key={key++}
          className="font-mono text-[13px] px-1 py-0.5 rounded"
          style={{ background: 'var(--surface-3)', color: 'var(--text-1)' }}
        >
          {cleanMathNotation(token.slice(1, -1).trim())}
        </span>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-bold" style={{ color: 'var(--text-1)' }}>
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="font-mono text-xs px-1.5 py-0.5 rounded"
          style={{ background: 'var(--surface-3)' }}
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function FormattedTutorText({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (/^(-{3,}|\*{3,})$/.test(line)) {
          return <hr key={idx} className="my-2 border-t" style={{ borderColor: 'var(--border-default)' }} />;
        }
        const hMatch = line.match(/^#{1,3}\s+(.+)$/);
        if (hMatch) {
          return (
            <h4 key={idx} className="text-sm font-bold pt-1" style={{ color: 'var(--accent)' }}>
              {renderInlineTokens(hMatch[1])}
            </h4>
          );
        }
        const bulletMatch = line.match(/^[-*]\s+(.+)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex gap-2 pl-1">
              <span style={{ color: 'var(--accent)' }}>•</span>
              <span className="flex-1">{renderInlineTokens(bulletMatch[1])}</span>
            </div>
          );
        }
        const numMatch = line.match(/^(\d+\.)\s+(.+)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex gap-2 pl-1">
              <span className="font-bold shrink-0" style={{ color: 'var(--accent)' }}>{numMatch[1]}</span>
              <span className="flex-1">{renderInlineTokens(numMatch[2])}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineTokens(rawLine)}</p>;
      })}
    </div>
  );
}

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
  const [academicMessages, setAcademicMessages] = useState<Message[]>([]);
  const [counselorMessages, setCounselorMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [mode, setMode] = useState<AiMode>('academic');
  const [activeMistake, setActiveMistake] = useState<MistakeLog | null>(null);
  const [ratedMessages, setRatedMessages] = useState<Record<string, string>>({});
  const [savedVaultIds, setSavedVaultIds] = useState<Record<string, boolean>>({});
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [attachedImage, setAttachedImage] = useState<PreparedChatImage | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInteractionMode(initialInteractionMode);
  }, [initialInteractionMode]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user && !wallet) {
      void refreshWallet();
    }
  }, [user, wallet, refreshWallet]);

  const messages = mode === 'academic' ? academicMessages : counselorMessages;
  const setMessages = mode === 'academic' ? setAcademicMessages : setCounselorMessages;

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
      const userMsg: Message = {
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
          const errAiMsg: Message = {
            id: String(Date.now() + 1),
            role: 'ai',
            content: data?.error || 'Session expired or rate limit reached. Please try again in a moment.',
          };
          if (targetMode === 'academic') {
            setAcademicMessages((prev) => [...prev, errAiMsg]);
          } else {
            setCounselorMessages((prev) => [...prev, errAiMsg]);
          }
          return;
        }

        if (data.message) {
          const aiResponse: Message = {
            id: String(Date.now() + 1),
            role: 'ai',
            content: data.message.content,
            sourcePrompt: effectivePrompt,
          };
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
        const fallbackMsg: Message = {
          id: String(Date.now() + 1),
          role: 'ai',
          content: 'Unable to reach the tutor right now. Please check your connection and try again.',
        };
        if (targetMode === 'academic') {
          setAcademicMessages((prev) => [...prev, fallbackMsg]);
        } else {
          setCounselorMessages((prev) => [...prev, fallbackMsg]);
        }
      } finally {
        setIsTyping(false);
      }
    },
    [academicMessages, counselorMessages, user, memoryEnabled, studentMemory, applyCreditBalance, setBillingModalOpen]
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
    sendPrompt(prompt, draft, 'academic');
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
    await sendPrompt(text, activeMistake, mode, imgToSend);
  };

  const handleSaveToMistakeVault = async (msg: Message) => {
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
    const prompt = `Walk me through this mistake from my Vault (${m.subject} · ${m.chapter}): "${m.question_text}"`;
    sendPrompt(prompt, m, 'academic');
  };

  const academicSuggestions = useMemo(() => {
    const firstWeak = studentMemory.weakTopics[0];
    const smartFirst = firstWeak
      ? `Drill my ${firstWeak.subject} (${firstWeak.chapter}) weak spot`
      : "Break down Newton's Third Law without textbook fluff";
    return [
      smartFirst,
      'Roast my understanding of SN1 vs SN2 until it sticks',
      'Give me the fastest trick for rolling motion problems',
    ];
  }, [studentMemory.weakTopics]);

  const counselorSuggestions = [
    "Syllabus feels massive right now and I'm panicking ngl",
    'Wasted two days scrolling — help me reset without guilt',
    'Give me a 15-min zero-friction comeback plan tonight',
  ];

  const handleRateMessage = async (
    msg: Message,
    rating: 'up' | 'down' | 'inaccurate',
  ) => {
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

  const currentSuggestions = mode === 'academic' ? academicSuggestions : counselorSuggestions;
  const isCounselor = mode === 'counselor';
  const isVoice = interactionMode === 'voice';
  const replyCost = costs[isCounselor ? 'chat_counselor' : 'chat_tutor']?.credits ?? 2;

  return (
    <div
      className={
        isVoice
          ? 'page-shell space-y-6'
          : 'page-shell h-[100dvh] flex flex-col !pb-24 sm:!pb-28'
      }
    >
      {/* Unified Nova Header */}
      <header className="card px-4 py-3.5 sm:px-5 mb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          {isCounselor && !isVoice ? (
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
              style={{ background: 'var(--color-success)' }}
            >
              <Heart size={19} />
            </div>
          ) : (
            <div className="relative shrink-0">
              <div
                className="w-11 h-11 rounded-2xl overflow-hidden border shadow-sm"
                style={{ background: '#13161E', borderColor: 'var(--border-strong)' }}
              >
                <img
                  src="/logo.png"
                  alt="Nova AI"
                  className="w-full h-full object-cover"
                />
              </div>
              <span
                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center"
                style={{
                  background: 'var(--color-success)',
                  borderColor: 'var(--surface-2)',
                  color: '#ffffff',
                }}
              >
                {isVoice && <Mic size={8} strokeWidth={2.8} />}
              </span>
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-1)' }}>
                {isVoice ? 'Nova · Live Voice' : isCounselor ? 'Nova · Real Talk' : 'Nova'}
              </h1>
              <span
                className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border"
                style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--accent)' }}
              >
                Study Bestie
              </span>
            </div>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-2)' }}>
              {isVoice
                ? 'Talk naturally in English, Hindi, or Hinglish — interrupt anytime.'
                : isCounselor
                ? 'Late-night real talk for stress, backlog panic, and burnout.'
                : 'Snap doubts, drill Mistake Vault traps, or hop on Live Voice.'}
            </p>
          </div>
        </div>

        {/* Mode Switcher (Chat vs Live Voice) + Chat Persona + Credits */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setBillingModalOpen(true)}
            className="font-mono-stat inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-colors hover:border-[var(--accent)]"
            style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
            title="View plans & upgrade Flow Credits"
          >
            <Coins size={13} style={{ color: 'var(--color-warning)' }} />
            {wallet?.creditsRemaining ?? 60} FC{!isVoice ? ` · ~${replyCost} FC/msg` : ''}
          </button>

          {/* Primary Chat / Live Voice Switch */}
          <div
            className="flex items-center p-1 rounded-xl border w-fit shrink-0"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
          >
            <button
              type="button"
              onClick={() => setInteractionMode('chat')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
              style={{
                background: !isVoice ? 'var(--text-1)' : 'transparent',
                color: !isVoice ? 'var(--surface-0)' : 'var(--text-2)',
              }}
            >
              <MessageSquare size={13} /> Chat
            </button>
            <button
              type="button"
              onClick={() => setInteractionMode('voice')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
              style={{
                background: isVoice ? 'var(--accent)' : 'transparent',
                color: isVoice ? '#ffffff' : 'var(--text-2)',
              }}
            >
              <Mic size={13} /> Live Voice
            </button>
          </div>

          {!isVoice && (
            <div
              className="flex items-center p-1 rounded-xl border w-fit shrink-0"
              style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
            >
              <button
                type="button"
                onClick={() => setMode('academic')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                style={{
                  background: !isCounselor ? 'var(--accent)' : 'transparent',
                  color: !isCounselor ? '#ffffff' : 'var(--text-2)',
                }}
              >
                <BookOpen size={13} /> Study Mode
              </button>
              <button
                type="button"
                onClick={() => setMode('counselor')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                style={{
                  background: isCounselor ? 'var(--color-success)' : 'transparent',
                  color: isCounselor ? '#ffffff' : 'var(--text-2)',
                }}
              >
                <Heart size={13} /> Real Talk
              </button>
            </div>
          )}
        </div>
      </header>

      {isVoice ? (
        <NovaLiveVoice embedded setCurrentPage={setCurrentPage} />
      ) : (
        <>

      {/* Memory-Aware Context Pill */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMemoryEnabled((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-semibold transition-colors"
          style={{
            background: memoryEnabled ? 'var(--accent-subtle)' : 'var(--surface-2)',
            borderColor: memoryEnabled ? 'var(--accent)' : 'var(--border-default)',
            color: memoryEnabled ? 'var(--accent)' : 'var(--text-3)',
          }}
          title="When ON, Nova tailors explanations to your exam goal, recent study rhythm, and Mistake Vault weak spots"
        >
          <Brain size={12} />
          <span>
            {memoryEnabled
              ? `Memory ON · ${studentMemory.exam}${
                  studentMemory.dueCount > 0 ? ` · ${studentMemory.dueCount} Vault due` : ''
                }${studentMemory.weeklyMinutes > 0 ? ` · ${Math.round(studentMemory.weeklyMinutes / 60 * 10) / 10}h/7d` : ''}`
              : 'Memory OFF · Fresh session'}
          </span>
        </button>
        <span className="text-[11px] hidden sm:inline" style={{ color: 'var(--text-3)' }}>
          Snap, upload, or paste (Ctrl+V) any question photo below
        </span>
      </div>

      {/* Mistake Vault Picker Bar (Academic Mode) */}
      {!isCounselor && mistakes.length > 0 && (
        <div
          className="mb-4 p-3 rounded-2xl border space-y-2"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
              <BookMarked size={13} /> Explain a Mistake from Your Vault
            </span>
            {activeMistake && (
              <button
                onClick={() => setActiveMistake(null)}
                className="text-[11px] font-semibold inline-flex items-center gap-1"
                style={{ color: 'var(--text-3)' }}
              >
                <X size={12} /> Clear context
              </button>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {mistakes.slice(0, 6).map((m) => {
              const selected = activeMistake?.id === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => handlePickMistake(m)}
                  disabled={isTyping}
                  className="px-3 py-1.5 rounded-xl border text-xs font-medium shrink-0 max-w-[240px] truncate transition-colors"
                  style={{
                    background: selected ? 'var(--accent-subtle)' : 'var(--surface-3)',
                    borderColor: selected ? 'var(--accent)' : 'var(--border-default)',
                    color: selected ? 'var(--accent)' : 'var(--text-1)',
                  }}
                  title={m.question_text}
                >
                  {m.subject}: {m.chapter || m.question_text.slice(0, 26)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto mb-4 pr-1 space-y-4 custom-scrollbar">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8">
            {isCounselor ? (
              <div
                className="w-14 h-14 rounded-2xl mb-4 flex items-center justify-center shadow-sm border"
                style={{
                  background: 'rgba(16, 185, 129, 0.12)',
                  borderColor: 'rgba(16, 185, 129, 0.28)',
                  color: 'var(--color-success)',
                }}
              >
                <Heart size={22} />
              </div>
            ) : (
              <div
                className="w-14 h-14 rounded-2xl mb-4 overflow-hidden border shadow-md"
                style={{ background: '#13161E', borderColor: 'var(--border-strong)' }}
              >
                <img src="/logo.png" alt="Nova AI" className="w-full h-full object-cover" />
              </div>
            )}
            <h2 className="font-display text-2xl font-bold mb-1.5" style={{ color: 'var(--text-1)' }}>
              {isCounselor ? "Brain feeling fried? Let's talk it out." : "What's tripping you up?"}
            </h2>
            <p className="text-xs sm:text-sm mb-6 max-w-md" style={{ color: 'var(--text-2)' }}>
              {isCounselor
                ? 'Stress, backlog panic, or low motivation — zero judgment, zero preachy lectures.'
                : 'Snap a messy page, paste a PYQ screenshot, or tap Talk Live to vibe-check a concept.'}
            </p>

            <div className="flex flex-col gap-2.5 w-full max-w-md">
              {currentSuggestions.map((suggestion, i) => (
                <button
                  key={i}
                  onClick={() => setInput(suggestion)}
                  className="card-hover p-3.5 rounded-2xl text-xs sm:text-sm text-left font-medium flex items-center justify-between gap-2 group"
                  style={{ color: 'var(--text-1)' }}
                >
                  <span>{suggestion}</span>
                  <span className="opacity-40 group-hover:opacity-100 transition-opacity" style={{ color: 'var(--accent)' }}>→</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              {msg.role === 'user' ? (
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white"
                  style={{ background: 'var(--text-2)' }}
                >
                  <User size={15} />
                </div>
              ) : isCounselor ? (
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white"
                  style={{ background: 'var(--color-success)' }}
                >
                  <Heart size={15} />
                </div>
              ) : (
                <div
                  className="w-8 h-8 rounded-xl overflow-hidden shrink-0 border shadow-sm"
                  style={{ background: '#13161E', borderColor: 'var(--border-strong)' }}
                >
                  <img src="/logo.png" alt="Nova" className="w-full h-full object-cover" />
                </div>
              )}
              <div
                className="max-w-[82%] rounded-2xl p-3.5 sm:p-4 text-sm leading-relaxed border"
                style={{
                  background: msg.role === 'user' ? 'var(--accent)' : 'var(--surface-2)',
                  borderColor: msg.role === 'user' ? 'var(--accent)' : 'var(--border-default)',
                  color: msg.role === 'user' ? '#ffffff' : 'var(--text-1)',
                }}
              >
                {msg.role === 'ai' ? (
                  <>
                    <FormattedTutorText content={msg.content} />
                    <div className="mt-2.5 pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-3)' }}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>Vibe check:</span>
                        <button
                          type="button"
                          onClick={() => void handleRateMessage(msg, 'up')}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border"
                          style={{
                            borderColor: ratedMessages[msg.id] === 'up' ? 'var(--color-success)' : 'var(--border-default)',
                            color: ratedMessages[msg.id] === 'up' ? 'var(--color-success)' : 'var(--text-2)',
                          }}
                        >
                          <ThumbsUp size={11} /> Clean
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRateMessage(msg, 'down')}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border"
                          style={{
                            borderColor: ratedMessages[msg.id] === 'down' ? 'var(--color-warning)' : 'var(--border-default)',
                            color: ratedMessages[msg.id] === 'down' ? 'var(--color-warning)' : 'var(--text-2)',
                          }}
                        >
                          <ThumbsDown size={11} /> Kinda mid
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRateMessage(msg, 'inaccurate')}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border"
                          style={{
                            borderColor: ratedMessages[msg.id] === 'inaccurate' ? 'var(--color-danger)' : 'var(--border-default)',
                            color: ratedMessages[msg.id] === 'inaccurate' ? 'var(--color-danger)' : 'var(--text-2)',
                          }}
                        >
                          <AlertTriangle size={11} /> Off track
                        </button>
                      </div>

                      {!isCounselor && user && (
                        <button
                          type="button"
                          onClick={() => void handleSaveToMistakeVault(msg)}
                          disabled={Boolean(savedVaultIds[msg.id])}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border font-semibold transition-colors"
                          style={{
                            background: savedVaultIds[msg.id] ? 'rgba(5,150,105,0.12)' : 'var(--surface-3)',
                            borderColor: savedVaultIds[msg.id] ? 'var(--color-success)' : 'var(--border-default)',
                            color: savedVaultIds[msg.id] ? 'var(--color-success)' : 'var(--accent)',
                          }}
                        >
                          {savedVaultIds[msg.id] ? <Check size={11} /> : <BookMarked size={11} />}
                          <span>{savedVaultIds[msg.id] ? 'Saved to Vault' : 'Save to Vault'}</span>
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    {msg.imagePreviewUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={msg.imagePreviewUrl}
                        alt="Uploaded study question"
                        className="max-h-56 w-auto rounded-xl object-contain border border-white/25 bg-black/20"
                      />
                    )}
                    <span className="block whitespace-pre-wrap">{msg.content}</span>
                  </div>
                )}
              </div>
            </motion.div>
          ))
        )}

        {isTyping && (
          <div className="flex gap-3">
            {isCounselor ? (
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white"
                style={{ background: 'var(--color-success)' }}
              >
                <Heart size={15} />
              </div>
            ) : (
              <div
                className="w-8 h-8 rounded-xl overflow-hidden shrink-0 border shadow-sm"
                style={{ background: '#13161E', borderColor: 'var(--border-strong)' }}
              >
                <img src="/logo.png" alt="Nova" className="w-full h-full object-cover" />
              </div>
            )}
            <div
              className="rounded-2xl p-4 flex gap-1.5 items-center border"
              style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
            >
              <div className="w-2 h-2 rounded-full animate-bounce" style={{ background: 'var(--text-3)', animationDelay: '0ms' }} />
              <div className="w-2 h-2 rounded-full animate-bounce" style={{ background: 'var(--text-3)', animationDelay: '150ms' }} />
              <div className="w-2 h-2 rounded-full animate-bounce" style={{ background: 'var(--text-3)', animationDelay: '300ms' }} />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Snap & Solve Image Preview */}
      {attachedImage && (
        <div
          className="mb-2 p-2.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--accent)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={attachedImage.dataUrl}
              alt="Question preview"
              className="w-14 h-14 rounded-xl object-cover border shrink-0"
              style={{ borderColor: 'var(--border-default)' }}
            />
            <div className="min-w-0 space-y-1">
              <div className="text-xs font-bold" style={{ color: 'var(--text-1)' }}>
                Question Photo Ready ({attachedImage.sizeLabel})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Solve step-by-step',
                  'Find where my attempt went wrong',
                  'Give me just a hint first',
                ].map((quick) => (
                  <button
                    key={quick}
                    type="button"
                    onClick={() => setInput(quick)}
                    className="px-2 py-0.5 rounded-lg border text-[11px] font-medium transition-colors"
                    style={{
                      background: 'var(--surface-3)',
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
            <X size={15} />
          </button>
        </div>
      )}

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

      {/* Input Area (supports drag-and-drop image) */}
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
        className="card p-2.5 rounded-2xl flex items-center gap-1.5 sm:gap-2 focus-within:border-[var(--accent)] transition-colors"
        style={{
          boxShadow: 'var(--card-sheen), var(--shadow-md)',
          borderColor: dragOver ? 'var(--accent)' : undefined,
        }}
      >
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          title="Snap photo with camera"
          aria-label="Snap photo with camera"
          className="h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors hover:border-[var(--accent)]"
          style={{
            background: 'var(--surface-3)',
            borderColor: 'var(--border-default)',
            color: 'var(--text-2)',
          }}
        >
          <Camera size={16} />
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Upload question image (or paste with Ctrl+V)"
          aria-label="Upload question image"
          className="h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors hover:border-[var(--accent)]"
          style={{
            background: 'var(--surface-3)',
            borderColor: 'var(--border-default)',
            color: 'var(--text-2)',
          }}
        >
          <ImagePlus size={16} />
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder={
            attachedImage
              ? 'Add note (optional) or hit Send to solve...'
              : activeMistake
              ? `Ask follow-up on ${activeMistake.subject} (${activeMistake.chapter})...`
              : isCounselor
              ? "Share what's on your mind..."
              : 'Ask Nova anything, paste a photo, or tap Talk Live...'
          }
          className="flex-1 bg-transparent border-none outline-none px-2.5 text-base sm:text-sm min-w-0"
          style={{ color: 'var(--text-1)' }}
        />
        <button
          type="button"
          onClick={() => setInteractionMode('voice')}
          title="Talk live with Nova (voice)"
          className="h-10 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors"
          style={{
            background: 'var(--surface-3)',
            borderColor: 'var(--border-default)',
            color: 'var(--accent)',
          }}
        >
          <Mic size={15} />
          <span className="hidden sm:inline">Talk Live</span>
        </button>
        <button
          onClick={handleSend}
          disabled={(!input.trim() && !attachedImage) || isTyping}
          className="btn-primary h-10 px-4 text-xs shrink-0"
        >
          <Send size={15} />
        </button>
      </div>
        </>
      )}
    </div>
  );
}
