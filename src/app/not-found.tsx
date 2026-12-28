import Link from 'next/link';
import { Compass, ArrowLeft } from 'lucide-react';

export default function NotFound() {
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
          style={{ background: 'var(--accent-subtle, rgba(79,70,229,0.08))', color: 'var(--accent, #4F46E5)' }}
        >
          <Compass size={22} />
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--accent, #4F46E5)' }}>
            404 · Page Not Found
          </p>
          <h1 className="font-display text-2xl font-bold">This study room doesn&apos;t exist</h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-2, #52525B)' }}>
            Check the invite link or head back to your Study Flow AI workspace.
          </p>
        </div>

        <Link href="/" className="btn-primary w-full h-11 justify-center">
          <ArrowLeft size={15} />
          Back to Study Flow AI
        </Link>
      </div>
    </div>
  );
}
