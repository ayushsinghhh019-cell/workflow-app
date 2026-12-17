import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

interface LegalShellProps {
  badge: ReactNode;
  title: string;
  subtitle: string;
  children: ReactNode;
}

export default function LegalShell({ badge, title, subtitle, children }: LegalShellProps) {
  return (
    <main
      className="min-h-screen py-12 px-4 sm:px-6 lg:px-8"
      style={{ background: 'var(--surface-0)', color: 'var(--text-1)' }}
    >
      <div className="max-w-4xl mx-auto">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold mb-8 transition-opacity hover:opacity-80"
          style={{ color: 'var(--accent)' }}
        >
          <ArrowLeft size={16} />
          Back to Study Flow AI
        </Link>

        {/* Header */}
        <div className="border-b pb-8 mb-8" style={{ borderColor: 'var(--border-default)' }}>
          <div className="flex items-center gap-3 mb-4">
            <img
              src="/logo.png"
              alt="Study Flow AI"
              className="w-10 h-10 rounded-xl object-cover shadow-sm"
            />
            <span
              className="text-xs uppercase font-bold tracking-wider px-3 py-1 rounded-full inline-flex items-center gap-1.5"
              style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
            >
              {badge}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2" style={{ color: 'var(--text-1)' }}>
            {title}
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-3)' }}>
            {subtitle}
          </p>
        </div>

        {/* Content */}
        <div className="space-y-8 leading-relaxed text-sm sm:text-base" style={{ color: 'var(--text-2)' }}>
          {children}
        </div>

        <div className="border-t mt-12 pt-6 text-center text-xs" style={{ borderColor: 'var(--border-default)', color: 'var(--text-3)' }}>
          © 2026 Study Flow AI. All rights reserved.
        </div>
      </div>
    </main>
  );
}
