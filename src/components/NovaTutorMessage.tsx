'use client';

import { useState, useEffect, useMemo } from 'react';
import katex from 'katex';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  Copy,
  ThumbsUp,
  ThumbsDown,
  AlertTriangle,
  BookMarked,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import NovaCrest from '@/components/NovaCrest';

export interface TutorMessageData {
  id: string;
  role: 'user' | 'ai';
  content: string;
  imagePreviewUrl?: string;
  sourcePrompt?: string;
}

interface NovaTutorMessageProps {
  message: TutorMessageData;
  isCounselor: boolean;
  isLatest: boolean;
  isNew: boolean;
  canSaveVault: boolean;
  savedToVault: boolean;
  ratedValue?: string;
  onRate: (rating: 'up' | 'down' | 'inaccurate') => void;
  onSaveVault: () => void;
  onQuickFollowUp: (prompt: string) => void;
}

function renderKatexHtml(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return '';
  }
}

function renderInlineContent(text: string): React.ReactNode[] {
  const tokenRegex = /(\$\$[^$]+\$\$|\\\[[\s\S]+?\\\]|\\\([^\n]+?\\\)|\$[^$\n]+\$|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];

    if (
      (token.startsWith('$$') && token.endsWith('$$')) ||
      (token.startsWith('\\[') && token.endsWith('\\]'))
    ) {
      const expr = token.slice(2, -2);
      const html = renderKatexHtml(expr, false);
      nodes.push(
        html ? (
          <span
            key={key++}
            className="inline-block px-2 py-0.5 mx-0.5 rounded-lg align-middle"
            style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)' }}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <code key={key++} className="font-mono text-xs px-1.5 py-0.5 rounded" style={{ background: 'var(--surface-3)' }}>
            {expr}
          </code>
        )
      );
    } else if (
      (token.startsWith('$') && token.endsWith('$')) ||
      (token.startsWith('\\(') && token.endsWith('\\)'))
    ) {
      const expr = token.startsWith('\\(') ? token.slice(2, -2) : token.slice(1, -1);
      const html = renderKatexHtml(expr, false);
      nodes.push(
        html ? (
          <span key={key++} className="inline-block px-0.5 align-baseline" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <code key={key++} className="font-mono text-xs px-1 rounded" style={{ background: 'var(--surface-3)' }}>
            {expr}
          </code>
        )
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key++} className="font-bold" style={{ color: 'var(--text-1)' }}>
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(<em key={key++}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key++}
          className="font-mono text-xs px-1.5 py-0.5 rounded-md"
          style={{ background: 'var(--surface-3)', color: 'var(--text-1)' }}
        >
          {token.slice(1, -1)}
        </code>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

type ParsedBlock =
  | { type: 'math'; expr: string }
  | { type: 'code'; lang: string; code: string }
  | { type: 'lines'; lines: string[] };

function splitBlocks(content: string): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  const blockPattern = /(```[a-zA-Z0-9_-]*\n[\s\S]*?```|\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\])/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = blockPattern.exec(content)) !== null) {
    if (match.index > lastIndex) {
      blocks.push({ type: 'lines', lines: content.slice(lastIndex, match.index).split('\n') });
    }
    const raw = match[0];
    if (raw.startsWith('```')) {
      const nl = raw.indexOf('\n');
      const lang = nl > 3 ? raw.slice(3, nl).trim() : '';
      const code = nl > -1 ? raw.slice(nl + 1, -3).trimEnd() : raw.slice(3, -3);
      blocks.push({ type: 'code', lang, code });
    } else {
      blocks.push({ type: 'math', expr: raw.slice(2, -2).trim() });
    }
    lastIndex = blockPattern.lastIndex;
  }

  if (lastIndex < content.length) {
    blocks.push({ type: 'lines', lines: content.slice(lastIndex).split('\n') });
  }
  return blocks;
}

function FormattedNovaBody({ content }: { content: string }) {
  const blocks = useMemo(() => splitBlocks(content), [content]);

  return (
    <div className="space-y-2.5">
      {blocks.map((block, bIdx) => {
        if (block.type === 'math') {
          const html = renderKatexHtml(block.expr, true);
          return (
            <div
              key={bIdx}
              className="rounded-2xl border px-4 py-3 my-2 overflow-x-auto shadow-sm"
              style={{
                background: 'var(--surface-1)',
                borderColor: 'rgba(79, 70, 229, 0.28)',
                boxShadow: '0 6px 20px rgba(79, 70, 229, 0.06)',
              }}
            >
              {html ? (
                <div className="text-center text-sm sm:text-base" style={{ color: 'var(--text-1)' }} dangerouslySetInnerHTML={{ __html: html }} />
              ) : (
                <pre className="font-mono text-xs text-center whitespace-pre-wrap" style={{ color: 'var(--accent)' }}>
                  {block.expr}
                </pre>
              )}
            </div>
          );
        }

        if (block.type === 'code') {
          return (
            <div
              key={bIdx}
              className="rounded-2xl border overflow-hidden my-2"
              style={{ background: '#13161E', borderColor: 'var(--border-strong)' }}
            >
              {block.lang && (
                <div className="px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400 border-b border-white/10">
                  {block.lang}
                </div>
              )}
              <pre className="p-3.5 text-xs font-mono overflow-x-auto leading-relaxed" style={{ color: '#F4F4F5' }}>
                <code>{block.code}</code>
              </pre>
            </div>
          );
        }

        return (
          <div key={bIdx} className="space-y-1.5">
            {block.lines.map((rawLine, lIdx) => {
              const line = rawLine.trim();
              if (!line) return <div key={lIdx} className="h-1" />;
              if (/^(-{3,}|\*{3,})$/.test(line)) {
                return <hr key={lIdx} className="my-2 border-t" style={{ borderColor: 'var(--border-subtle)' }} />;
              }
              const hMatch = line.match(/^#{1,3}\s+(.+)$/);
              if (hMatch) {
                return (
                  <h4 key={lIdx} className="text-sm font-bold pt-1" style={{ color: 'var(--text-1)' }}>
                    {renderInlineContent(hMatch[1])}
                  </h4>
                );
              }
              const bulletMatch = line.match(/^[-*]\s+(.+)$/);
              if (bulletMatch) {
                return (
                  <div key={lIdx} className="flex gap-2.5 pl-0.5">
                    <span className="font-bold shrink-0" style={{ color: 'var(--accent)' }}>•</span>
                    <span className="flex-1">{renderInlineContent(bulletMatch[1])}</span>
                  </div>
                );
              }
              const numMatch = line.match(/^(\d+\.)\s+(.+)$/);
              if (numMatch) {
                return (
                  <div key={lIdx} className="flex gap-2.5 pl-0.5">
                    <span className="font-bold shrink-0 tabular-nums" style={{ color: 'var(--accent)' }}>
                      {numMatch[1]}
                    </span>
                    <span className="flex-1">{renderInlineContent(numMatch[2])}</span>
                  </div>
                );
              }
              return <p key={lIdx}>{renderInlineContent(rawLine)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Editorial borderless Nova reply + clean user bubble with smooth kinetic reveal,
 * KaTeX equations, hover-only micro actions, and 1-tap follow-up chips.
 */
export default function NovaTutorMessage({
  message,
  isCounselor,
  isLatest,
  isNew,
  canSaveVault,
  savedToVault,
  ratedValue,
  onRate,
  onSaveVault,
  onQuickFollowUp,
}: NovaTutorMessageProps) {
  const prefersReduced = useReducedMotion();
  const [copied, setCopied] = useState(false);

  const tokens = useMemo(() => message.content.split(/(\s+)/), [message.content]);
  const [visibleCount, setVisibleCount] = useState<number>(() =>
    !isNew || prefersReduced || message.role === 'user' ? tokens.length : Math.min(8, tokens.length)
  );

  useEffect(() => {
    if (!isNew || prefersReduced || message.role === 'user') {
      setVisibleCount(tokens.length);
      return;
    }
    setVisibleCount(Math.min(8, tokens.length));
    const stepSize = tokens.length > 260 ? 6 : 3;
    const id = setInterval(() => {
      setVisibleCount((prev) => {
        if (prev >= tokens.length) {
          clearInterval(id);
          return tokens.length;
        }
        return Math.min(tokens.length, prev + stepSize);
      });
    }, 24);
    return () => clearInterval(id);
  }, [isNew, prefersReduced, message.role, tokens]);

  const isRevealing = message.role === 'ai' && visibleCount < tokens.length;
  const displayContent = isRevealing ? tokens.slice(0, visibleCount).join('') : message.content;

  if (message.role === 'user') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="flex justify-end"
      >
        <div
          className="max-w-[82%] sm:max-w-[75%] rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm leading-relaxed shadow-sm space-y-2"
          style={{
            background: isCounselor ? 'var(--color-success)' : 'var(--accent-grad)',
            color: '#ffffff',
          }}
        >
          {message.imagePreviewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={message.imagePreviewUrl}
              alt="Uploaded study question"
              className="max-h-56 w-auto rounded-xl object-contain border border-white/25 bg-black/20"
            />
          )}
          <span className="block whitespace-pre-wrap">{message.content}</span>
        </div>
      </motion.div>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="group flex gap-3.5 items-start"
    >
      <div className="pt-0.5 shrink-0">
        <NovaCrest
          size="sm"
          state={isRevealing ? 'thinking' : 'idle'}
          tone={isCounselor ? 'counselor' : 'accent'}
        />
      </div>

      <div className="flex-1 min-w-0 space-y-2.5 text-sm leading-relaxed" style={{ color: 'var(--text-1)' }}>
        <FormattedNovaBody content={displayContent} />

        {isRevealing && (
          <span
            className="inline-block w-1.5 h-4 rounded-full align-middle animate-pulse"
            style={{ background: 'var(--accent)' }}
          />
        )}

        {/* Smart Follow-Up Chips (Latest Academic Reply Only) */}
        {isLatest && !isRevealing && !isCounselor && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => onQuickFollowUp('Quiz me with 1 quick trap question on this')}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full border text-xs font-semibold transition-colors hover:border-[var(--accent)]"
              style={{
                background: 'var(--surface-1)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-1)',
              }}
            >
              <span>Quiz me</span>
              <ArrowRight size={11} style={{ color: 'var(--accent)' }} />
            </button>
            <button
              type="button"
              onClick={() => onQuickFollowUp('Explain this again even simpler in Hinglish')}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full border text-xs font-semibold transition-colors hover:border-[var(--accent)]"
              style={{
                background: 'var(--surface-1)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-2)',
              }}
            >
              <Sparkles size={11} style={{ color: 'var(--accent)' }} />
              <span>Simpler · Hinglish</span>
            </button>
          </div>
        )}

        {/* Subtle Hover-Only on Desktop / Tappable Muted on Touch Action Dock */}
        {!isRevealing && (
          <div
            className="flex flex-wrap items-center gap-2.5 pt-0.5 text-[11px] opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
            style={{ color: 'var(--text-3)' }}
          >
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 hover:text-[var(--text-1)] transition-colors"
              title="Copy response"
            >
              {copied ? <Check size={12} style={{ color: 'var(--color-success)' }} /> : <Copy size={12} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <span aria-hidden="true">·</span>

            <button
              type="button"
              onClick={() => onRate('up')}
              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--color-success)]"
              style={{ color: ratedValue === 'up' ? 'var(--color-success)' : undefined }}
              title="Clean answer"
            >
              <ThumbsUp size={11} />
            </button>
            <button
              type="button"
              onClick={() => onRate('down')}
              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--color-warning)]"
              style={{ color: ratedValue === 'down' ? 'var(--color-warning)' : undefined }}
              title="Confusing"
            >
              <ThumbsDown size={11} />
            </button>
            <button
              type="button"
              onClick={() => onRate('inaccurate')}
              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--color-danger)]"
              style={{ color: ratedValue === 'inaccurate' ? 'var(--color-danger)' : undefined }}
              title="Flag concept or math error"
            >
              <AlertTriangle size={11} />
            </button>

            {canSaveVault && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onSaveVault}
                  disabled={savedToVault}
                  className="inline-flex items-center gap-1 font-semibold transition-colors"
                  style={{
                    color: savedToVault ? 'var(--color-success)' : 'var(--accent)',
                  }}
                >
                  {savedToVault ? <Check size={11} /> : <BookMarked size={11} />}
                  <span>{savedToVault ? 'Saved' : '+ Save Vault'}</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
