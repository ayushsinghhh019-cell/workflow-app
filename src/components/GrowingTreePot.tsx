'use client';

import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AtmosphereId } from '@/store/useTimerStore';

export interface AtmosphereTheme {
  id: AtmosphereId;
  label: string;
  scienceHint: string;
  bgGradient: string;
  isLightSurface: boolean;
  textPrimary: string;
  textSecondary: string;
  cardBg: string;
  cardBorder: string;
  accent: string;
  potFill: string;
  potRim: string;
  potShadow: string;
  timerColor: string;
  leafColors: [string, string, string];
  blossomColor: string;
  swatchColor: string;
  particleType: 'rain' | 'embers' | 'fireflies' | 'motes';
}

export const ATMOSPHERES: Record<AtmosphereId, AtmosphereTheme> = {
  emerald: {
    id: 'emerald',
    label: 'Rain Emerald',
    scienceHint: 'Attention Restoration · Lowers eye fatigue & cortisol',
    bgGradient: 'linear-gradient(165deg, #061D18 0%, #0E382F 55%, #12483C 100%)',
    isLightSurface: false,
    textPrimary: '#ECFDF5',
    textSecondary: 'rgba(209, 250, 229, 0.72)',
    cardBg: 'rgba(6, 29, 24, 0.62)',
    cardBorder: 'rgba(52, 211, 153, 0.24)',
    accent: '#34D399',
    potFill: '#8F482D',
    potRim: '#A85839',
    potShadow: 'rgba(0, 0, 0, 0.45)',
    timerColor: '#FFFBEB',
    leafColors: ['#10B981', '#34D399', '#6EE7B7'],
    blossomColor: '#FDE68A',
    swatchColor: '#10B981',
    particleType: 'rain',
  },
  crimson: {
    id: 'crimson',
    label: 'Crimson Hearth',
    scienceHint: 'Warm Low-Blue Spectrum · Cozy night focus & calm',
    bgGradient: 'linear-gradient(165deg, #24070E 0%, #4A101C 55%, #5F1725 100%)',
    isLightSurface: false,
    textPrimary: '#FFF1F2',
    textSecondary: 'rgba(254, 205, 211, 0.75)',
    cardBg: 'rgba(38, 8, 15, 0.62)',
    cardBorder: 'rgba(251, 113, 133, 0.28)',
    accent: '#FB7185',
    potFill: '#5B1A26',
    potRim: '#752332',
    potShadow: 'rgba(0, 0, 0, 0.48)',
    timerColor: '#FEF3C7',
    leafColors: ['#E11D48', '#FB7185', '#FDA4AF'],
    blossomColor: '#FEF08A',
    swatchColor: '#E11D48',
    particleType: 'embers',
  },
  cobalt: {
    id: 'cobalt',
    label: 'Midnight Cobalt',
    scienceHint: 'Analytical Flow · Stimulates prefrontal alertness',
    bgGradient: 'linear-gradient(165deg, #071026 0%, #10234D 55%, #163069 100%)',
    isLightSurface: false,
    textPrimary: '#EFF6FF',
    textSecondary: 'rgba(191, 219, 254, 0.75)',
    cardBg: 'rgba(9, 20, 46, 0.62)',
    cardBorder: 'rgba(56, 189, 248, 0.26)',
    accent: '#38BDF8',
    potFill: '#1A3263',
    potRim: '#244382',
    potShadow: 'rgba(0, 0, 0, 0.48)',
    timerColor: '#F0F9FF',
    leafColors: ['#0284C7', '#38BDF8', '#7DD3FC'],
    blossomColor: '#E0F2FE',
    swatchColor: '#2563EB',
    particleType: 'fireflies',
  },
  daylight: {
    id: 'daylight',
    label: 'Daylight Paper',
    scienceHint: 'Warm Ivory Paper · Zero LCD glare for daytime study',
    bgGradient: 'linear-gradient(165deg, #F7F4EC 0%, #EFEAE0 55%, #E8E1D3 100%)',
    isLightSurface: true,
    textPrimary: '#18181B',
    textSecondary: 'rgba(24, 24, 27, 0.64)',
    cardBg: 'rgba(255, 255, 255, 0.85)',
    cardBorder: 'rgba(24, 24, 27, 0.10)',
    accent: '#4F46E5',
    potFill: '#242048',
    potRim: '#322C63',
    potShadow: 'rgba(24, 24, 27, 0.18)',
    timerColor: '#FFFFFF',
    leafColors: ['#059669', '#10B981', '#34D399'],
    blossomColor: '#F59E0B',
    swatchColor: '#F5F2EB',
    particleType: 'motes',
  },
};

// ── Ambient Background Canvas ─────────────────────────────────────────────────
export function AtmosphereCanvas({
  atmosphere,
  isActive,
}: {
  atmosphere: AtmosphereId;
  isActive: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mode = ATMOSPHERES[atmosphere].particleType;
    const count = mode === 'rain' ? 56 : 36;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      speed: 0.5 + Math.random() * 0.9,
      size: 1.2 + Math.random() * 2.2,
      alpha: 0.18 + Math.random() * 0.42,
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = parent.clientWidth * dpr;
      canvas.height = parent.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (time: number) => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : 800;
      const h = parent ? parent.clientHeight : 600;
      ctx.clearRect(0, 0, w, h);

      const speedMul = isActive ? 1.0 : 0.45;

      for (const p of particles) {
        if (mode === 'rain') {
          p.y += 0.011 * p.speed * speedMul;
          p.x -= 0.0018 * p.speed * speedMul;
          if (p.y > 1.05) {
            p.y = -0.05;
            p.x = Math.random() * 1.1;
          }
          ctx.strokeStyle = `rgba(167, 243, 208, ${p.alpha})`;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(p.x * w, p.y * h);
          ctx.lineTo(p.x * w - 4, p.y * h + 18);
          ctx.stroke();
        } else if (mode === 'embers') {
          p.y -= 0.0022 * p.speed * speedMul;
          p.x += Math.sin(time * 0.001 + p.phase) * 0.0005;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          ctx.fillStyle = `rgba(253, 186, 116, ${p.alpha + 0.15})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, p.size * 1.25, 0, Math.PI * 2);
          ctx.fill();
        } else if (mode === 'fireflies') {
          p.y += Math.sin(time * 0.0009 + p.phase) * 0.00045 * speedMul;
          p.x += Math.cos(time * 0.0007 + p.phase) * 0.00045 * speedMul;
          const pulse = 0.55 + 0.45 * Math.sin(time * 0.002 + p.phase);
          ctx.fillStyle = `rgba(125, 211, 252, ${(p.alpha + 0.1) * pulse})`;
          ctx.beginPath();
          ctx.arc(((p.x % 1) + 1) % 1 * w, ((p.y % 1) + 1) % 1 * h, p.size * 1.35, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Daylight sunlit dust motes
          p.y -= 0.0007 * p.speed * speedMul;
          p.x += Math.sin(time * 0.0006 + p.phase) * 0.0003;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          ctx.fillStyle = `rgba(79, 70, 229, ${p.alpha * 0.35})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, p.size * 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [atmosphere, isActive]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />;
}

// ── Growth Stage Helper ──────────────────────────────────────────────────────
export function getGrowthStage(progress: number): string {
  if (progress >= 99) return 'Full Bloom';
  if (progress >= 72) return 'Pre-Bloom';
  if (progress >= 38) return 'Flourishing';
  if (progress >= 15) return 'Sapling';
  if (progress >= 3) return 'Sprout';
  return 'Seed';
}

// ── Living Tree Inside Ceramic Timer Pot ─────────────────────────────────────
export function GrowingTreePot({
  progress,
  h,
  m,
  s,
  atmosphere,
  isActive,
  isUrgent,
  mode,
}: {
  progress: number;
  h: string;
  m: string;
  s: string;
  atmosphere: AtmosphereId;
  isActive: boolean;
  isUrgent: boolean;
  mode: 'focus' | 'break' | 'stopwatch';
}) {
  const theme = ATMOSPHERES[atmosphere];
  const pct = Math.max(0, Math.min(100, progress));

  // Smooth continuous interpolation curves for tree growth
  const treeScale = 0.28 + (pct / 100) * 0.72;
  const branchSpread = Math.max(0.15, Math.min(1, pct / 45));
  const leftCanopyScale = Math.max(0, Math.min(1, (pct - 16) / 34));
  const rightCanopyScale = Math.max(0, Math.min(1, (pct - 26) / 34));
  const topCanopyScale = Math.max(0, Math.min(1, (pct - 38) / 38));
  const blossomOpacity = Math.max(0, Math.min(1, (pct - 75) / 22));

  const ringRadius = 112;
  const circumference = 2 * Math.PI * ringRadius;

  return (
    <div className="relative flex flex-col items-center justify-center w-full max-w-[340px] sm:max-w-[390px] mx-auto select-none">
      {/* Subtle Aura Ring Behind Tree (clean SVG progress halo) */}
      <svg
        viewBox="0 0 280 260"
        className="w-full h-auto overflow-visible drop-shadow-sm"
        aria-label={`Focus tree progress ${Math.round(pct)} percent`}
      >
        <defs>
          <linearGradient id="potGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={theme.potRim} />
            <stop offset="100%" stopColor={theme.potFill} />
          </linearGradient>
        </defs>

        {/* Ground Shadow */}
        <ellipse cx="140" cy="246" rx="76" ry="8" fill={theme.potShadow} />

        {/* Subtle Progress Track Arc behind tree */}
        <circle
          cx="140"
          cy="118"
          r={ringRadius}
          fill="none"
          stroke={theme.isLightSurface ? 'rgba(24,24,27,0.06)' : 'rgba(255,255,255,0.07)'}
          strokeWidth="2.5"
          strokeDasharray="4 6"
        />
        <motion.circle
          cx="140"
          cy="118"
          r={ringRadius}
          fill="none"
          stroke={isUrgent ? '#EF4444' : theme.accent}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: circumference - (circumference * pct) / 100 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          transform="rotate(-90 140 118)"
          opacity={0.75}
        />

        {/* ── LIVING GROWING TREE ── */}
        <motion.g
          style={{ transformOrigin: '140px 170px' }}
          animate={{
            scale: treeScale,
            rotate: isActive ? [-1.1, 1.1, -1.1] : 0,
          }}
          transition={{
            scale: { duration: 0.6, ease: 'easeOut' },
            rotate: isActive ? { duration: 5.5, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.4 },
          }}
        >
          {/* Seed / Soil Mound */}
          <ellipse cx="140" cy="171" rx="34" ry="5" fill="#4A2F24" />

          {/* Main Trunk */}
          <path
            d="M140,170 C138,148 134,132 140,108 C144,94 139,80 140,68"
            fill="none"
            stroke="#7C4D34"
            strokeWidth="9.5"
            strokeLinecap="round"
          />

          {/* Side Branches */}
          <g style={{ transformOrigin: '140px 136px', transform: `scale(${branchSpread})` }}>
            <path
              d="M138,134 Q112,118 96,100"
              fill="none"
              stroke="#7C4D34"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M140,122 Q168,106 184,88"
              fill="none"
              stroke="#7C4D34"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M139,102 Q122,86 116,74"
              fill="none"
              stroke="#7C4D34"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>

          {/* Sprout Leaves (visible immediately 0-30% so pot never feels empty) */}
          <g>
            <path d="M140,162 Q128,150 120,156 Q128,166 140,162 Z" fill={theme.leafColors[1]} />
            <path d="M140,160 Q152,148 160,154 Q152,164 140,160 Z" fill={theme.leafColors[0]} />
          </g>

          {/* Left Canopy Cluster */}
          <g style={{ transformOrigin: '96px 98px', transform: `scale(${leftCanopyScale})` }}>
            <circle cx="94" cy="96" r="23" fill={theme.leafColors[0]} opacity="0.95" />
            <circle cx="79" cy="103" r="15" fill={theme.leafColors[1]} opacity="0.92" />
            <circle cx="104" cy="87" r="14" fill={theme.leafColors[2]} opacity="0.88" />
          </g>

          {/* Right Canopy Cluster */}
          <g style={{ transformOrigin: '184px 86px', transform: `scale(${rightCanopyScale})` }}>
            <circle cx="184" cy="86" r="24" fill={theme.leafColors[0]} opacity="0.95" />
            <circle cx="198" cy="95" r="15" fill={theme.leafColors[1]} opacity="0.92" />
            <circle cx="174" cy="76" r="14" fill={theme.leafColors[2]} opacity="0.88" />
          </g>

          {/* Crown Canopy Cluster */}
          <g style={{ transformOrigin: '140px 66px', transform: `scale(${topCanopyScale})` }}>
            <circle cx="140" cy="64" r="32" fill={theme.leafColors[0]} opacity="0.98" />
            <circle cx="118" cy="73" r="21" fill={theme.leafColors[1]} opacity="0.93" />
            <circle cx="162" cy="71" r="21" fill={theme.leafColors[1]} opacity="0.93" />
            <circle cx="140" cy="48" r="20" fill={theme.leafColors[2]} opacity="0.9" />
          </g>

          {/* Full-Bloom Blossoms / Fruits (75% -> 100%) */}
          <g opacity={blossomOpacity}>
            <circle cx="115" cy="62" r="4" fill={theme.blossomColor} />
            <circle cx="164" cy="58" r="4" fill={theme.blossomColor} />
            <circle cx="140" cy="40" r="4.5" fill={theme.blossomColor} />
            <circle cx="92" cy="89" r="3.6" fill={theme.blossomColor} />
            <circle cx="187" cy="79" r="3.8" fill={theme.blossomColor} />
            <circle cx="132" cy="72" r="3.5" fill={theme.blossomColor} />
            <circle cx="152" cy="78" r="3.2" fill={theme.blossomColor} />
          </g>
        </motion.g>

        {/* ── CERAMIC TIMER POT ── */}
        <g>
          {/* Soil interior */}
          <ellipse cx="140" cy="171" rx="68" ry="8" fill="#3B231A" />
          {/* Pot Body */}
          <path
            d="M70,170 L86,238 Q140,248 194,238 L210,170 Z"
            fill="url(#potGrad)"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1.5"
          />
          {/* Pot Rim */}
          <rect
            x="62"
            y="162"
            width="156"
            height="13"
            rx="6.5"
            fill={theme.potRim}
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.2"
          />
          {/* Progress Line Along Rim */}
          <rect
            x="68"
            y="167"
            width={Math.max(0, 144 * (pct / 100))}
            height="3"
            rx="1.5"
            fill={isUrgent ? '#EF4444' : theme.accent}
          />
        </g>
      </svg>

      {/* ── CRISP HTML TIMER OVERLAY INSIDE THE POT FACE ── */}
      <div
        className="absolute bottom-[7%] sm:bottom-[8%] left-1/2 -translate-x-1/2 flex flex-col items-center justify-center pointer-events-none"
        style={{ width: '58%' }}
      >
        <div
          className="flex items-baseline justify-center gap-0.5 sm:gap-1 font-extrabold timer-text leading-none tracking-tight"
          style={{
            color: isUrgent ? '#FCA5A5' : theme.timerColor,
            fontSize: 'clamp(1.35rem, 4.5vw, 1.95rem)',
          }}
        >
          <span>{h}</span>
          <span className="opacity-50 pb-0.5">:</span>
          <span>{m}</span>
          <span className="opacity-50 pb-0.5">:</span>
          <AnimatePresence mode="popLayout">
            <motion.span
              key={s}
              initial={{ y: -6, opacity: 0.4 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 6, opacity: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              style={{ color: isUrgent ? '#F87171' : theme.accent }}
            >
              {s}
            </motion.span>
          </AnimatePresence>
        </div>
        <span
          className="text-[10px] font-bold uppercase tracking-[0.2em] mt-1 opacity-75"
          style={{ color: theme.timerColor }}
        >
          {mode === 'break' ? 'Break' : mode === 'stopwatch' ? 'Flow' : getGrowthStage(pct)}
        </span>
      </div>
    </div>
  );
}
