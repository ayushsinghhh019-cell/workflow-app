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
  potBodyTop: string;
  potBodyBottom: string;
  potRim: string;
  potBezel: string;
  potShadow: string;
  timerColor: string;
  trunkColor: string;
  trunkHighlight: string;
  leafColors: [string, string, string];
  blossomColor: string;
  swatchColor: string;
  particleType: 'rain' | 'warm_motes' | 'fireflies' | 'daylight_motes';
  premium?: boolean;
}

export const ATMOSPHERES: Record<AtmosphereId, AtmosphereTheme> = {
  emerald: {
    id: 'emerald',
    label: 'Rain Emerald',
    scienceHint: 'Attention Restoration · Reduces visual fatigue & cortisol',
    bgGradient: 'linear-gradient(165deg, #061A16 0%, #0B2E26 55%, #103D32 100%)',
    isLightSurface: false,
    textPrimary: '#ECFDF5',
    textSecondary: 'rgba(209, 250, 229, 0.72)',
    cardBg: 'rgba(7, 28, 23, 0.65)',
    cardBorder: 'rgba(52, 211, 153, 0.20)',
    accent: '#34D399',
    potBodyTop: '#9A5135',
    potBodyBottom: '#6D341E',
    potRim: '#AE5F40',
    potBezel: 'rgba(14, 18, 17, 0.58)',
    potShadow: 'rgba(0, 0, 0, 0.42)',
    timerColor: '#FAF9F6',
    trunkColor: '#6E4531',
    trunkHighlight: '#8D5B42',
    leafColors: ['#059669', '#10B981', '#6EE7B7'],
    blossomColor: '#FDE68A',
    swatchColor: '#10B981',
    particleType: 'rain',
  },
  amber: {
    id: 'amber',
    label: 'Warm Lamp',
    scienceHint: 'Melatonin-Safe Warmth · Minimal late-night focus glow',
    bgGradient: 'linear-gradient(165deg, #13110F 0%, #1E1A15 55%, #29231B 100%)',
    isLightSurface: false,
    textPrimary: '#FAF5EE',
    textSecondary: 'rgba(237, 224, 204, 0.70)',
    cardBg: 'rgba(24, 21, 17, 0.72)',
    cardBorder: 'rgba(245, 158, 11, 0.22)',
    accent: '#F59E0B',
    potBodyTop: '#3C352C',
    potBodyBottom: '#25201A',
    potRim: '#4C4338',
    potBezel: 'rgba(15, 13, 10, 0.72)',
    potShadow: 'rgba(0, 0, 0, 0.48)',
    timerColor: '#FEF3C7',
    trunkColor: '#724934',
    trunkHighlight: '#966348',
    leafColors: ['#D97706', '#F59E0B', '#FCD34D'],
    blossomColor: '#FFFBEB',
    swatchColor: '#D97706',
    particleType: 'warm_motes',
  },
  cobalt: {
    id: 'cobalt',
    label: 'Midnight Cobalt',
    scienceHint: 'Analytical Flow · Boosts prefrontal alertness & clarity',
    bgGradient: 'linear-gradient(165deg, #070E1F 0%, #0E1D40 55%, #132856 100%)',
    isLightSurface: false,
    textPrimary: '#EFF6FF',
    textSecondary: 'rgba(191, 219, 254, 0.74)',
    cardBg: 'rgba(9, 18, 40, 0.66)',
    cardBorder: 'rgba(56, 189, 248, 0.22)',
    accent: '#38BDF8',
    potBodyTop: '#243C6E',
    potBodyBottom: '#16264A',
    potRim: '#2E4C8A',
    potBezel: 'rgba(8, 13, 28, 0.65)',
    potShadow: 'rgba(0, 0, 0, 0.48)',
    timerColor: '#F0F9FF',
    trunkColor: '#5B4036',
    trunkHighlight: '#7E5A4C',
    leafColors: ['#0284C7', '#38BDF8', '#7DD3FC'],
    blossomColor: '#E0F2FE',
    swatchColor: '#2563EB',
    particleType: 'fireflies',
  },
  daylight: {
    id: 'daylight',
    label: 'Daylight Paper',
    scienceHint: 'Warm Ivory Paper · Crisp reading with zero screen glare',
    bgGradient: 'linear-gradient(165deg, #FAF8F3 0%, #F3EFE5 55%, #EBE5D6 100%)',
    isLightSurface: true,
    textPrimary: '#161523',
    textSecondary: 'rgba(22, 21, 35, 0.64)',
    cardBg: 'rgba(255, 255, 255, 0.90)',
    cardBorder: 'rgba(28, 25, 23, 0.10)',
    accent: '#312E81',
    potBodyTop: '#2D2A5E',
    potBodyBottom: '#1C1A3D',
    potRim: '#3B3778',
    potBezel: 'rgba(18, 17, 41, 0.72)',
    potShadow: 'rgba(22, 21, 35, 0.14)',
    timerColor: '#FAF8F3',
    trunkColor: '#6D4430',
    trunkHighlight: '#8F5B42',
    leafColors: ['#047857', '#10B981', '#34D399'],
    blossomColor: '#F59E0B',
    swatchColor: '#FAF8F3',
    particleType: 'daylight_motes',
  },
  hearth: {
    id: 'hearth',
    label: 'Midnight Hearth',
    scienceHint: 'Plus · Warm fireplace amber eases late-night study strain',
    bgGradient: 'linear-gradient(165deg, #160B08 0%, #24120C 55%, #30170E 100%)',
    isLightSurface: false,
    textPrimary: '#FFF7ED',
    textSecondary: 'rgba(254, 215, 170, 0.74)',
    cardBg: 'rgba(28, 14, 9, 0.72)',
    cardBorder: 'rgba(251, 146, 60, 0.24)',
    accent: '#FB923C',
    potBodyTop: '#7C2D12',
    potBodyBottom: '#431407',
    potRim: '#9A3412',
    potBezel: 'rgba(20, 10, 6, 0.68)',
    potShadow: 'rgba(0, 0, 0, 0.48)',
    timerColor: '#FFEDD5',
    trunkColor: '#5C311E',
    trunkHighlight: '#7E452C',
    leafColors: ['#EA580C', '#F97316', '#FDBA74'],
    blossomColor: '#FEF08A',
    swatchColor: '#F97316',
    particleType: 'warm_motes',
    premium: true,
  },
  dawn: {
    id: 'dawn',
    label: '5 AM Dawn',
    scienceHint: 'Plus · Soft sunrise horizon stimulates early-morning recall',
    bgGradient: 'linear-gradient(165deg, #181B34 0%, #2B2542 52%, #4B2E3F 100%)',
    isLightSurface: false,
    textPrimary: '#FFF1F2',
    textSecondary: 'rgba(254, 205, 211, 0.74)',
    cardBg: 'rgba(24, 23, 44, 0.68)',
    cardBorder: 'rgba(253, 186, 116, 0.24)',
    accent: '#FDBA74',
    potBodyTop: '#4A3459',
    potBodyBottom: '#2B1D36',
    potRim: '#5E4270',
    potBezel: 'rgba(18, 15, 30, 0.65)',
    potShadow: 'rgba(0, 0, 0, 0.42)',
    timerColor: '#FFF5EB',
    trunkColor: '#5D3C45',
    trunkHighlight: '#7C525D',
    leafColors: ['#E11D48', '#FB7185', '#FDA4AF'],
    blossomColor: '#FDE68A',
    swatchColor: '#FB923C',
    particleType: 'warm_motes',
    premium: true,
  },
  monsoon: {
    id: 'monsoon',
    label: 'Monsoon Mist',
    scienceHint: 'Plus · Deep slate storm acoustics sharpen unbroken flow',
    bgGradient: 'linear-gradient(165deg, #09131D 0%, #112233 55%, #172E44 100%)',
    isLightSurface: false,
    textPrimary: '#F0F9FF',
    textSecondary: 'rgba(186, 230, 253, 0.72)',
    cardBg: 'rgba(10, 21, 33, 0.70)',
    cardBorder: 'rgba(125, 211, 252, 0.22)',
    accent: '#7DD3FC',
    potBodyTop: '#1E3A5F',
    potBodyBottom: '#102238',
    potRim: '#284C7A',
    potBezel: 'rgba(8, 16, 26, 0.68)',
    potShadow: 'rgba(0, 0, 0, 0.48)',
    timerColor: '#E0F2FE',
    trunkColor: '#4A433E',
    trunkHighlight: '#6B6059',
    leafColors: ['#0369A1', '#0284C7', '#38BDF8'],
    blossomColor: '#BAE6FD',
    swatchColor: '#38BDF8',
    particleType: 'rain',
    premium: true,
  },
};

// ── Multi-Depth Ambient Canvas (Rain + Floor Ripples / Radial Bokeh / Contours) ─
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
    const drops = Array.from({ length: mode === 'rain' ? 64 : 30 }, () => ({
      x: Math.random(),
      y: Math.random(),
      depth: 0.45 + Math.random() * 0.75, // parallax depth
      alpha: 0.12 + Math.random() * 0.34,
      phase: Math.random() * Math.PI * 2,
    }));

    const ripples: { x: number; y: number; r: number; alpha: number }[] = [];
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

      // Subtle minimal horizon wave lines at bottom
      ctx.save();
      ctx.lineWidth = 1;
      for (let line = 0; line < 2; line++) {
        ctx.strokeStyle =
          mode === 'rain'
            ? `rgba(52, 211, 153, ${0.08 - line * 0.03})`
            : mode === 'warm_motes'
            ? `rgba(245, 158, 11, ${0.08 - line * 0.03})`
            : mode === 'fireflies'
            ? `rgba(56, 189, 248, ${0.09 - line * 0.03})`
            : `rgba(79, 70, 229, ${0.06 - line * 0.02})`;

        ctx.beginPath();
        const baseY = h * (0.86 + line * 0.04);
        for (let x = 0; x <= w; x += 24) {
          const y =
            baseY +
            Math.sin(x * 0.005 + time * 0.0005 * (line + 1)) * 12 +
            Math.cos(x * 0.003 - time * 0.0003) * 6;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();

      for (const p of drops) {
        if (mode === 'rain') {
          p.y += 0.011 * p.depth * speedMul;
          p.x -= 0.0014 * p.depth * speedMul;
          if (p.y > 0.96) {
            if (Math.random() < 0.35 && ripples.length < 18) {
              ripples.push({ x: p.x * w, y: h * (0.88 + Math.random() * 0.08), r: 1, alpha: 0.25 });
            }
            p.y = -0.05;
            p.x = Math.random() * 1.1;
          }
          ctx.strokeStyle = `rgba(167, 243, 208, ${p.alpha * p.depth})`;
          ctx.lineWidth = 0.8 + p.depth * 0.55;
          ctx.beginPath();
          ctx.moveTo(p.x * w, p.y * h);
          ctx.lineTo(p.x * w - 2.5 * p.depth, p.y * h + 16 * p.depth);
          ctx.stroke();
        } else if (mode === 'warm_motes') {
          p.y -= 0.0014 * p.depth * speedMul;
          p.x += Math.sin(time * 0.0006 + p.phase) * 0.0003;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          const px = ((p.x % 1) + 1) % 1 * w;
          const py = p.y * h;
          const rad = (5 + p.depth * 7);
          const grad = ctx.createRadialGradient(px, py, 0, px, py, rad);
          grad.addColorStop(0, `rgba(253, 224, 71, ${p.alpha * 0.95})`);
          grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        } else if (mode === 'fireflies') {
          p.y += Math.sin(time * 0.0007 + p.phase) * 0.00035 * speedMul;
          p.x += Math.cos(time * 0.0006 + p.phase) * 0.00035 * speedMul;
          const px = ((p.x % 1) + 1) % 1 * w;
          const py = ((p.y % 1) + 1) % 1 * h;
          const glow = 0.5 + 0.5 * Math.sin(time * 0.002 + p.phase);
          const rad = 6 + p.depth * 8;
          const grad = ctx.createRadialGradient(px, py, 0, px, py, rad);
          grad.addColorStop(0, `rgba(125, 211, 252, ${(p.alpha + 0.1) * glow})`);
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Daylight sunlit motes
          p.y -= 0.0006 * p.depth * speedMul;
          p.x += Math.sin(time * 0.0005 + p.phase) * 0.0002;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          const px = ((p.x % 1) + 1) % 1 * w;
          const py = p.y * h;
          ctx.fillStyle = `rgba(79, 70, 229, ${p.alpha * 0.25})`;
          ctx.beginPath();
          ctx.arc(px, py, 1.5 * p.depth, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw expanding subtle rain floor ripples
      if (mode === 'rain') {
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += 0.45;
          rp.alpha -= 0.009;
          if (rp.alpha <= 0) {
            ripples.splice(i, 1);
            continue;
          }
          ctx.strokeStyle = `rgba(110, 231, 183, ${rp.alpha})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rp.r * 1.8, rp.r * 0.45, 0, 0, Math.PI * 2);
          ctx.stroke();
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

export function getSanctuaryMaturity(totalSessions: number): {
  tier: number;
  label: string;
  subtitle: string;
} {
  if (totalSessions >= 20) {
    return { tier: 3, label: 'Flourishing Grove', subtitle: `${totalSessions} sessions nurtured` };
  }
  if (totalSessions >= 8) {
    return { tier: 2, label: 'Seasoned Bonsai', subtitle: `${totalSessions} of 20 sessions to full bloom` };
  }
  if (totalSessions >= 3) {
    return { tier: 1, label: 'Mossy Sapling', subtitle: `${totalSessions} of 8 sessions to next stage` };
  }
  return { tier: 0, label: 'Young Seed', subtitle: `${totalSessions} of 3 sessions to Mossy Sapling` };
}

// ── Organic Botanical Foliage Pad SVG Path ───────────────────────────────────
function LeafCloud({
  cx,
  cy,
  scale = 1,
  colors,
}: {
  cx: number;
  cy: number;
  scale?: number;
  colors: [string, string, string];
}) {
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      {/* Base shadow foliage silhouette */}
      <path
        d="M-34,6 C-38,-8 -24,-20 -10,-16 C-2,-28 18,-26 24,-12 C38,-10 40,8 26,14 C14,19 -20,18 -34,6 Z"
        fill={colors[0]}
      />
      {/* Mid highlight canopy */}
      <path
        d="M-24,2 C-26,-8 -14,-16 -4,-13 C3,-21 17,-18 20,-8 C28,-6 29,6 18,10 C8,13 -15,12 -24,2 Z"
        fill={colors[1]}
        opacity="0.92"
      />
      {/* Upper sunlit crest */}
      <path
        d="M-12,-4 C-12,-11 -2,-15 6,-11 C13,-14 20,-7 16,0 C9,4 -6,4 -12,-4 Z"
        fill={colors[2]}
        opacity="0.72"
      />
    </g>
  );
}

// ── Refined Living Tree Inside Ceramic Stoneware Timer Pot ───────────────────
export function GrowingTreePot({
  progress,
  h,
  m,
  s,
  atmosphere,
  isActive,
  isUrgent,
  mode,
  totalSessions = 0,
}: {
  progress: number;
  h: string;
  m: string;
  s: string;
  atmosphere: AtmosphereId;
  isActive: boolean;
  isUrgent: boolean;
  mode: 'focus' | 'break' | 'stopwatch';
  totalSessions?: number;
}) {
  const theme = ATMOSPHERES[atmosphere];
  const pct = Math.max(0, Math.min(100, progress));
  const { tier: maturityTier } = getSanctuaryMaturity(totalSessions);

  // Subtle multi-session progression raises resting botanical lushness smoothly
  const baseScale = 0.28 + Math.min(0.14, maturityTier * 0.045);
  const treeScale = baseScale + (pct / 100) * (1 - baseScale);
  const branchSpread = Math.max(0.22 + maturityTier * 0.08, Math.min(1, pct / 42));
  const leftScale = Math.max(maturityTier >= 2 ? 0.22 : 0, Math.min(1, (pct - 12) / 34));
  const rightScale = Math.max(maturityTier >= 2 ? 0.22 : 0, Math.min(1, (pct - 22) / 34));
  const topScale = Math.max(maturityTier >= 1 ? 0.16 : 0, Math.min(1, (pct - 34) / 40));
  const blossomOpacity = Math.max(maturityTier >= 3 ? 0.45 : 0, Math.min(1, (pct - 72) / 22));

  const ringRadius = 114;
  const circumference = 2 * Math.PI * ringRadius;
  const organicSpring = { type: 'spring' as const, stiffness: 42, damping: 16, mass: 0.9 };

  return (
    <div className="relative flex flex-col items-center justify-center w-full max-w-[340px] sm:max-w-[390px] mx-auto select-none">
      <svg
        viewBox="0 0 280 264"
        className="w-full h-auto overflow-visible"
        aria-label={`Focus tree progress ${Math.round(pct)} percent`}
      >
        <defs>
          <linearGradient id="potStoneGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.potRim} />
            <stop offset="55%" stopColor={theme.potBodyTop} />
            <stop offset="100%" stopColor={theme.potBodyBottom} />
          </linearGradient>
          <radialGradient id="canopyGlow" cx="50%" cy="45%" r="50%">
            <stop offset="0%" stopColor={theme.accent} stopOpacity="0.14" />
            <stop offset="100%" stopColor={theme.accent} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle ambient canopy halo */}
        <circle cx="140" cy="96" r="102" fill="url(#canopyGlow)" />

        {/* Ground Shadow */}
        <ellipse cx="140" cy="249" rx="74" ry="7.5" fill={theme.potShadow} />

        {/* Minimal Hairline Chronometer Track + Progress Arc (calm, zero dot noise) */}
        <circle
          cx="140"
          cy="118"
          r={ringRadius}
          fill="none"
          stroke={theme.isLightSurface ? 'rgba(22,21,35,0.08)' : 'rgba(255,255,255,0.07)'}
          strokeWidth="1.25"
        />
        <motion.circle
          cx="140"
          cy="118"
          r={ringRadius}
          fill="none"
          stroke={isUrgent ? '#EF4444' : theme.accent}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: circumference - (circumference * pct) / 100 }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          transform="rotate(-90 140 118)"
          opacity={0.82}
        />

        {/* ── BOTANICAL BONSAI TREE ── */}
        <motion.g
          style={{ transformOrigin: '140px 172px' }}
          animate={{
            scale: treeScale,
            rotate: isActive ? [-0.7, 0.7, -0.7] : 0,
          }}
          transition={{
            scale: organicSpring,
            rotate: isActive
              ? { duration: 7.5, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.6, ease: 'easeOut' },
          }}
        >
          {/* Mossy Soil Mound (expands calmly at Sapling+ stage) */}
          <ellipse cx="140" cy="172" rx="36" ry="5.5" fill="#3B241A" />
          <ellipse
            cx="140"
            cy="171"
            rx={maturityTier >= 1 ? 30 : 24}
            ry={maturityTier >= 1 ? 3.8 : 3}
            fill={theme.leafColors[0]}
            opacity={maturityTier >= 1 ? 0.62 : 0.45}
          />
          {maturityTier >= 1 && (
            <g opacity="0.82">
              <path d="M112,171 Q106,162 115,165 Q116,170 112,171 Z" fill={theme.leafColors[1]} />
              <path d="M168,171 Q174,162 165,165 Q164,170 168,171 Z" fill={theme.leafColors[1]} />
            </g>
          )}

          {/* Tapered Bonsai Trunk with Root Flare */}
          <path
            d="M132,172 C134,158 134,144 131,130 C128,116 138,104 140,92 C142,80 137,70 140,60 C143,72 146,84 145,98 C144,112 138,124 142,138 C145,152 146,162 149,172 Z"
            fill={theme.trunkColor}
          />
          <path
            d="M135,168 C136,152 135,138 133,126 C132,114 140,104 141,92"
            fill="none"
            stroke={theme.trunkHighlight}
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Smooth Spring Secondary Branches */}
          <motion.g
            style={{ transformOrigin: '138px 134px' }}
            animate={{ scale: branchSpread }}
            transition={organicSpring}
          >
            <path d="M136,132 Q112,118 92,102" fill="none" stroke={theme.trunkColor} strokeWidth="5.5" strokeLinecap="round" />
            <path d="M112,117 Q106,105 99,98" fill="none" stroke={theme.trunkColor} strokeWidth="2.8" strokeLinecap="round" />
            <path d="M141,118 Q166,104 186,88" fill="none" stroke={theme.trunkColor} strokeWidth="5.2" strokeLinecap="round" />
            <path d="M164,104 Q172,94 176,84" fill="none" stroke={theme.trunkColor} strokeWidth="2.6" strokeLinecap="round" />
            <path d="M139,96 Q124,80 116,70" fill="none" stroke={theme.trunkColor} strokeWidth="3.5" strokeLinecap="round" />
          </motion.g>

          {/* Tender Sprout Pair */}
          <g>
            <path d="M139,162 Q125,149 118,155 Q126,166 139,162 Z" fill={theme.leafColors[1]} />
            <path d="M141,160 Q154,147 161,153 Q153,164 141,160 Z" fill={theme.leafColors[0]} />
          </g>

          {/* Left Botanical Foliage Cloud */}
          <motion.g
            style={{ transformOrigin: '92px 98px' }}
            animate={{
              scale: leftScale,
              rotate: isActive ? [-1.1, 1.1, -1.1] : 0,
            }}
            transition={{
              scale: organicSpring,
              rotate: isActive ? { duration: 5.5, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.5 },
            }}
          >
            <LeafCloud cx={90} cy={98} scale={0.92} colors={theme.leafColors} />
          </motion.g>

          {/* Right Botanical Foliage Cloud */}
          <motion.g
            style={{ transformOrigin: '186px 86px' }}
            animate={{
              scale: rightScale,
              rotate: isActive ? [1.1, -1.1, 1.1] : 0,
            }}
            transition={{
              scale: organicSpring,
              rotate: isActive ? { duration: 6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.5 },
            }}
          >
            <LeafCloud cx={186} cy={86} scale={0.96} colors={theme.leafColors} />
          </motion.g>

          {/* Smooth Spring Crown Botanical Foliage Cloud */}
          <motion.g
            style={{ transformOrigin: '140px 60px' }}
            animate={{ scale: topScale }}
            transition={organicSpring}
          >
            <LeafCloud cx={140} cy={58} scale={1.18} colors={theme.leafColors} />
          </motion.g>

          {/* Subtle Blossoms (unlocked by full bloom or 20+ sessions) */}
          <motion.g animate={{ opacity: blossomOpacity }} transition={{ duration: 0.8, ease: 'easeOut' }}>
            <circle cx="116" cy="54" r="3.2" fill={theme.blossomColor} />
            <circle cx="164" cy="52" r="3.4" fill={theme.blossomColor} />
            <circle cx="140" cy="36" r="3.8" fill={theme.blossomColor} />
            <circle cx="88" cy="91" r="3.0" fill={theme.blossomColor} />
            <circle cx="188" cy="79" r="3.2" fill={theme.blossomColor} />
            <circle cx="132" cy="68" r="2.8" fill={theme.blossomColor} />
          </motion.g>
        </motion.g>

        {/* ── SCULPTED MATTE CERAMIC POT WITH RECESSED BEZEL ── */}
        <g>
          {/* Interior Soil Shadow */}
          <ellipse cx="140" cy="172" rx="70" ry="8" fill="#2A1812" />
          {/* Pot Silhouette (smooth rounded stoneware curve) */}
          <path
            d="M66,171 C68,205 78,236 92,243 C112,249 168,249 188,243 C202,236 212,205 214,171 Z"
            fill="url(#potStoneGrad)"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.2"
          />
          {/* Pot Rim Lip */}
          <rect
            x="60"
            y="163"
            width="160"
            height="13"
            rx="6.5"
            fill={theme.potRim}
            stroke="rgba(255,255,255,0.20)"
            strokeWidth="1"
          />
          {/* Recessed Glass Digital Timer Bezel on Pot */}
          <rect
            x="80"
            y="186"
            width="120"
            height="42"
            rx="13"
            fill={theme.potBezel}
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1"
          />
          {/* Rim Hairline Progress Indicator */}
          <rect
            x="68"
            y="168"
            width={Math.max(0, 144 * (pct / 100))}
            height="2.5"
            rx="1.25"
            fill={isUrgent ? '#EF4444' : theme.accent}
          />
        </g>
      </svg>

      {/* ── CRISP DIGITAL TIMER INSIDE RECESSED POT BEZEL ── */}
      <div
        className="absolute bottom-[10.5%] sm:bottom-[11%] left-1/2 -translate-x-1/2 flex flex-col items-center justify-center pointer-events-none"
        style={{ width: '44%' }}
      >
        <div
          className="flex items-baseline justify-center gap-0.5 font-extrabold timer-text leading-none tracking-tight"
          style={{
            color: isUrgent ? '#FCA5A5' : theme.timerColor,
            fontSize: 'clamp(1.1rem, 3.6vw, 1.48rem)',
          }}
        >
          <span>{h}</span>
          <span className="opacity-45 pb-0.5">:</span>
          <span>{m}</span>
          <span className="opacity-45 pb-0.5">:</span>
          <AnimatePresence mode="popLayout">
            <motion.span
              key={s}
              initial={{ y: -5, opacity: 0.45 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 5, opacity: 0 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              style={{ color: isUrgent ? '#F87171' : theme.accent }}
            >
              {s}
            </motion.span>
          </AnimatePresence>
        </div>
        <span
          className="text-[9px] font-bold uppercase tracking-[0.22em] mt-1 opacity-75"
          style={{ color: theme.timerColor }}
        >
          {mode === 'break' ? 'Break' : mode === 'stopwatch' ? 'Flow' : getGrowthStage(pct)}
        </span>
      </div>
    </div>
  );
}
