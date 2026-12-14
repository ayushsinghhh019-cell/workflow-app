import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const DEFAULT_FOUNDERS = ['ayushraj.builds@gmail.com', 'ayushsinghhh019@gmail.com'];

function getAllowedFounders(): string[] {
  const fromEnv = [process.env.FOUNDER_EMAIL, process.env.FOUNDER_EMAILS]
    .filter(Boolean)
    .join(',')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_FOUNDERS, ...fromEnv]));
}

export async function GET(req: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder')) {
      return NextResponse.json({ error: 'Supabase environment variables are not configured.' }, { status: 500 });
    }

    const authHeader = req.headers.get('authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized. Sign in required.' }, { status: 401 });
    }

    // Verify caller identity with their JWT
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    if (userErr || !userData?.user) {
      return NextResponse.json({ error: 'Invalid or expired session.' }, { status: 401 });
    }

    const callerEmail = (userData.user.email || '').toLowerCase();
    const isVerifiedEmail = Boolean(userData.user.email_confirmed_at);
    const allowedFounders = getAllowedFounders();
    if (!isVerifiedEmail || !allowedFounders.includes(callerEmail)) {
      return NextResponse.json(
        { error: `Founder access required. Signed in as ${callerEmail}.` },
        { status: 403 }
      );
    }

    const hasServiceRole = Boolean(serviceRoleKey && serviceRoleKey.trim().length > 20);
    const db = hasServiceRole
      ? createClient(supabaseUrl, serviceRoleKey!, {
          auth: { autoRefreshToken: false, persistSession: false },
        })
      : userClient;

    // Fetch auth users if service role key is present
    let authUsers: any[] = [];
    if (hasServiceRole) {
      const { data: listed } = await db.auth.admin.listUsers({ page: 1, perPage: 200 });
      authUsers = listed?.users || [];
    }

    // Fetch profile + activity tables in parallel (journal_entries wrapped safely in case SQL hasn't been run yet)
    const [profilesRes, sessionsRes, tasksRes, mistakesRes, attendanceRes, journalRes] = await Promise.all([
      db.from('user_profiles').select('*').order('last_login_at', { ascending: false }).limit(200),
      db.from('study_sessions').select('user_id, duration_minutes, subject, session_type, created_at').limit(2000),
      db.from('tasks').select('user_id, completed').limit(1000),
      db.from('mistake_logs').select('user_id').limit(1000),
      db.from('attendance_subjects').select('user_id').limit(1000),
      db.from('journal_entries').select('user_id').limit(1000).then((r) => r, () => ({ data: [] as any[] })),
    ]);

    const profiles = profilesRes.data || [];
    const sessions = sessionsRes.data || [];
    const tasks = tasksRes.data || [];
    const mistakes = mistakesRes.data || [];
    const attendance = attendanceRes.data || [];
    const journals = (journalRes as { data?: any[] })?.data || [];

    // Build per-user aggregations
    const sessionStats = new Map<
      string,
      { count: number; totalMinutes: number; lastStudyAt: string | null; studyDays: Set<string>; shieldCount: number }
    >();
    for (const s of sessions) {
      const prev = sessionStats.get(s.user_id) || {
        count: 0,
        totalMinutes: 0,
        lastStudyAt: null,
        studyDays: new Set<string>(),
        shieldCount: 0,
      };
      prev.count += 1;
      prev.totalMinutes += Number(s.duration_minutes || 0);
      if (typeof s.session_type === 'string' && s.session_type.startsWith('Focus Shield')) {
        prev.shieldCount += 1;
      }
      if (s.created_at) {
        prev.studyDays.add(String(s.created_at).slice(0, 10));
        if (!prev.lastStudyAt || s.created_at > prev.lastStudyAt) {
          prev.lastStudyAt = s.created_at;
        }
      }
      sessionStats.set(s.user_id, prev);
    }

    const taskStats = new Map<string, { total: number; completed: number }>();
    for (const t of tasks) {
      const prev = taskStats.get(t.user_id) || { total: 0, completed: 0 };
      prev.total += 1;
      if (t.completed) prev.completed += 1;
      taskStats.set(t.user_id, prev);
    }

    const mistakeCounts = new Map<string, number>();
    for (const m of mistakes) {
      mistakeCounts.set(m.user_id, (mistakeCounts.get(m.user_id) || 0) + 1);
    }

    const attendanceCounts = new Map<string, number>();
    for (const a of attendance) {
      attendanceCounts.set(a.user_id, (attendanceCounts.get(a.user_id) || 0) + 1);
    }

    const journalCounts = new Map<string, number>();
    for (const j of journals) {
      if (j.user_id) journalCounts.set(j.user_id, (journalCounts.get(j.user_id) || 0) + 1);
    }

    const profileMap = new Map<string, any>();
    for (const p of profiles) profileMap.set(p.id, p);

    const authMap = new Map<string, any>();
    for (const u of authUsers) authMap.set(u.id, u);

    const allIds = Array.from(new Set([...profiles.map((p: any) => p.id), ...authUsers.map((u: any) => u.id)]));
    const nowMs = Date.now();
    const DAY_MS = 86_400_000;

    const users = allIds
      .map((id) => {
        const prof = profileMap.get(id) || {};
        const authUser = authMap.get(id) || {};
        const meta = authUser.user_metadata || {};
        const sStat = sessionStats.get(id) || {
          count: 0,
          totalMinutes: 0,
          lastStudyAt: null,
          studyDays: new Set<string>(),
          shieldCount: 0,
        };
        const tStat = taskStats.get(id) || { total: 0, completed: 0 };

        const createdAt = prof.created_at || authUser.created_at || null;
        const lastLoginAt = prof.last_login_at || authUser.last_sign_in_at || null;
        const lastActiveMs = Math.max(
          lastLoginAt ? new Date(lastLoginAt).getTime() : 0,
          sStat.lastStudyAt ? new Date(sStat.lastStudyAt).getTime() : 0,
        );
        const createdMs = createdAt ? new Date(createdAt).getTime() : 0;
        const ageDays = createdMs > 0 ? Math.max(0, (nowMs - createdMs) / DAY_MS) : 0;
        const activeSpanDays =
          createdMs > 0 && lastActiveMs >= createdMs ? (lastActiveMs - createdMs) / DAY_MS : 0;
        const distinctStudyDays = sStat.studyDays.size;
        const onboarded = Boolean(prof.onboarded || meta.onboarded);
        const jCount = journalCounts.get(id) || 0;

        const pilotStage =
          activeSpanDays >= 2.5 || distinctStudyDays >= 3
            ? 'Retained'
            : sStat.count > 0
            ? 'Activated'
            : onboarded
            ? 'Onboarded Only'
            : 'Signed Up';

        const needsFollowup =
          sStat.count === 0 || (lastActiveMs > 0 && nowMs - lastActiveMs >= 2 * DAY_MS);

        return {
          id,
          full_name: prof.full_name || meta.full_name || 'Student',
          email: prof.email || authUser.email || 'Hidden (RLS)',
          target_exam: prof.target_exam || meta.target_exam || null,
          daily_target: prof.daily_target || meta.daily_target || null,
          onboarded,
          xp: Number(prof.xp || 0),
          level: Number(prof.level || 1),
          current_streak: Number(prof.current_streak || 0),
          longest_streak: Number(prof.longest_streak || 0),
          sessions_count: sStat.count,
          study_minutes: sStat.totalMinutes,
          distinct_study_days: distinctStudyDays,
          focus_shield_sessions: sStat.shieldCount,
          journal_entries: jCount,
          tasks_total: tStat.total,
          tasks_completed: tStat.completed,
          mistakes_count: mistakeCounts.get(id) || 0,
          subjects_tracked: attendanceCounts.get(id) || 0,
          last_login_at: lastActiveMs > 0 ? new Date(lastActiveMs).toISOString() : lastLoginAt,
          created_at: createdAt,
          email_confirmed: authUser.email_confirmed_at ? true : prof.email ? true : null,
          age_days: Number(ageDays.toFixed(1)),
          active_span_days: Number(activeSpanDays.toFixed(1)),
          pilot_stage: pilotStage,
          needs_followup: needsFollowup,
        };
      })
      .sort((a, b) => {
        const tA = a.last_login_at ? new Date(a.last_login_at).getTime() : 0;
        const tB = b.last_login_at ? new Date(b.last_login_at).getTime() : 0;
        return tB - tA || b.xp - a.xp;
      });

    const computeRetention = (minAgeDays: number, minSpanDays: number, minDistinctDays: number) => {
      const eligible = users.filter((u) => u.age_days >= minAgeDays);
      if (eligible.length === 0) return { pct: null as number | null, retained: 0, eligible: 0 };
      const retained = eligible.filter(
        (u) => u.active_span_days >= minSpanDays || u.distinct_study_days >= minDistinctDays,
      ).length;
      return {
        pct: Math.round((retained / eligible.length) * 100),
        retained,
        eligible,
      };
    };

    const totalUsers = users.length;
    const onboardedUsers = users.filter((u) => u.onboarded).length;
    const activatedUsers = users.filter((u) => u.sessions_count > 0).length;

    const summary = {
      total_users: totalUsers,
      onboarded_users: onboardedUsers,
      active_last_7d: users.filter((u) => {
        if (!u.last_login_at) return false;
        return nowMs - new Date(u.last_login_at).getTime() <= 7 * DAY_MS;
      }).length,
      total_study_minutes: users.reduce((acc, u) => acc + u.study_minutes, 0),
      total_sessions: users.reduce((acc, u) => acc + u.sessions_count, 0),
      total_xp: users.reduce((acc, u) => acc + u.xp, 0),
      pilot: {
        onboarding_rate_pct: totalUsers > 0 ? Math.round((onboardedUsers / totalUsers) * 100) : 0,
        activated_users: activatedUsers,
        activation_rate_pct: totalUsers > 0 ? Math.round((activatedUsers / totalUsers) * 100) : 0,
        d1_retention: computeRetention(1, 0.75, 2),
        d3_retention: computeRetention(3, 2.5, 3),
        d7_retention: computeRetention(7, 6.5, 5),
        focus_shield_users: users.filter((u) => u.focus_shield_sessions > 0).length,
        journal_users: users.filter((u) => u.journal_entries > 0).length,
        needs_followup_count: users.filter((u) => u.needs_followup).length,
      },
    };

    return NextResponse.json({
      hasServiceRole,
      summary,
      users,
    });
  } catch (err: any) {
    console.error('[Founder Admin API] Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to load backend user stats.' }, { status: 500 });
  }
}
