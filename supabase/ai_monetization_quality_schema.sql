-- Study Flow AI — Flow Credits, Subscription Tiers, Concurrency Guards & AI Quality Feedback Schema
-- Run in Supabase SQL Editor. App APIs also degrade safely to closed-beta defaults if run incrementally.

-- 1. Backend-configurable Subscription Tiers (Free, Flow Plus ₹99/mo, Flow Pro ₹199/mo)
create table if not exists public.subscription_tiers (
  id text primary key,
  name text not null,
  price_inr integer not null default 0,
  monthly_credits integer not null,
  yaar_daily_sessions integer not null,
  yaar_max_minutes integer not null,
  features jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.subscription_tiers (id, name, price_inr, monthly_credits, yaar_daily_sessions, yaar_max_minutes, features)
values
  ('free', 'Free', 0, 60, 3, 5, '["Focus Timer & Garden", "Basic Planner & Journal", "60 Flow Credits / month", "Up to 3 StudyFlow Yaar calls/day (5m max)", "Basic Mistake Vault"]'::jsonb),
  ('plus', 'Flow Plus', 99, 400, 8, 10, '["400 Flow Credits / month", "Up to 8 StudyFlow Yaar calls/day (10m max)", "Detailed AI Mistake Breakdown", "AI Study Planner Schedules", "Advanced Streak & Focus Analytics"]'::jsonb),
  ('pro', 'Flow Pro', 199, 1200, 15, 15, '["1,200 Flow Credits / month", "Up to 15 StudyFlow Yaar calls/day (15m max)", "Extended Vision OCR & Coaching", "Personalized Learning Roadmaps", "Priority Access to New AI Releases"]'::jsonb)
on conflict (id) do nothing;

-- 2. Backend-configurable AI Feature Credit Costs
create table if not exists public.credit_action_costs (
  feature text primary key,
  credits integer not null check (credits >= 0),
  estimated_usd numeric(10, 6) not null default 0.001,
  description text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.credit_action_costs (feature, credits, estimated_usd, description)
values
  ('chat_tutor', 2, 0.001000, 'Academic AI Tutor doubt reply'),
  ('chat_counselor', 2, 0.001000, 'Study Counselor check-in reply'),
  ('generate_plan', 4, 0.002000, 'AI daily study schedule generation'),
  ('scan_mistake', 6, 0.004000, 'Mistake Vault Vision OCR & root-cause scan'),
  ('yaar_start', 5, 0.005000, 'StudyFlow Yaar live voice session start (includes 1st min)'),
  ('yaar_minute', 2, 0.023000, 'StudyFlow Yaar additional active call minute')
on conflict (feature) do nothing;

-- 3. User Flow Credit Wallets (RLS read-only for owner; server/RPC handles all credit mutations)
create table if not exists public.user_credit_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tier_id text not null default 'free' references public.subscription_tiers(id),
  credits_remaining integer not null default 60 check (credits_remaining >= 0),
  credits_allowance integer not null default 60,
  period_start_at timestamptz not null default now(),
  yaar_calls_today integer not null default 0,
  yaar_calls_date text not null default to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM-DD'),
  active_yaar_session_id text,
  active_yaar_expires_at timestamptz,
  ai_improvement_consent boolean not null default false,
  is_underage_safe boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.user_credit_wallets enable row level security;

drop policy if exists "Users can view own credit wallet" on public.user_credit_wallets;
create policy "Users can view own credit wallet"
  on public.user_credit_wallets for select
  using (auth.uid() = user_id);

-- 4. Idempotent Credit & Usage Ledger (prevents duplicate charges and powers admin cost telemetry)
create table if not exists public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  request_id text unique not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null,
  credits_delta integer not null,
  balance_after integer not null,
  estimated_usd numeric(10, 6) not null default 0,
  latency_ms integer,
  model_used text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_credit_ledger_user_created on public.credit_ledger(user_id, created_at desc);
create index if not exists idx_credit_ledger_feature_created on public.credit_ledger(feature, created_at desc);

alter table public.credit_ledger enable row level security;

drop policy if exists "Users can view own credit ledger" on public.credit_ledger;
create policy "Users can view own credit ledger"
  on public.credit_ledger for select
  using (auth.uid() = user_id);

-- 5. Continuous AI Quality Feedback & Consented Evaluation Dataset Logs
create table if not exists public.ai_feedback_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null,
  rating text not null check (rating in ('up', 'down', 'inaccurate', 'unresolved')),
  issue_category text default 'general',
  topic text default '',
  detected_language text default '',
  latency_ms integer,
  clarity_score integer,
  student_note text default '',
  sanitized_prompt text default '',
  sanitized_response text default '',
  consented_for_eval boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_feedback_created on public.ai_feedback_logs(created_at desc);
create index if not exists idx_ai_feedback_rating on public.ai_feedback_logs(rating, feature);

alter table public.ai_feedback_logs enable row level security;

drop policy if exists "Users manage own feedback logs" on public.ai_feedback_logs;
create policy "Users manage own feedback logs"
  on public.ai_feedback_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6. Atomic, Row-Locked Flow Credit Deduction RPC (prevents race conditions, negative balances, double charges)
create or replace function public.consume_flow_credits(
  p_user_id uuid,
  p_request_id text,
  p_feature text,
  p_credits integer,
  p_estimated_usd numeric default 0,
  p_latency_ms integer default null,
  p_model_used text default null
)
returns table (
  ok boolean,
  already_processed boolean,
  credits_remaining integer,
  tier_id text,
  message text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.credit_ledger%rowtype;
  v_wallet public.user_credit_wallets%rowtype;
  v_allowance integer;
  v_next_balance integer;
begin
  -- Idempotency check
  select * into v_existing from public.credit_ledger where request_id = p_request_id limit 1;
  if found then
    select * into v_wallet from public.user_credit_wallets where user_id = p_user_id;
    return query select true, true, coalesce(v_wallet.credits_remaining, v_existing.balance_after), coalesce(v_wallet.tier_id, 'free'), 'Already processed';
    return;
  end if;

  -- Provision wallet if missing
  insert into public.user_credit_wallets (user_id, tier_id, credits_remaining, credits_allowance)
  values (p_user_id, 'free', 60, 60)
  on conflict (user_id) do nothing;

  select * into v_wallet
  from public.user_credit_wallets
  where user_id = p_user_id
  for update;

  -- Monthly allowance refresh if > 30 days elapsed
  if v_wallet.period_start_at < now() - interval '30 days' then
    select coalesce(st.monthly_credits, v_wallet.credits_allowance) into v_allowance
    from public.subscription_tiers st where st.id = v_wallet.tier_id;

    update public.user_credit_wallets
    set credits_remaining = greatest(v_allowance, 0),
        credits_allowance = v_allowance,
        period_start_at = now(),
        updated_at = now()
    where user_id = p_user_id
    returning * into v_wallet;
  end if;

  if v_wallet.credits_remaining < p_credits then
    return query select false, false, v_wallet.credits_remaining, v_wallet.tier_id, 'Insufficient Flow Credits';
    return;
  end if;

  v_next_balance := v_wallet.credits_remaining - p_credits;

  update public.user_credit_wallets
  set credits_remaining = v_next_balance,
      updated_at = now()
  where user_id = p_user_id;

  insert into public.credit_ledger (
    request_id, user_id, feature, credits_delta, balance_after, estimated_usd, latency_ms, model_used
  ) values (
    p_request_id, p_user_id, p_feature, -p_credits, v_next_balance, p_estimated_usd, p_latency_ms, p_model_used
  );

  return query select true, false, v_next_balance, v_wallet.tier_id, 'OK';
end;
$$;

-- 7. Atomic StudyFlow Yaar Concurrency & Daily Cap Lock
create or replace function public.acquire_yaar_session_slot(
  p_user_id uuid,
  p_session_id text,
  p_max_seconds integer default 300
)
returns table (
  ok boolean,
  calls_today integer,
  daily_limit integer,
  max_minutes integer,
  credits_remaining integer,
  reason text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.user_credit_wallets%rowtype;
  v_tier public.subscription_tiers%rowtype;
  v_today text := to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM-DD');
  v_calls integer;
begin
  insert into public.user_credit_wallets (user_id, tier_id, credits_remaining, credits_allowance)
  values (p_user_id, 'free', 60, 60)
  on conflict (user_id) do nothing;

  select * into v_wallet from public.user_credit_wallets where user_id = p_user_id for update;
  select * into v_tier from public.subscription_tiers where id = v_wallet.tier_id;

  v_calls := case when v_wallet.yaar_calls_date = v_today then v_wallet.yaar_calls_today else 0 end;

  if v_wallet.active_yaar_session_id is not null and v_wallet.active_yaar_expires_at > now() then
    return query select false, v_calls, coalesce(v_tier.yaar_daily_sessions, 3), coalesce(v_tier.yaar_max_minutes, 5), v_wallet.credits_remaining, 'Another StudyFlow Yaar call is already active. End it first.';
    return;
  end if;

  if v_calls >= coalesce(v_tier.yaar_daily_sessions, 3) then
    return query select false, v_calls, coalesce(v_tier.yaar_daily_sessions, 3), coalesce(v_tier.yaar_max_minutes, 5), v_wallet.credits_remaining, 'Daily StudyFlow Yaar session limit reached for today.';
    return;
  end if;

  update public.user_credit_wallets
  set yaar_calls_today = v_calls + 1,
      yaar_calls_date = v_today,
      active_yaar_session_id = p_session_id,
      active_yaar_expires_at = now() + make_interval(secs => p_max_seconds + 30),
      updated_at = now()
  where user_id = p_user_id;

  return query select true, v_calls + 1, coalesce(v_tier.yaar_daily_sessions, 3), coalesce(v_tier.yaar_max_minutes, 5), v_wallet.credits_remaining, 'OK';
end;
$$;
