'use client';

import { soundscapeEngine } from '@/lib/soundscape';

export interface NovaCompletionContext {
  kind: 'focus' | 'break' | 'duel';
  subject?: string;
  topic?: string;
  minutes?: number;
  xpEarned?: number;
  retentionScore?: number;
}

type SpeechListener = (speaking: boolean) => void;

const speechListeners = new Set<SpeechListener>();
let speakingNow = false;
let pendingHiddenCtx: NovaCompletionContext | null = null;
let speakDelayTimer: ReturnType<typeof setTimeout> | null = null;

function notifySpeechState(next: boolean): void {
  speakingNow = next;
  speechListeners.forEach((fn) => {
    try {
      fn(next);
    } catch {}
  });
}

export function isNovaSpeakingNow(): boolean {
  return speakingNow;
}

export function subscribeNovaSpeech(listener: SpeechListener): () => void {
  speechListeners.add(listener);
  return () => {
    speechListeners.delete(listener);
  };
}

export function buildNovaCompletionPhrase(ctx: NovaCompletionContext): string {
  const mins = Math.max(1, Math.round(ctx.minutes ?? 25));
  const subject = (ctx.subject || 'your study block').trim();
  const topic = (ctx.topic || '').trim();
  const topicClause = topic ? ` on ${topic.slice(0, 40)}` : '';
  const xp = Math.max(0, Math.round(ctx.xpEarned ?? mins));

  if (ctx.kind === 'break') {
    return "Break complete! Stretch your shoulders, take a sip of water, and let's dive back into your next focus block.";
  }

  if (ctx.kind === 'duel') {
    return `Well done, champion! You won the focus duel and locked in ${mins} minutes of pure concentration on ${subject}.`;
  }

  const variants = [
    `Well done! ${mins} minutes of ${subject}${topicClause} locked in.${xp > 0 ? ` Plus ${xp} XP banked.` : ''} Take a breather, you earned it!`,
    `Awesome focus! You stayed steady for ${mins} minutes on ${subject}${topicClause}. Your bonsai grew stronger today.`,
    `Boom, session complete! ${mins} minutes of ${subject}${topicClause} crushed.${xp > 0 ? ` That is ${xp} more XP toward your goal.` : ''}`,
    `Solid discipline! ${mins} minutes of ${subject}${topicClause} finished cleanly. Rest your eyes for a moment and celebrate the win!`,
  ];

  const idx = Math.floor(Math.random() * variants.length);
  return variants[idx];
}

function scoreVoice(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLowerCase();
  const lang = (voice.lang || '').toLowerCase();
  if (!lang.startsWith('en')) return -1;

  let score = 10;
  if (lang === 'en-in') score += 35;
  if (name.includes('natural')) score += 30;
  if (name.includes('neural') || name.includes('online')) score += 20;
  if (name.includes('neerja') || name.includes('aria') || name.includes('jenny') || name.includes('google')) {
    score += 18;
  }
  if (name.includes('female') || name.includes('samantha') || name.includes('heera')) {
    score += 8;
  }
  if (voice.localService) score += 2;
  return score;
}

export function pickBestNovaVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;
  for (const v of voices) {
    const s = scoreVoice(v);
    if (s > bestScore) {
      bestScore = s;
      best = v;
    }
  }
  return best;
}

function speakInternal(text: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;

  try {
    const synth = window.speechSynthesis;
    if (!synth) return false;

    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = synth.getVoices();
    const chosen = pickBestNovaVoice(voices);
    if (chosen) {
      utterance.voice = chosen;
      utterance.lang = chosen.lang;
    } else {
      utterance.lang = 'en-IN';
    }

    utterance.rate = 1.02;
    utterance.pitch = 1.04;
    utterance.volume = 0.95;

    let started = false;
    utterance.onstart = () => {
      started = true;
      pendingHiddenCtx = null;
      notifySpeechState(true);
    };
    utterance.onend = () => {
      notifySpeechState(false);
    };
    utterance.onerror = () => {
      notifySpeechState(false);
    };

    synth.speak(utterance);

    // Some mobile/desktop browsers ignore speechSynthesis while tab is minimized;
    // detect silence if hidden and queue replay when returning to the tab.
    setTimeout(() => {
      if (!started && typeof document !== 'undefined' && document.hidden) {
        notifySpeechState(false);
      }
    }, 300);

    return true;
  } catch {
    notifySpeechState(false);
    return false;
  }
}

export function stopNovaAlarm(): void {
  pendingHiddenCtx = null;
  if (speakDelayTimer) {
    clearTimeout(speakDelayTimer);
    speakDelayTimer = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
  notifySpeechState(false);
}

/**
 * Plays an uplifting completion chime and lets Nova congratulate the student out loud.
 * If the tab was minimized/backgrounded and the browser suppressed speech, queues the greeting
 * so it speaks the instant the student returns to the tab.
 */
export function triggerNovaCompletionAlarm(
  ctx: NovaCompletionContext,
  opts?: { voiceEnabled?: boolean; playChime?: boolean; delaySpeechMs?: number }
): void {
  const playChime = opts?.playChime !== false;
  const voiceEnabled = opts?.voiceEnabled !== false;
  const delayMs = opts?.delaySpeechMs ?? 450;

  if (playChime) {
    soundscapeEngine.playCompletionChime(ctx.kind === 'break' ? 'break' : 'focus');
  }

  if (!voiceEnabled) {
    pendingHiddenCtx = null;
    return;
  }

  if (typeof document !== 'undefined' && document.hidden) {
    pendingHiddenCtx = ctx;
  } else {
    pendingHiddenCtx = null;
  }

  if (speakDelayTimer) {
    clearTimeout(speakDelayTimer);
  }

  const phrase = buildNovaCompletionPhrase(ctx);
  speakDelayTimer = setTimeout(() => {
    speakDelayTimer = null;
    speakInternal(phrase);
  }, delayMs);
}

export function flushPendingNovaAlarm(): void {
  if (!pendingHiddenCtx) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const ctx = pendingHiddenCtx;
  pendingHiddenCtx = null;
  soundscapeEngine.unlockAudio();
  speakInternal(buildNovaCompletionPhrase(ctx));
}
