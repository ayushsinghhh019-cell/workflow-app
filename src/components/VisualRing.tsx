'use client';

import { motion } from 'framer-motion';

interface ProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  label?: string;
  sublabel?: string;
  className?: string;
}

/**
 * Lightweight animated SVG circular progress ring for goal, mastery, and attendance visuals.
 */
export function ProgressRing({
  value,
  size = 84,
  strokeWidth = 7,
  color = 'var(--accent)',
  trackColor = 'var(--surface-3)',
  label,
  sublabel,
  className = '',
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      {(label !== undefined || sublabel !== undefined) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
          {label !== undefined && (
            <span className="font-mono-stat text-sm font-bold" style={{ color: 'var(--text-1)' }}>
              {label}
            </span>
          )}
          {sublabel && (
            <span className="text-[9px] font-semibold uppercase tracking-wider mt-0.5" style={{ color: 'var(--text-3)' }}>
              {sublabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

const SUBJECT_PALETTE: Record<string, string> = {
  Physics: '#4f46e5',
  Chemistry: '#059669',
  Mathematics: '#0284c7',
  Biology: '#d97706',
  Other: '#7c3aed',
};

export function getSubjectColor(subject?: string): string {
  if (!subject) return 'var(--accent)';
  return SUBJECT_PALETTE[subject] || 'var(--accent)';
}
