import { NextResponse } from 'next/server';
import { checkRateLimit, requireSupabaseUser } from '@/lib/api-security';
import { getServiceSupabase } from '@/lib/flow-credits-server';

export const dynamic = 'force-dynamic';

const awardedRequests = new Map<string, number>();

function getIstDateStr(offsetDays = 0): string {
  const ms = Date.now() + 330 * 60_000 + offsetDays * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

export async function POST(req: Request) {
  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rate = checkRateLimit(`progress:${auth.user.id}`, 4, 600_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Please complete a study block before logging another progress award.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawReqId = String(req.headers.get('x-request-id') || body?.requestId || '').trim().slice(0, 64);
    const dedupeKey = rawReqId ? `${auth.user.id}:${rawReqId}` : '';
    const nowMs = Date.now();
    if (awardedRequests.size > 1000) {
      awardedRequests.forEach((ts, k) => {
        if (ts <= nowMs - 3600_000) awardedRequests.delete(k);
      });
    }
    if (dedupeKey && awardedRequests.has(dedupeKey)) {
      return NextResponse.json({ ok: true, duplicate: true }, { status: 200 });
    }
    const rawXp = Number.isFinite(body?.gainedXp) ? Math.trunc(body.gainedXp) : 0;
    const gainedXp = Math.max(0, Math.min(180, rawXp)); // Hard server ceiling per study block
    const markStudiedToday = Boolean(body?.markStudiedToday);

    const db = getServiceSupabase();
    if (!db) {
      return NextResponse.json({ error: 'Database service role unavailable.' }, { status: 503 });
    }

    const { data: prof } = await db
      .from('user_profiles')
      .select('xp, level, current_streak, longest_streak, last_study_date')
      .eq('id', auth.user.id)
      .maybeSingle();

    const curXp = Number(prof?.xp || 0);
    const nextXp = curXp + gainedXp;
    const nextLevel = Math.floor(nextXp / 100) + 1;

    let nextStreak = Number(prof?.current_streak || 0);
    let nextLongest = Number(prof?.longest_streak || 0);
    let nextLastDate = prof?.last_study_date ? String(prof.last_study_date).slice(0, 10) : null;

    if (markStudiedToday) {
      const today = getIstDateStr(0);
      const yesterday = getIstDateStr(-1);
      if (nextLastDate !== today) {
        nextStreak = nextLastDate === yesterday ? nextStreak + 1 : 1;
        nextLongest = Math.max(nextStreak, nextLongest);
        nextLastDate = today;
      }
    }

    const { error: upErr } = await db
      .from('user_profiles')
      .update({
        xp: nextXp,
        level: nextLevel,
        current_streak: nextStreak,
        longest_streak: nextLongest,
        ...(nextLastDate ? { last_study_date: nextLastDate } : {}),
      })
      .eq('id', auth.user.id);

    if (upErr) {
      return NextResponse.json({ error: 'Could not persist progress.' }, { status: 500 });
    }

    if (dedupeKey) {
      awardedRequests.set(dedupeKey, nowMs);
    }

    return NextResponse.json({
      ok: true,
      xp: nextXp,
      level: nextLevel,
      leveledUp: nextLevel > Number(prof?.level || 1),
      currentStreak: nextStreak,
      longestStreak: nextLongest,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to update study progress.' }, { status: 500 });
  }
}
