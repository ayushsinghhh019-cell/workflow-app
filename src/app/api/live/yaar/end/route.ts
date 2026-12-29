import { NextResponse } from 'next/server';
import { requireSupabaseUser } from '@/lib/api-security';
import {
  consumeFlowCredits,
  getUserWalletSnapshot,
  releaseYaarSlot,
} from '@/lib/flow-credits-server';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => ({}));
    const sessionId = String(body?.sessionId || '').trim();
    const failedHandshake = Boolean(body?.failedHandshake);
    const clientElapsed = Number.isFinite(body?.elapsedSeconds)
      ? Math.max(0, Math.min(1800, Math.trunc(body.elapsedSeconds)))
      : 0;

    let serverElapsed: number | null = null;
    if (sessionId) {
      const closed = await releaseYaarSlot(auth.user.id, sessionId);
      serverElapsed = closed.elapsedSeconds;
    }

    // Prefer authoritative server duration; only fall back to client duration when schema lacks active_yaar_started_at
    const elapsedSeconds = serverElapsed !== null ? serverElapsed : clientElapsed;

    // Minute 1 is covered by yaar_start; skip extra-minute billing if handshake failed before live audio connected
    const extraMinutes = failedHandshake ? 0 : Math.max(0, Math.floor(elapsedSeconds / 60));
    if (extraMinutes > 0 && sessionId) {
      const charge = await consumeFlowCredits({
        userId: auth.user.id,
        requestId: `yaar_end_${sessionId}_${extraMinutes}`,
        feature: 'yaar_minute',
        units: extraMinutes,
        latencyMs: elapsedSeconds * 1000,
        modelUsed: 'gemini-live-1',
      });
      return NextResponse.json({
        ok: true,
        extraMinutesBilled: extraMinutes,
        creditsSpent: charge.creditsSpent,
        creditsRemaining: charge.creditsRemaining,
      });
    }

    const wallet = await getUserWalletSnapshot(auth.user.id);
    return NextResponse.json({
      ok: true,
      extraMinutesBilled: 0,
      creditsSpent: 0,
      creditsRemaining: wallet.creditsRemaining,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to close voice session.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
