'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { Send, Sparkles, Bot, User, Heart, BookOpen, BookMarked, X, Coins, ThumbsUp, ThumbsDown, AlertTriangle, Mic, MessageSquare } from 'lucide-react';
import type { PageId } from '@/components/Sidebar';
import { supabase } from '@/lib/supabase';
import { getAuthedJsonHeaders } from '@/lib/auth-headers';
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
  const { user, tutorMistakeDraft, openTutorWithMistake, showNotification } = useTimerStore();
  const { mistakes, fetchMistakes } = useMistakeStore();
  const { wallet, costs, applyCreditBalance, refreshWallet, setBillingModalOpen } = useCreditsStore();

  const [interactionMode, setInteractionMode] = useState<'chat' | 'voice'>(initialInteractionMode);
  const [academicMessages, setAcademicMessages] = useState<Message[]>([]);
  const [counselorMessages, setCounselorMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [mode, setMode] = useState<AiMode>('academic');
  const [activeMistake, setActiveMistake] = useState<MistakeLog | null>(null);
  const [ratedMessages, setRatedMessages] = useState<Record<string, string>>({});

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
    if (user && mistakes.length === 0) {
      fetchMistakes(user.id);
    }
  }, [user, mistakes.length, fetchMistakes]);

  const sendPrompt = useCallback(
    async (promptText: string, attachedMistake: MistakeLog | null, targetMode: AiMode) => {
      const clean = promptText.trim();
      if (!clean) return;

      const userMsg: Message = { id: String(Date.now()), role: 'user', content: clean };
      const currentList = targetMode === 'academic' ? academicMessages : counselorMessages;
      const nextList = [...currentList, userMsg];

      if (targetMode === 'academic') setAcademicMessages(nextList);
      else setCounselorMessages(nextList);

      setIsTyping(true);

      try {
        const reqId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
        const headers = await getAuthedJsonHeaders(reqId);
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            messages: nextList,
            mode: targetMode,
            mistakeContext: targetMode === 'academic' ? attachedMistake : null,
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
                user_message: clean,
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
    [academicMessages, counselorMessages, user]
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
    if (!input.trim() || isTyping) return;
    const text = input;
    setInput('');
    await sendPrompt(text, activeMistake, mode);
  };

  const handlePickMistake = (m: MistakeLog) => {
    setMode('academic');
    setActiveMistake(m);
    const prompt = `Walk me through this mistake from my Vault (${m.subject} · ${m.chapter}): "${m.question_text}"`;
    sendPrompt(prompt, m, 'academic');
  };

  const academicSuggestions = [
    "Explain Newton's Third Law with exam traps",
    'Contrast SN1 vs SN2 reactions clearly',
    'Walk me through a rotational rolling problem',
  ];

  const counselorSuggestions = [
    "I'm feeling overwhelmed before my upcoming test.",
    'How do I recover after wasting two days?',
    'Help me reset my study anxiety calmly.',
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
          : 'page-shell h-[calc(100dvh-72px)] md:h-[100dvh] flex flex-col !pb-4'
      }
    >
      {/* Unified Nova Header */}
      <header className="card px-4 py-3.5 sm:px-5 mb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 pr-11 md:pr-5">
        <div className="flex items-center gap-3.5">
          {isVoice ? (
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
              style={{ background: 'var(--accent-grad)' }}
            >
              <Mic size={19} />
            </div>
          ) : isCounselor ? (
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
              style={{ background: 'var(--color-success)' }}
            >
              <Heart size={19} />
            </div>
          ) : (
            <div
              className="w-11 h-11 rounded-2xl p-0.5 shrink-0 shadow-sm"
              style={{ background: 'var(--accent-grad)' }}
            >
              <img
                src="/logo.png"
                alt="Nova AI"
                className="w-full h-full rounded-[14px] object-cover"
              />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-1)' }}>
                {isVoice ? 'Nova · Live Voice' : isCounselor ? 'Nova · Counselor' : 'Nova'}
              </h1>
              <span
                className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border"
                style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--accent)' }}
              >
                Study Flow AI
              </span>
            </div>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-2)' }}>
              {isVoice
                ? 'Talk naturally in English, Hindi or Hinglish — interrupt anytime.'
                : isCounselor
                ? 'Calm support for stress, overwhelm, and exam pressure.'
                : 'Concept clarity, Mistake Vault breakdowns, or tap Live Voice to talk.'}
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
                <BookOpen size={13} /> Academic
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
                <Heart size={13} /> Counselor
              </button>
            </div>
          )}
        </div>
      </header>

      {isVoice ? (
        <NovaLiveVoice embedded setCurrentPage={setCurrentPage} />
      ) : (
        <>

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
            <div
              className="w-16 h-16 rounded-3xl p-1 mb-4 shadow-md"
              style={{
                background: isCounselor
                  ? 'linear-gradient(135deg, #059669 0%, #10b981 100%)'
                  : 'var(--accent-grad)',
              }}
            >
              <div
                className="w-full h-full rounded-[20px] flex items-center justify-center"
                style={{ background: 'var(--surface-2)', color: isCounselor ? 'var(--color-success)' : 'var(--accent)' }}
              >
                <Sparkles size={24} />
              </div>
            </div>
            <h2 className="font-display text-2xl font-bold mb-1.5" style={{ color: 'var(--text-1)' }}>
              {isCounselor ? 'How are you feeling today?' : 'What would you like clarified?'}
            </h2>
            <p className="text-xs sm:text-sm mb-6 max-w-md" style={{ color: 'var(--text-2)' }}>
              {isCounselor
                ? 'Share stress, burnout, or pacing worries — judgment-free support anytime.'
                : 'Select any mistake from your Mistake Vault above, type a concept below, or tap Talk Live.'}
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
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white"
                style={{
                  background:
                    msg.role === 'user'
                      ? 'var(--text-2)'
                      : isCounselor
                      ? 'var(--color-success)'
                      : 'var(--accent)',
                }}
              >
                {msg.role === 'user' ? <User size={15} /> : isCounselor ? <Heart size={15} /> : <Bot size={15} />}
              </div>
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
                    <div className="mt-2.5 pt-2 border-t flex items-center gap-2 text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-3)' }}>
                      <span>Was this clear?</span>
                      <button
                        type="button"
                        onClick={() => void handleRateMessage(msg, 'up')}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border"
                        style={{
                          borderColor: ratedMessages[msg.id] === 'up' ? 'var(--color-success)' : 'var(--border-default)',
                          color: ratedMessages[msg.id] === 'up' ? 'var(--color-success)' : 'var(--text-2)',
                        }}
                      >
                        <ThumbsUp size={11} /> Helpful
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
                        <ThumbsDown size={11} /> Confusing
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
                        <AlertTriangle size={11} /> Incorrect
                      </button>
                    </div>
                  </>
                ) : (
                  <span className="whitespace-pre-wrap">{msg.content}</span>
                )}
              </div>
            </motion.div>
          ))
        )}

        {isTyping && (
          <div className="flex gap-3">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white"
              style={{ background: isCounselor ? 'var(--color-success)' : 'var(--accent)' }}
            >
              {isCounselor ? <Heart size={15} /> : <Bot size={15} />}
            </div>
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

      {/* Input Area */}
      <div
        className="card p-2.5 rounded-2xl flex items-center gap-2 focus-within:border-[var(--accent)]"
        style={{ boxShadow: 'var(--card-sheen), var(--shadow-md)' }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder={
            activeMistake
              ? `Ask follow-up on ${activeMistake.subject} (${activeMistake.chapter})...`
              : isCounselor
              ? "Share what's on your mind..."
              : 'Ask Nova anything or tap the mic to talk live...'
          }
          className="flex-1 bg-transparent border-none outline-none px-3 text-base sm:text-sm"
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
          disabled={!input.trim() || isTyping}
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
