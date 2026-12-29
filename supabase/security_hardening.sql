-- Study Flow AI — Comprehensive Database Security Hardening Migration
-- Fixes:
-- 1. Enables RLS and revokes client write grants on subscription_tiers & credit_action_costs
-- 2. Revokes PUBLIC/anon/authenticated EXECUTE on billing/credit RPCs (service_role only)
-- 3. Enforces p_credits > 0 inside consume_flow_credits (blocks negative-credit minting)
-- 4. Adds server-side session start timestamps & tier-aware duration caps for Nova Live
-- 5. Blocks direct browser tampering of xp/level/streak columns on user_profiles
-- 6. Adds sanitized get_public_leaderboard RPC (no emails or raw UUIDs exposed)

-- ─── 1. Lock Down Catalog Tables ────────────────────────────────────────────────
alter table public.subscription_tiers enable row level security;
drop policy if exists "Public read subscription_tiers" on public.subscription_tiers;
create policy "Public read subscription_tiers"
  on public.subscription_tiers for select
  using (active = true);
revoke insert, update, delete on public.subscription_tiers from public, anon, authenticated;

alter table public.credit_action_costs enable row level security;
drop policy if exists "Public read credit_action_costs" on public.credit_action_costs;
create policy "Public read credit_action_costs"
  on public.credit_action_costs for select
  using (true);
revoke insert, update, delete on public.credit_action_costs from public, anon, authenticated;

-- ─── 2. Strict Positive Validation & Server-Only Grants on consume_flow_credits ─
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
  v_sub public.user_subscriptions%rowtype;
  v_allowance integer;
  v_next_balance integer;
begin
  if p_credits is null or p_credits <= 0 then
    raise exception 'Invalid credit deduction amount';
  end if;

  -- Idempotency check scoped to p_user_id + p_request_id
  select * into v_existing from public.credit_ledger where request_id = p_request_id limit 1;
  if found then
    select * into v_wallet from public.user_credit_wallets where user_id = p_user_id;
    return query select true, true, coalesce(v_wallet.credits_remaining, v_existing.balance_after), coalesce(v_wallet.tier_id, 'free'), 'Already processed';
    return;
  end if;

  insert into public.user_credit_wallets (user_id, tier_id, credits_remaining, credits_allowance)
  values (p_user_id, 'free', 60, 60)
  on conflict (user_id) do nothing;

  select * into v_wallet
  from public.user_credit_wallets
  where user_id = p_user_id
  for update;

  if v_wallet.tier_id = 'free' then
    if v_wallet.period_start_at < now() - interval '30 days' then
      select coalesce(st.monthly_credits, 60) into v_allowance
      from public.subscription_tiers st where st.id = 'free';

      update public.user_credit_wallets
      set credits_remaining = greatest(v_allowance, 0),
          credits_allowance = v_allowance,
          period_start_at = now(),
          updated_at = now()
      where user_id = p_user_id
      returning * into v_wallet;
    end if;
  else
    select * into v_sub
    from public.user_subscriptions
    where user_id = p_user_id
    order by updated_at desc
    limit 1;

    if found and (
      v_sub.status in ('halted', 'expired')
      or (v_sub.status = 'cancelled' and v_sub.current_period_end is not null and v_sub.current_period_end < now())
      or (v_sub.current_period_end is not null and v_sub.current_period_end < now() - interval '3 days')
    ) then
      update public.user_credit_wallets
      set tier_id = 'free',
          credits_allowance = 60,
          credits_remaining = least(v_wallet.credits_remaining, 60),
          period_start_at = now(),
          updated_at = now()
      where user_id = p_user_id
      returning * into v_wallet;
    end if;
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

revoke all on function public.consume_flow_credits(uuid, text, text, integer, numeric, integer, text) from public, anon, authenticated;
grant execute on function public.consume_flow_credits(uuid, text, text, integer, numeric, integer, text) to service_role;

-- Dedicated atomic Flow Credit refund RPC (service_role only, idempotent via p_request_id)
create or replace function public.refund_flow_credits(
  p_user_id uuid,
  p_request_id text,
  p_feature text,
  p_credits integer
)
returns table (
  ok boolean,
  credits_remaining integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.credit_ledger%rowtype;
  v_wallet public.user_credit_wallets%rowtype;
  v_next_balance integer;
begin
  if p_credits is null or p_credits <= 0 then
    raise exception 'Invalid credit refund amount';
  end if;

  select * into v_existing from public.credit_ledger where request_id = p_request_id limit 1;
  if found then
    select * into v_wallet from public.user_credit_wallets where user_id = p_user_id;
    return query select true, coalesce(v_wallet.credits_remaining, v_existing.balance_after);
    return;
  end if;

  insert into public.user_credit_wallets (user_id, tier_id, credits_remaining, credits_allowance)
  values (p_user_id, 'free', 60, 60)
  on conflict (user_id) do nothing;

  select * into v_wallet
  from public.user_credit_wallets
  where user_id = p_user_id
  for update;

  v_next_balance := coalesce(v_wallet.credits_remaining, 0) + p_credits;

  update public.user_credit_wallets
  set credits_remaining = v_next_balance,
      updated_at = now()
  where user_id = p_user_id;

  insert into public.credit_ledger (
    request_id, user_id, feature, credits_delta, balance_after, estimated_usd
  ) values (
    p_request_id, p_user_id, p_feature, p_credits, v_next_balance, 0
  );

  return query select true, v_next_balance;
end;
$$;

revoke all on function public.refund_flow_credits(uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.refund_flow_credits(uuid, text, text, integer) to service_role;

-- ─── 3. Tier-Aware Server Timestamps for Nova Live Session Slots ────────────────
alter table public.user_credit_wallets
  add column if not exists active_yaar_started_at timestamptz;

create or replace function public.acquire_yaar_session_slot(
  p_user_id uuid,
  p_session_id text,
  p_max_seconds integer default null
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
  v_max_mins integer;
  v_lock_seconds integer;
begin
  insert into public.user_credit_wallets (user_id, tier_id, credits_remaining, credits_allowance)
  values (p_user_id, 'free', 60, 60)
  on conflict (user_id) do nothing;

  select * into v_wallet from public.user_credit_wallets where user_id = p_user_id for update;
  select * into v_tier from public.subscription_tiers where id = v_wallet.tier_id;

  v_calls := case when v_wallet.yaar_calls_date = v_today then v_wallet.yaar_calls_today else 0 end;
  v_max_mins := coalesce(v_tier.yaar_max_minutes, 5);
  v_lock_seconds := coalesce(nullif(p_max_seconds, 0), v_max_mins * 60);

  if v_wallet.active_yaar_session_id is not null and v_wallet.active_yaar_expires_at > now() then
    return query select false, v_calls, coalesce(v_tier.yaar_daily_sessions, 3), v_max_mins, v_wallet.credits_remaining, 'Another Nova Live call is already active. End it first.';
    return;
  end if;

  if v_calls >= coalesce(v_tier.yaar_daily_sessions, 3) then
    return query select false, v_calls, coalesce(v_tier.yaar_daily_sessions, 3), v_max_mins, v_wallet.credits_remaining, 'Daily Nova Live session limit reached for today.';
    return;
  end if;

  update public.user_credit_wallets
  set yaar_calls_today = v_calls + 1,
      yaar_calls_date = v_today,
      active_yaar_session_id = p_session_id,
      active_yaar_started_at = now(),
      active_yaar_expires_at = now() + make_interval(secs => v_lock_seconds + 30),
      updated_at = now()
  where user_id = p_user_id;

  return query select true, v_calls + 1, coalesce(v_tier.yaar_daily_sessions, 3), v_max_mins, v_wallet.credits_remaining, 'OK';
end;
$$;

revoke all on function public.acquire_yaar_session_slot(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.acquire_yaar_session_slot(uuid, text, integer) to service_role;

create or replace function public.close_yaar_session_slot(
  p_user_id uuid,
  p_session_id text
)
returns table (
  closed boolean,
  elapsed_seconds integer,
  max_minutes integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.user_credit_wallets%rowtype;
  v_tier public.subscription_tiers%rowtype;
  v_elapsed integer := 0;
begin
  select * into v_wallet
  from public.user_credit_wallets
  where user_id = p_user_id
  for update;

  if not found or v_wallet.active_yaar_session_id is distinct from p_session_id then
    return query select false, 0, 5;
    return;
  end if;

  select * into v_tier from public.subscription_tiers where id = v_wallet.tier_id;
  if v_wallet.active_yaar_started_at is not null then
    v_elapsed := greatest(0, floor(extract(epoch from (now() - v_wallet.active_yaar_started_at)))::integer);
  end if;

  update public.user_credit_wallets
  set active_yaar_session_id = null,
      active_yaar_started_at = null,
      active_yaar_expires_at = null,
      updated_at = now()
  where user_id = p_user_id;

  return query select true, least(v_elapsed, coalesce(v_tier.yaar_max_minutes, 5) * 60 + 60), coalesce(v_tier.yaar_max_minutes, 5);
end;
$$;

revoke all on function public.close_yaar_session_slot(uuid, text) from public, anon, authenticated;
grant execute on function public.close_yaar_session_slot(uuid, text) to service_role;

-- ─── 4. Protect user_profiles XP, Level & Streak Columns From Client Forgery ───
create or replace function public.guard_user_profile_stats()
returns trigger
language plpgsql
as $$
begin
  if current_setting('role', true) is distinct from 'service_role' then
    if tg_op = 'INSERT' then
      new.xp := 0;
      new.level := 1;
      new.current_streak := 0;
      new.longest_streak := 0;
      new.last_study_date := null;
    else
      new.xp := old.xp;
      new.level := old.level;
      new.current_streak := old.current_streak;
      new.longest_streak := old.longest_streak;
      new.last_study_date := old.last_study_date;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_user_profile_stats on public.user_profiles;
create trigger trg_guard_user_profile_stats
  before insert or update on public.user_profiles
  for each row execute procedure public.guard_user_profile_stats();

-- ─── 5. Sanitized Global Leaderboard RPC (Exposes Display Name/XP Only) ────────
create or replace function public.get_public_leaderboard(p_limit integer default 25)
returns table (
  full_name text,
  avatar_url text,
  xp integer,
  level integer,
  current_streak integer,
  is_self boolean
)
language sql
security definer
set search_path = public
as $$
  select
    coalesce(nullif(trim(up.full_name), ''), 'Scholar') as full_name,
    coalesce(up.avatar_url, '') as avatar_url,
    coalesce(up.xp, 0) as xp,
    coalesce(up.level, 1) as level,
    coalesce(up.current_streak, 0) as current_streak,
    (up.id = auth.uid()) as is_self
  from public.user_profiles up
  order by coalesce(up.xp, 0) desc, coalesce(up.current_streak, 0) desc
  limit greatest(1, least(coalesce(p_limit, 25), 50));
$$;

grant execute on function public.get_public_leaderboard(integer) to anon, authenticated;
