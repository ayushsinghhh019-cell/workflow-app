import { NextResponse } from 'next/server';
import { checkRateLimit, requireSupabaseUser } from '@/lib/api-security';
import {
  getServiceSupabase,
  getUserWalletSnapshot,
  sanitizeForDataset,
} from '@/lib/flow-credits-server';

export const dynamic = 'force-dynamic';

const VALID_RATINGS = new Set(['up', 'down', 'inaccurate', 'unresolved']);

export async function POST(req: Request) {
  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rate = checkRateLimit(`feedback:${auth.user.id}`, 25, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many feedback submissions.' }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    const feature = String(body?.feature || 'chat_tutor').slice(0, 60);
    const rating = VALID_RATINGS.has(body?.rating) ? body.rating : 'up';
    const issueCategory = String(body?.issueCategory || 'general').slice(0, 50);
    const topic = String(body?.topic || '').trim().slice(0, 100);
    const detectedLanguage = String(body?.detectedLanguage || '').trim().slice(0, 32);
    const latencyMs = Number.isFinite(body?.latencyMs) ? Math.max(0, Math.trunc(body.latencyMs)) : null;
    const clarityScore = Number.isFinite(body?.clarityScore)
      ? Math.min(5, Math.max(1, Math.trunc(body.clarityScore)))
      : null;
    const studentNote = sanitizeForDataset(String(body?.studentNote || ''), 300);

    // Strictly respect privacy consent & apply underage safeguard before persisting snippets
    const wallet = await getUserWalletSnapshot(auth.user.id);
    const explicitOptIn = Boolean(body?.consentedForEval) && wallet.aiImprovementConsent;

    const sanitizedPrompt = explicitOptIn
      ? sanitizeForDataset(String(body?.promptSnippet || ''), 320)
      : '';
    const sanitizedResponse = explicitOptIn
      ? sanitizeForDataset(String(body?.responseSnippet || ''), 320)
      : '';

    const db = getServiceSupabase() || auth.client;
    const { error } = await db.from('ai_feedback_logs').insert({
      user_id: auth.user.id,
      feature,
      rating,
      issue_category: issueCategory,
      topic,
      detected_language: detectedLanguage,
      latency_ms: latencyMs,
      clarity_score: clarityScore,
      student_note: studentNote,
      sanitized_prompt: sanitizedPrompt,
      sanitized_response: sanitizedResponse,
      consented_for_eval: explicitOptIn,
    });

    if (error) {
      // Never break user flow if SQL table is pending deployment
      return NextResponse.json({ ok: true, stored: false, note: 'Feedback recorded softly.' });
    }

    return NextResponse.json({ ok: true, stored: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to record feedback.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
