'use client';

import { motion, useReducedMotion } from 'framer-motion';

export type NovaCrestSize = 'sm' | 'md' | 'lg' | 'orb';
export type NovaCrestState = 'idle' | 'thinking' | 'listening' | 'speaking';

interface NovaCrestProps {
  size?: NovaCrestSize;
  state?: NovaCrestState;
  tone?: 'accent' | 'counselor';
  audioLevel?: number;
}

const SIZE_MAP: Record<NovaCrestSize, number> = {
  sm: 32,
  md: 44,
  lg: 72,
  orb: 132,
};

/**
 * Shared living emblem for Nova AI: rotating luminous orbital ring around
 * Study Flow's obsidian crest (or equalizer waveform sphere in Live Voice Orb mode).
 */
export default function NovaCrest({
  size = 'sm',
  state = 'idle',
  tone = 'accent',
  audioLevel = 0,
}: NovaCrestProps) {
  const prefersReduced = useReducedMotion();
  const px = SIZE_MAP[size];
  const isOrb = size === 'orb';
  const clampedAudio = Math.max(0, Math.min(1, audioLevel));

  const ringGradient =
    tone === 'counselor'
      ? 'conic-gradient(from 40deg, #10b981, #14b8a6, transparent 58%, #34d399)'
      : state === 'listening'
      ? 'conic-gradient(from 40deg, #10b981, #0ea5e9, transparent 55%, #34d399)'
      : 'conic-gradient(from 40deg, #4f46e5, #0ea5e9, transparent 55%, #6366f1)';

  const spinDuration =
    state === 'thinking' ? 1.8 : state === 'speaking' ? 4.5 : state === 'listening' ? 6 : 11;

  const reactiveScale = isOrb
    ? 1 + clampedAudio * 0.14 + (state === 'speaking' ? 0.04 : 0)
    : 1;

  return (
    <div
      className="relative flex items-center justify-center shrink-0 select-none"
      style={{ width: px, height: px }}
      aria-hidden="true"
    >
      {/* Ambient outer pulse halo */}
      {!prefersReduced && (state !== 'idle' || isOrb) && (
        <motion.span
          className="absolute inset-0 pointer-events-none"
          style={{
            borderRadius: isOrb ? '9999px' : '22px',
            border: `2px solid ${
              tone === 'counselor' || state === 'listening' ? '#10b981' : '#4f46e5'
            }`,
          }}
          animate={{
            scale: [0.94, isOrb ? 1.38 : 1.32],
            opacity: [state === 'idle' ? 0.25 : 0.65, 0],
          }}
          transition={{
            duration: state === 'thinking' ? 1.4 : 2.3,
            repeat: Infinity,
            ease: 'easeOut',
          }}
        />
      )}

      {/* Main emblem / orb container */}
      <motion.div
        animate={{ scale: prefersReduced ? 1 : reactiveScale }}
        transition={{ type: 'spring', stiffness: 280, damping: 20 }}
        className="relative w-full h-full flex items-center justify-center overflow-hidden shadow-md"
        style={{
          borderRadius: isOrb ? '9999px' : px >= 64 ? '22px' : '12px',
          background: isOrb
            ? state === 'listening'
              ? 'radial-gradient(circle at 30% 30%, #34d399, #0ea5e9 56%, #13161e)'
              : 'radial-gradient(circle at 30% 30%, #67e8f9, #4f46e5 58%, #13161e)'
            : '#13161E',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          boxShadow: isOrb
            ? `0 0 ${28 + Math.round(clampedAudio * 32)}px rgba(79,70,229,0.52), 0 0 ${
                56 + Math.round(clampedAudio * 44)
              }px rgba(14,165,233,0.28)`
            : undefined,
        }}
      >
        {/* Rotating orbital conic ring */}
        <motion.div
          className="absolute inset-0.5 pointer-events-none"
          style={{
            borderRadius: isOrb ? '9999px' : px >= 64 ? '20px' : '10px',
            background: ringGradient,
            opacity: isOrb ? 0.42 : state === 'thinking' ? 0.95 : 0.72,
          }}
          animate={prefersReduced ? undefined : { rotate: 360 }}
          transition={{ duration: spinDuration, repeat: Infinity, ease: 'linear' }}
        />

        {isOrb ? (
          <div className="relative z-10 flex items-center gap-1.5 h-10 px-3">
            {[0, 1, 2, 3, 4].map((bar) => {
              const peak = 0.4 + Math.min(0.6, clampedAudio * 0.8 + (state === 'speaking' ? 0.35 : 0.15));
              return (
                <motion.span
                  key={bar}
                  className="w-1.5 rounded-full"
                  style={{ height: 32, backgroundColor: '#ffffff' }}
                  animate={
                    prefersReduced
                      ? { scaleY: 0.45 }
                      : { scaleY: [0.28, peak, 0.35] }
                  }
                  transition={{
                    duration: state === 'speaking' ? 0.65 : 1.05,
                    repeat: Infinity,
                    delay: bar * 0.11,
                    ease: 'easeInOut',
                  }}
                />
              );
            })}
          </div>
        ) : (
          <div
            className="relative z-10 overflow-hidden flex items-center justify-center"
            style={{
              width: '78%',
              height: '78%',
              borderRadius: px >= 64 ? '16px' : '8px',
              background: '#13161E',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Nova AI" className="w-full h-full object-cover" />
          </div>
        )}
      </motion.div>
    </div>
  );
}
