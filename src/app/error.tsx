'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[Study Flow Error Boundary]:', error);
  }, [error]);

  return (
    <div
      className="min-h-screen flex items-center justify-center p-6"
      style={{ background: 'var(--surface-0, #FAF8F3)', color: 'var(--text-1, #18181B)' }}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-6 sm:p-8 shadow-sm space-y-5 text-center"
        style={{
          background: 'var(--surface-2, #FFFFFF)',
          borderColor: 'var(--border-default, rgba(24,24,27,0.12))',
        }}
      >
        <div
          className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
          style={{ background: 'rgba(217, 119, 6, 0.12)', color: '#D97706' }}
        >
          <AlertTriangle size={22} />
        </div>

        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold">Something tripped briefly</h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-2, #52525B)' }}>
            Your study logs and account data are safe. Retry loading this screen or return to the Dashboard.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-primary flex-1 h-11 justify-center"
          >
            <RotateCcw size={15} />
            Try Again
          </button>
          <Link href="/" className="btn-secondary flex-1 h-11 justify-center">
            <Home size={15} />
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
