'use client';

import { useEffect, useRef } from 'react';
import type { AtmosphereId } from '@/store/useTimerStore';

interface ScenePalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  bokehPrimary: string;
  bokehSecondary: string;
  rainColor: string;
  glassDropColor: string;
  woodTop: string;
  woodMid: string;
  woodBottom: string;
  lampConeInner: string;
  lampConeMid: string;
  frameColor: string;
  isLightBase: boolean;
}

const WINDOW_MOODS: Record<AtmosphereId, ScenePalette> = {
  emerald: {
    skyTop: '#081816',
    skyMid: '#0F2925',
    skyBottom: '#163732',
    bokehPrimary: 'rgba(110, 231, 183, 0.14)',
    bokehSecondary: 'rgba(251, 191, 36, 0.14)',
    rainColor: 'rgba(186, 230, 215, 0.20)',
    glassDropColor: 'rgba(220, 248, 240, 0.36)',
    woodTop: '#362419',
    woodMid: '#241710',
    woodBottom: '#120B08',
    lampConeInner: 'rgba(253, 230, 138, 0.42)',
    lampConeMid: 'rgba(245, 158, 11, 0.13)',
    frameColor: '#19130F',
    isLightBase: false,
  },
  amber: {
    skyTop: '#0E0D12',
    skyMid: '#18151C',
    skyBottom: '#241E22',
    bokehPrimary: 'rgba(251, 191, 36, 0.18)',
    bokehSecondary: 'rgba(245, 158, 11, 0.14)',
    rainColor: 'rgba(226, 216, 200, 0.16)',
    glassDropColor: 'rgba(254, 243, 199, 0.34)',
    woodTop: '#3D271A',
    woodMid: '#281911',
    woodBottom: '#140C08',
    lampConeInner: 'rgba(254, 215, 120, 0.48)',
    lampConeMid: 'rgba(245, 158, 11, 0.16)',
    frameColor: '#1C140F',
    isLightBase: false,
  },
  cobalt: {
    skyTop: '#070E1F',
    skyMid: '#0F1E3B',
    skyBottom: '#182C50',
    bokehPrimary: 'rgba(125, 211, 252, 0.16)',
    bokehSecondary: 'rgba(251, 191, 36, 0.12)',
    rainColor: 'rgba(191, 219, 254, 0.22)',
    glassDropColor: 'rgba(224, 242, 254, 0.38)',
    woodTop: '#2E221D',
    woodMid: '#1E1612',
    woodBottom: '#100B09',
    lampConeInner: 'rgba(253, 224, 130, 0.38)',
    lampConeMid: 'rgba(217, 119, 6, 0.12)',
    frameColor: '#141521',
    isLightBase: false,
  },
  daylight: {
    skyTop: '#2D3A47',
    skyMid: '#435364',
    skyBottom: '#5A6A7A',
    bokehPrimary: 'rgba(254, 249, 195, 0.18)',
    bokehSecondary: 'rgba(199, 210, 254, 0.15)',
    rainColor: 'rgba(226, 232, 240, 0.24)',
    glassDropColor: 'rgba(248, 250, 252, 0.42)',
    woodTop: '#593E2B',
    woodMid: '#3D2A1C',
    woodBottom: '#22170F',
    lampConeInner: 'rgba(254, 240, 175, 0.32)',
    lampConeMid: 'rgba(245, 158, 11, 0.10)',
    frameColor: '#2B1E16',
    isLightBase: false,
  },
  hearth: {
    skyTop: '#110908',
    skyMid: '#1F110D',
    skyBottom: '#2E1810',
    bokehPrimary: 'rgba(251, 146, 60, 0.22)',
    bokehSecondary: 'rgba(253, 224, 71, 0.14)',
    rainColor: 'rgba(254, 215, 170, 0.14)',
    glassDropColor: 'rgba(255, 237, 213, 0.34)',
    woodTop: '#4A2B18',
    woodMid: '#2E190E',
    woodBottom: '#160B06',
    lampConeInner: 'rgba(251, 146, 60, 0.48)',
    lampConeMid: 'rgba(234, 88, 12, 0.18)',
    frameColor: '#21120B',
    isLightBase: false,
  },
  dawn: {
    skyTop: '#161A34',
    skyMid: '#302749',
    skyBottom: '#6D4250',
    bokehPrimary: 'rgba(253, 186, 116, 0.22)',
    bokehSecondary: 'rgba(251, 113, 133, 0.14)',
    rainColor: 'rgba(254, 226, 226, 0.18)',
    glassDropColor: 'rgba(255, 241, 242, 0.38)',
    woodTop: '#4E3629',
    woodMid: '#33221A',
    woodBottom: '#19100C',
    lampConeInner: 'rgba(253, 186, 116, 0.36)',
    lampConeMid: 'rgba(244, 114, 182, 0.10)',
    frameColor: '#241B24',
    isLightBase: false,
  },
  monsoon: {
    skyTop: '#060F19',
    skyMid: '#0E1F30',
    skyBottom: '#183148',
    bokehPrimary: 'rgba(125, 211, 252, 0.18)',
    bokehSecondary: 'rgba(226, 232, 240, 0.12)',
    rainColor: 'rgba(186, 230, 253, 0.28)',
    glassDropColor: 'rgba(224, 242, 254, 0.44)',
    woodTop: '#2D2421',
    woodMid: '#1C1614',
    woodBottom: '#0E0B0A',
    lampConeInner: 'rgba(253, 230, 138, 0.38)',
    lampConeMid: 'rgba(56, 189, 248, 0.10)',
    frameColor: '#121822',
    isLightBase: false,
  },
};

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Cozy Rainy Study Window (7-Day Trial / Flow Plus & Pro):
 * 60fps HTML5 canvas scene with twilight drizzle, glass water beads & trails,
 * walnut window sill, warm volumetric brass study lamp, steaming ceramic mug,
 * and swaying potted desk fern. Automatically throttles when tab is hidden.
 */
export function CozyWindowCanvas({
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

    const palette = WINDOW_MOODS[atmosphere] || WINDOW_MOODS.amber;

    const farRain = Array.from({ length: atmosphere === 'monsoon' ? 120 : 82 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: atmosphere === 'monsoon' ? 14 + Math.random() * 22 : 10 + Math.random() * 18,
      speed: (atmosphere === 'monsoon' ? 0.0095 : 0.0065) + Math.random() * 0.007,
      alpha: 0.35 + Math.random() * 0.65,
    }));

    const embers = Array.from({ length: 28 }, () => ({
      x: 0.12 + Math.random() * 0.76,
      y: 0.2 + Math.random() * 0.6,
      r: 1.0 + Math.random() * 1.9,
      vy: 0.0005 + Math.random() * 0.0008,
      phase: Math.random() * Math.PI * 2,
    }));

    const glassDrops = Array.from({ length: 26 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.6 + Math.random() * 2.4,
      speed: 0.00045 + Math.random() * 0.0012,
      wobble: Math.random() * 12,
      trail: 18 + Math.random() * 34,
    }));

    const steamWisps = Array.from({ length: 16 }, (_, i) => ({
      offset: i * 0.37,
      xDrift: (Math.random() - 0.5) * 9,
      alpha: 0.10 + Math.random() * 0.14,
    }));

    const motes = Array.from({ length: 18 }, () => ({
      x: 0.06 + Math.random() * 0.34,
      y: 0.50 + Math.random() * 0.36,
      r: 1.1 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
    }));

    const bokehLights = [
      { x: 0.18, y: 0.40, r: 44, primary: true },
      { x: 0.74, y: 0.35, r: 58, primary: false },
      { x: 0.64, y: 0.52, r: 30, primary: true },
      { x: 0.30, y: 0.57, r: 36, primary: false },
    ];

    let rafId = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return { w: 1200, h: 800 };
      const rect = parent.getBoundingClientRect();
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(460, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };

    const observer =
      typeof ResizeObserver !== 'undefined' && canvas.parentElement
        ? new ResizeObserver(() => resize())
        : null;
    if (observer && canvas.parentElement) observer.observe(canvas.parentElement);
    window.addEventListener('resize', resize);
    resize();

    const draw = (t: number) => {
      if (typeof document !== 'undefined' && document.hidden) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const { w, h } = resize();
      const sillY = Math.round(h * 0.80);
      const winPadX = Math.max(12, Math.round(w * 0.045));
      const winTop = 14;

      // 1. Exterior sky
      const sky = ctx.createLinearGradient(0, 0, 0, sillY);
      sky.addColorStop(0, palette.skyTop);
      sky.addColorStop(0.55, palette.skyMid);
      sky.addColorStop(1, palette.skyBottom);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      if (atmosphere === 'dawn') {
        // Warm sunrise horizon shimmer peeking across lower window glass
        const horizon = ctx.createRadialGradient(w * 0.54, sillY * 0.92, 10, w * 0.54, sillY * 0.92, w * 0.55);
        horizon.addColorStop(0, 'rgba(253, 186, 116, 0.26)');
        horizon.addColorStop(0.5, 'rgba(251, 113, 133, 0.10)');
        horizon.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = horizon;
        ctx.fillRect(0, 0, w, sillY);
      } else if (atmosphere === 'hearth') {
        // Cozy fireplace ember reflection cast across lower exterior & desk glass
        const hearthGlow = ctx.createRadialGradient(w * 0.5, sillY, 12, w * 0.5, sillY, w * 0.48);
        hearthGlow.addColorStop(0, 'rgba(249, 115, 22, 0.24)');
        hearthGlow.addColorStop(0.55, 'rgba(234, 88, 12, 0.08)');
        hearthGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = hearthGlow;
        ctx.fillRect(0, 0, w, sillY);
      }

      // 2. Soft distant city / foliage bokeh
      for (const b of bokehLights) {
        const bx = b.x * w + Math.sin(t * 0.00035 + b.x * 5) * 6;
        const by = b.y * h;
        const grad = ctx.createRadialGradient(bx, by, 2, bx, by, b.r);
        grad.addColorStop(0, b.primary ? palette.bokehPrimary : palette.bokehSecondary);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(bx, by, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft distant dark garden canopy silhouettes
      ctx.fillStyle = 'rgba(7, 14, 20, 0.45)';
      ctx.beginPath();
      ctx.ellipse(w * 0.13, sillY * 0.68, w * 0.18, sillY * 0.52, 0, 0, Math.PI * 2);
      ctx.ellipse(w * 0.87, sillY * 0.60, w * 0.21, sillY * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3. Diagonal rain drizzle outside
      const speedMul = isActive ? 1.0 : 0.48;
      ctx.lineCap = 'round';
      ctx.lineWidth = 1;
      for (const r of farRain) {
        r.y += r.speed * speedMul;
        r.x -= r.speed * 0.16 * speedMul;
        if (r.y > 0.83) {
          r.y = -0.04;
          r.x = Math.random() * 1.15;
        }
        ctx.strokeStyle = palette.rainColor;
        ctx.globalAlpha = r.alpha;
        ctx.beginPath();
        ctx.moveTo(r.x * w, r.y * sillY);
        ctx.lineTo(r.x * w - 3.5, r.y * sillY + r.len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      if (atmosphere === 'hearth') {
        for (const em of embers) {
          em.y -= em.vy * speedMul;
          if (em.y < 0.05) {
            em.y = 0.80;
            em.x = 0.12 + Math.random() * 0.76;
          }
          const ex = em.x * w + Math.sin(t * 0.002 + em.phase) * 10;
          const ey = em.y * sillY;
          const flicker = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.005 + em.phase));
          ctx.fillStyle = `rgba(251, 146, 60, ${flicker * 0.72})`;
          ctx.beginPath();
          ctx.arc(ex, ey, em.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Water droplets clinging & trailing down window glass
      for (const d of glassDrops) {
        d.y += d.speed * speedMul;
        if (d.y > 0.80) {
          d.y = 0.02;
          d.x = Math.random();
        }
        const gx = d.x * w + Math.sin(t * 0.0018 + d.wobble) * 1.6;
        const gy = d.y * sillY;

        const trGrad = ctx.createLinearGradient(gx, gy - d.trail, gx, gy);
        trGrad.addColorStop(0, 'rgba(220, 238, 255, 0)');
        trGrad.addColorStop(1, 'rgba(220, 238, 255, 0.19)');
        ctx.strokeStyle = trGrad;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gx, gy - d.trail);
        ctx.lineTo(gx, gy);
        ctx.stroke();

        ctx.fillStyle = palette.glassDropColor;
        ctx.beginPath();
        ctx.arc(gx, gy, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Minimal Walnut Window Frame
      ctx.strokeStyle = palette.frameColor;
      ctx.lineWidth = 12;
      ctx.strokeRect(winPadX - 4, winTop - 4, w - (winPadX - 4) * 2, sillY - winTop + 8);

      // 6. Warm Wooden Windowsill Desk
      const wood = ctx.createLinearGradient(0, sillY, 0, h);
      wood.addColorStop(0, palette.woodTop);
      wood.addColorStop(0.28, palette.woodMid);
      wood.addColorStop(1, palette.woodBottom);
      ctx.fillStyle = wood;
      ctx.fillRect(0, sillY, w, h - sillY);

      ctx.fillStyle = 'rgba(255, 224, 178, 0.10)';
      ctx.fillRect(0, sillY, w, 1.5);

      const isCompact = w < 640;
      const scaleProp = isCompact ? 0.8 : 1;

      // 7. Warm Brass Desk Lamp (Left)
      const lampX = Math.max(54, Math.round(w * (isCompact ? 0.13 : 0.14)));
      const lampBaseY = sillY + 10;
      const bulbX = lampX + Math.round(24 * scaleProp);
      const bulbY = sillY - Math.round(72 * scaleProp);

      const glowRadius = Math.max(150, w * 0.30);
      const cone = ctx.createRadialGradient(bulbX, bulbY + 14, 6, bulbX + 12, sillY - 12, glowRadius);
      cone.addColorStop(0, palette.lampConeInner);
      cone.addColorStop(0.45, palette.lampConeMid);
      cone.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.arc(bulbX + 10, sillY - 12, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Warm motes dancing gently in lamp beam
      for (const m of motes) {
        const mx = m.x * w + Math.sin(t * 0.0005 + m.phase) * 8;
        const my = m.y * h + Math.cos(t * 0.0006 + m.phase) * 6;
        const pulse = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.0018 + m.phase));
        ctx.fillStyle = `rgba(254, 240, 175, ${pulse * 0.55})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Brass Lamp Hardware
      ctx.fillStyle = '#9C7A3C';
      ctx.beginPath();
      ctx.ellipse(lampX, lampBaseY, 24 * scaleProp, 5.5 * scaleProp, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#B8934A';
      ctx.lineWidth = 3.5 * scaleProp;
      ctx.beginPath();
      ctx.moveTo(lampX, lampBaseY - 2);
      ctx.lineTo(lampX - 9 * scaleProp, sillY - 52 * scaleProp);
      ctx.lineTo(bulbX - 6 * scaleProp, bulbY - 12 * scaleProp);
      ctx.stroke();

      ctx.fillStyle = '#C9A255';
      ctx.beginPath();
      ctx.moveTo(bulbX - 16 * scaleProp, bulbY - 16 * scaleProp);
      ctx.lineTo(bulbX + 12 * scaleProp, bulbY - 5 * scaleProp);
      ctx.lineTo(bulbX + 21 * scaleProp, bulbY + 11 * scaleProp);
      ctx.lineTo(bulbX - 9 * scaleProp, bulbY + 11 * scaleProp);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(bulbX + 3 * scaleProp, bulbY + 10 * scaleProp, 4.8 * scaleProp, 0, Math.PI * 2);
      ctx.fill();

      // 8. Matte Ceramic Study Mug + Soft Steam (Right)
      const mugX = Math.min(w - (isCompact ? 76 : 132), Math.round(w * (isCompact ? 0.75 : 0.79)));
      const mugY = sillY + 8;
      ctx.fillStyle = '#E6DFD3';
      drawRoundedRectPath(ctx, mugX - 13 * scaleProp, mugY - 22 * scaleProp, 26 * scaleProp, 24 * scaleProp, 5);
      ctx.fill();

      ctx.strokeStyle = '#D2C8B8';
      ctx.lineWidth = 2.5 * scaleProp;
      ctx.beginPath();
      ctx.arc(mugX + 13 * scaleProp, mugY - 10 * scaleProp, 6.2 * scaleProp, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();

      for (const sw of steamWisps) {
        const cycle = ((t * 0.0005) + sw.offset) % 1;
        const sx = mugX + Math.sin(cycle * 6 + sw.offset) * 6 + sw.xDrift * cycle;
        const sy = mugY - 25 * scaleProp - cycle * 44;
        const alpha = Math.sin(cycle * Math.PI) * sw.alpha;
        ctx.fillStyle = `rgba(255, 252, 245, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, (3 + cycle * 5.2) * scaleProp, 0, Math.PI * 2);
        ctx.fill();
      }

      // 9. Swaying Potted Desk Fern (Far Right)
      const fernX = Math.min(w - (isCompact ? 34 : 62), Math.round(w * (isCompact ? 0.89 : 0.89)));
      const fernY = sillY + 9;
      ctx.fillStyle = '#7C4B32';
      ctx.beginPath();
      ctx.moveTo(fernX - 16 * scaleProp, fernY - 24 * scaleProp);
      ctx.lineTo(fernX + 16 * scaleProp, fernY - 24 * scaleProp);
      ctx.lineTo(fernX + 11 * scaleProp, fernY + 2);
      ctx.lineTo(fernX - 11 * scaleProp, fernY + 2);
      ctx.closePath();
      ctx.fill();

      const sway = Math.sin(t * 0.0013) * (isActive ? 0.055 : 0.018);
      for (let i = -3; i <= 3; i++) {
        ctx.save();
        ctx.translate(fernX, fernY - 24 * scaleProp);
        ctx.rotate(i * 0.24 + sway);
        ctx.strokeStyle = i % 2 === 0 ? '#2F6F4E' : '#3F8B62';
        ctx.lineWidth = 2.4 * scaleProp;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(i * 3.5 * scaleProp, -20 * scaleProp, i * 8.2 * scaleProp, (-38 + Math.abs(i) * 3.5) * scaleProp);
        ctx.stroke();
        ctx.restore();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [atmosphere, isActive]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none block" />;
}

/**
 * Calm Minimal Atelier Timer Backdrop (Free tier after 7-day trial):
 * Warm breathing orbital glow with zero distraction, keeping core Pomodoro 100% peaceful.
 */
export function AtelierMinimalChrono({
  isActive,
  isLightSurface,
}: {
  isActive: boolean;
  isLightSurface: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return { w: 1200, h: 800 };
      const rect = parent.getBoundingClientRect();
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(460, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const tw = Math.round(w * dpr);
      const th = Math.round(h * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };

    const observer =
      typeof ResizeObserver !== 'undefined' && canvas.parentElement
        ? new ResizeObserver(() => resize())
        : null;
    if (observer && canvas.parentElement) observer.observe(canvas.parentElement);
    window.addEventListener('resize', resize);
    resize();

    const draw = (t: number) => {
      if (typeof document !== 'undefined' && document.hidden) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      const { w, h } = resize();
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.44;
      const baseR = Math.min(w, h) * 0.28;
      const breath = 1 + Math.sin(t * (isActive ? 0.0016 : 0.0008)) * 0.028;

      const glow = ctx.createRadialGradient(cx, cy, baseR * 0.1, cx, cy, baseR * 1.9);
      if (isLightSurface) {
        glow.addColorStop(0, 'rgba(49, 46, 129, 0.10)');
        glow.addColorStop(1, 'rgba(49, 46, 129, 0)');
      } else {
        glow.addColorStop(0, 'rgba(99, 102, 241, 0.16)');
        glow.addColorStop(1, 'rgba(99, 102, 241, 0)');
      }
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = isLightSurface ? 'rgba(49, 46, 129, 0.14)' : 'rgba(165, 180, 252, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * breath, 0, Math.PI * 2);
      ctx.stroke();

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [isActive, isLightSurface]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none block" />;
}
