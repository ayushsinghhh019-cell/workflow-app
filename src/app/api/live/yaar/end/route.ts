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
    const elapsedSeconds = Number.isFinite(body?.elapsedSeconds)
      ? Math.max(0, Math.min(1800, Math.trunc(body.elapsedSeconds)))
      : 0;

    if (sessionId) {
      await releaseYaarSlot(auth.user.id, sessionId);
    }

    // Minute 1 is covered by yaar_start; bill additional full minutes cleanly and idempotently
    const extraMinutes = Math.max(0, Math.floor(elapsedSeconds / 60));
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
