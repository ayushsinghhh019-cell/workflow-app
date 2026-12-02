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

    // Fetch profile + activity tables in parallel
    const [profilesRes, sessionsRes, tasksRes, mistakesRes, attendanceRes] = await Promise.all([
      db.from('user_profiles').select('*').order('last_login_at', { ascending: false }).limit(200),
      db.from('study_sessions').select('user_id, duration_minutes, subject, created_at').limit(1000),
      db.from('tasks').select('user_id, completed').limit(1000),
      db.from('mistake_logs').select('user_id').limit(1000),
      db.from('attendance_subjects').select('user_id').limit(1000),
    ]);

    const profiles = profilesRes.data || [];
    const sessions = sessionsRes.data || [];
    const tasks = tasksRes.data || [];
    const mistakes = mistakesRes.data || [];
    const attendance = attendanceRes.data || [];

    // Build per-user aggregations
    const sessionStats = new Map<string, { count: number; totalMinutes: number; lastStudyAt: string | null }>();
    for (const s of sessions) {
      const prev = sessionStats.get(s.user_id) || { count: 0, totalMinutes: 0, lastStudyAt: null };
      prev.count += 1;
      prev.totalMinutes += Number(s.duration_minutes || 0);
      if (!prev.lastStudyAt || (s.created_at && s.created_at > prev.lastStudyAt)) {
        prev.lastStudyAt = s.created_at;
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

    const profileMap = new Map<string, any>();
    for (const p of profiles) profileMap.set(p.id, p);

    const authMap = new Map<string, any>();
    for (const u of authUsers) authMap.set(u.id, u);

    const allIds = Array.from(new Set([...profiles.map((p: any) => p.id), ...authUsers.map((u: any) => u.id)]));

    const users = allIds
      .map((id) => {
        const prof = profileMap.get(id) || {};
        const authUser = authMap.get(id) || {};
        const meta = authUser.user_metadata || {};
        const sStat = sessionStats.get(id) || { count: 0, totalMinutes: 0, lastStudyAt: null };
        const tStat = taskStats.get(id) || { total: 0, completed: 0 };

        return {
          id,
          full_name: prof.full_name || meta.full_name || 'Student',
          email: prof.email || authUser.email || 'Hidden (RLS)',
          target_exam: prof.target_exam || meta.target_exam || null,
          daily_target: prof.daily_target || meta.daily_target || null,
          onboarded: Boolean(prof.onboarded || meta.onboarded),
          xp: Number(prof.xp || 0),
          level: Number(prof.level || 1),
          current_streak: Number(prof.current_streak || 0),
          longest_streak: Number(prof.longest_streak || 0),
          sessions_count: sStat.count,
          study_minutes: sStat.totalMinutes,
          tasks_total: tStat.total,
          tasks_completed: tStat.completed,
          mistakes_count: mistakeCounts.get(id) || 0,
          subjects_tracked: attendanceCounts.get(id) || 0,
          last_login_at: prof.last_login_at || authUser.last_sign_in_at || null,
          created_at: prof.created_at || authUser.created_at || null,
          email_confirmed: authUser.email_confirmed_at ? true : prof.email ? true : null,
        };
      })
      .sort((a, b) => {
        const tA = a.last_login_at ? new Date(a.last_login_at).getTime() : 0;
        const tB = b.last_login_at ? new Date(b.last_login_at).getTime() : 0;
        return tB - tA || b.xp - a.xp;
      });

    const summary = {
      total_users: users.length,
      onboarded_users: users.filter((u) => u.onboarded).length,
      active_last_7d: users.filter((u) => {
        if (!u.last_login_at) return false;
        return Date.now() - new Date(u.last_login_at).getTime() <= 7 * 86400000;
      }).length,
      total_study_minutes: users.reduce((acc, u) => acc + u.study_minutes, 0),
      total_sessions: users.reduce((acc, u) => acc + u.sessions_count, 0),
      total_xp: users.reduce((acc, u) => acc + u.xp, 0),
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
