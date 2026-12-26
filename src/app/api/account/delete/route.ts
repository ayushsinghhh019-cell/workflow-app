import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { checkRateLimit, requireSupabaseUser } from '@/lib/api-security';

export const dynamic = 'force-dynamic';

const USER_TABLES = [
  'study_sessions',
  'focus_shield_sessions',
  'attendance_subjects',
  'mistake_logs',
  'tasks',
  'ai_chat_logs',
  'journal_entries',
  'push_subscriptions',
  'credit_ledger',
  'user_credit_wallets',
  'ai_feedback_logs',
] as const;

export async function POST(req: Request) {
  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rate = checkRateLimit(`acct-del:${auth.user.id}`, 3, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Please wait before retrying account deletion.' }, { status: 429 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    const hasServiceRole = serviceRoleKey.length > 20;

    const db = hasServiceRole
      ? createClient(supabaseUrl, serviceRoleKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        })
      : auth.client;

    const uid = auth.user.id;
    for (const table of USER_TABLES) {
      await db.from(table).delete().eq('user_id', uid).then(() => null, () => null);
    }
    await db.from('user_profiles').delete().eq('id', uid).then(() => null, () => null);

    let authUserDeleted = false;
    if (hasServiceRole) {
      const { error: delAuthErr } = await db.auth.admin.deleteUser(uid);
      if (!delAuthErr) authUserDeleted = true;
    }

    return NextResponse.json({ ok: true, authUserDeleted });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Account deletion failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
