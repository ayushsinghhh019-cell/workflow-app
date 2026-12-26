import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  getCreditsConfig,
  getServiceSupabase,
  invalidateCreditsConfigCache,
} from '@/lib/flow-credits-server';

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

async function authorizeFounder(req: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder')) {
    return { error: 'Supabase env vars not configured.', status: 500 as const };
  }

  const authHeader = req.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) return { error: 'Unauthorized.', status: 401 as const };

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await userClient.auth.getUser(token);
  if (error || !data?.user) return { error: 'Invalid or expired session.', status: 401 as const };

  const email = (data.user.email || '').toLowerCase();
  if (!data.user.email_confirmed_at || !getAllowedFounders().includes(email)) {
    return { error: `Founder access required (${email}).`, status: 403 as const };
  }

  return { user: data.user, db: getServiceSupabase() || userClient };
}

export async function GET(req: Request) {
  const auth = await authorizeFounder(req);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const config = await getCreditsConfig();
  const db = auth.db;

  const [ledgerRes, feedbackRes] = await Promise.all([
    db.from('credit_ledger').select('*').order('created_at', { ascending: false }).limit(500).then((r) => r, () => ({ data: [] as any[] })),
    db.from('ai_feedback_logs').select('*').order('created_at', { ascending: false }).limit(500).then((r) => r, () => ({ data: [] as any[] })),
  ]);

  const ledger = ledgerRes.data || [];
  const feedback = feedbackRes.data || [];

  const featureMap = new Map<string, { calls: number; credits: number; usd: number; latencySum: number; latencyCount: number }>();
  let totalSpendUsd = 0;
  for (const row of ledger) {
    const f = String(row.feature || 'unknown');
    const prev = featureMap.get(f) || { calls: 0, credits: 0, usd: 0, latencySum: 0, latencyCount: 0 };
    prev.calls += 1;
    prev.credits += Math.abs(Number(row.credits_delta || 0));
    const usd = Number(row.estimated_usd || 0);
    prev.usd += usd;
    totalSpendUsd += usd;
    if (Number.isFinite(row.latency_ms)) {
      prev.latencySum += Number(row.latency_ms);
      prev.latencyCount += 1;
    }
    featureMap.set(f, prev);
  }

  const featureBreakdown = Array.from(featureMap.entries()).map(([feature, stat]) => ({
    feature,
    calls: stat.calls,
    creditsUsed: stat.credits,
    estimatedUsd: Number(stat.usd.toFixed(4)),
    avgLatencyMs: stat.latencyCount > 0 ? Math.round(stat.latencySum / stat.latencyCount) : null,
  }));

  const positive = feedback.filter((f: any) => f.rating === 'up').length;
  const totalFeedback = feedback.length;
  const satisfactionPct = totalFeedback > 0 ? Math.round((positive / totalFeedback) * 100) : null;

  const topicIssues = new Map<string, number>();
  const issueCategories = new Map<string, number>();
  for (const f of feedback) {
    if (f.rating !== 'up') {
      const topic = String(f.topic || 'General').trim() || 'General';
      topicIssues.set(topic, (topicIssues.get(topic) || 0) + 1);
      const cat = String(f.issue_category || 'general');
      issueCategories.set(cat, (issueCategories.get(cat) || 0) + 1);
    }
  }

  const consentedEvalSamples = feedback
    .filter((f: any) => f.consented_for_eval === true && (f.sanitized_prompt || f.sanitized_response))
    .slice(0, 40)
    .map((f: any) => ({
      id: f.id,
      feature: f.feature,
      rating: f.rating,
      issue_category: f.issue_category,
      topic: f.topic,
      prompt: f.sanitized_prompt,
      response: f.sanitized_response,
      note: f.student_note,
      created_at: f.created_at,
    }));

  const recentIssues = feedback
    .filter((f: any) => f.rating !== 'up')
    .slice(0, 20)
    .map((f: any) => ({
      id: f.id,
      feature: f.feature,
      rating: f.rating,
      issue_category: f.issue_category,
      topic: f.topic,
      note: f.student_note,
      created_at: f.created_at,
    }));

  return NextResponse.json({
    schemaReady: config.schemaReady,
    dailySpendCapUsd: Number(process.env.DAILY_AI_SPEND_CAP_USD || '5.0'),
    totalSpendUsd: Number(totalSpendUsd.toFixed(4)),
    totalCallsLogged: ledger.length,
    satisfactionPct,
    totalFeedback,
    featureBreakdown,
    topMisunderstoodTopics: Array.from(topicIssues.entries())
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    issueBreakdown: Array.from(issueCategories.entries()).map(([category, count]) => ({ category, count })),
    recentIssues,
    consentedEvalSamples,
    tiers: config.tiers,
    costs: Object.values(config.costs),
  });
}

export async function POST(req: Request) {
  const auth = await authorizeFounder(req);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json().catch(() => ({}));
  const db = auth.db;

  if (body?.action === 'update_cost' && body?.feature) {
    const credits = Math.max(0, Math.min(100, Math.trunc(Number(body.credits) || 0)));
    const { error } = await db
      .from('credit_action_costs')
      .update({ credits, updated_at: new Date().toISOString() })
      .eq('feature', String(body.feature));
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidateCreditsConfigCache();
    return NextResponse.json({ ok: true });
  }

  if (body?.action === 'update_tier' && body?.id) {
    const { error } = await db
      .from('subscription_tiers')
      .update({
        price_inr: Math.max(0, Math.trunc(Number(body.price_inr) || 0)),
        monthly_credits: Math.max(0, Math.trunc(Number(body.monthly_credits) || 0)),
        yaar_daily_sessions: Math.max(1, Math.trunc(Number(body.yaar_daily_sessions) || 1)),
        yaar_max_minutes: Math.max(1, Math.trunc(Number(body.yaar_max_minutes) || 5)),
        updated_at: new Date().toISOString(),
      })
      .eq('id', String(body.id));
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidateCreditsConfigCache();
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unsupported config action.' }, { status: 400 });
}
