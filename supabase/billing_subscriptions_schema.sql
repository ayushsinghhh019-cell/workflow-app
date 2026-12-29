-- Study Flow AI — Razorpay Subscriptions, Unit-Economics Rebalance & Idempotent Webhook State
-- Run in Supabase SQL Editor after core_schema.sql and ai_monetization_quality_schema.sql.

-- 1. Rebalance Subscription Tiers & Live Voice Unit Economics (₹79 Plus / ₹199 Pro)
insert into public.subscription_tiers (id, name, price_inr, monthly_credits, yaar_daily_sessions, yaar_max_minutes, features, active)
values
  (
    'free',
    'Free',
    0,
    60,
    3,
    5,
    '["Focus Timer & Garden", "Basic Planner & Journal", "60 Flow Credits / month", "Up to 3 Nova Live calls/day (5m max)", "Mistake Vault"]'::jsonb,
    true
  ),
  (
    'plus',
    'Flow Plus',
    79,
    200,
    6,
    8,
    '["200 Flow Credits / month", "Up to 6 Nova Live calls/day (8m max)", "Detailed AI Mistake Breakdown", "AI Study Planner Schedules", "Priority Nova Chat & Insights"]'::jsonb,
    true
  ),
  (
    'pro',
    'Flow Pro',
    199,
    600,
    15,
    15,
    '["600 Flow Credits / month", "Up to 15 Nova Live calls/day (15m max)", "Extended Vision OCR & Coaching", "Personalized Learning Roadmaps", "Priority Access to New AI Releases"]'::jsonb,
    true
  )
on conflict (id) do update set
  name = excluded.name,
  price_inr = excluded.price_inr,
  monthly_credits = excluded.monthly_credits,
  yaar_daily_sessions = excluded.yaar_daily_sessions,
  yaar_max_minutes = excluded.yaar_max_minutes,
  features = excluded.features,
  active = excluded.active,
  updated_at = now();

insert into public.credit_action_costs (feature, credits, estimated_usd, description)
values
  ('yaar_start', 10, 0.005000, 'Nova Live voice session start (includes 1st min)'),
  ('yaar_minute', 8, 0.023000, 'Nova Live additional active call minute')
on conflict (feature) do update set
  credits = excluded.credits,
  estimated_usd = excluded.estimated_usd,
  description = excluded.description,
  updated_at = now();

-- 2. Razorpay User Subscriptions Table
create table if not exists public.user_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tier_id text not null references public.subscription_tiers(id),
  provider text not null default 'razorpay',
  razorpay_subscription_id text unique not null,
  razorpay_plan_id text not null,
  razorpay_customer_id text,
  status text not null default 'created'
    check (status in ('created', 'authenticated', 'active', 'pending', 'halted', 'cancelled', 'completed', 'expired')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_subscriptions_user_status on public.user_subscriptions(user_id, updated_at desc);

alter table public.user_subscriptions enable row level security;

drop policy if exists "Users can view own subscriptions" on public.user_subscriptions;
create policy "Users can view own subscriptions"
  on public.user_subscriptions for select
  using (auth.uid() = user_id);

-- 3. Idempotent Webhook Events Log (service_role only)
create table if not exists public.billing_webhook_events (
  event_id text primary key,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz not null default now()
);

alter table public.billing_webhook_events enable row level security;

-- 4. Update consume_flow_credits so only 'free' auto-refreshes every 30 days,
--    while paid tiers rely on Razorpay subscription.charged events & downgrade cleanly if lapsed.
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

  if v_wallet.tier_id = 'free' then
    -- Free tier 30-day refresh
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
    -- Paid tiers: check latest subscription expiration (3-day grace period)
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

-- 5. Atomic Subscription State & Credit Grant RPC (service_role only)
create or replace function public.apply_subscription_state(
  p_user_id uuid,
  p_tier_id text,
  p_subscription_id text,
  p_plan_id text,
  p_status text,
  p_period_start timestamptz default null,
  p_period_end timestamptz default null,
  p_cancel_at_period_end boolean default false,
  p_credit_grant_request_id text default null,
  p_grant_monthly_credits boolean default false,
  p_is_renewal boolean default false
)
returns table (
  tier_id text,
  credits_remaining integer,
  credits_allowance integer,
  status text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.user_credit_wallets%rowtype;
  v_tier public.subscription_tiers%rowtype;
  v_next_credits integer;
  v_delta integer;
  v_ledger_exists boolean := false;
begin
  insert into public.user_credit_wallets (user_id, tier_id, credits_remaining, credits_allowance)
  values (p_user_id, 'free', 60, 60)
  on conflict (user_id) do nothing;

  select * into v_wallet
  from public.user_credit_wallets
  where user_id = p_user_id
  for update;

  insert into public.user_subscriptions (
    user_id, tier_id, razorpay_subscription_id, razorpay_plan_id, status,
    current_period_start, current_period_end, cancel_at_period_end, updated_at
  )
  values (
    p_user_id, p_tier_id, p_subscription_id, p_plan_id, p_status,
    p_period_start, p_period_end, p_cancel_at_period_end, now()
  )
  on conflict (razorpay_subscription_id) do update set
    tier_id = excluded.tier_id,
    razorpay_plan_id = excluded.razorpay_plan_id,
    status = excluded.status,
    current_period_start = coalesce(excluded.current_period_start, user_subscriptions.current_period_start),
    current_period_end = coalesce(excluded.current_period_end, user_subscriptions.current_period_end),
    cancel_at_period_end = excluded.cancel_at_period_end,
    updated_at = now();

  if p_status in ('active', 'authenticated') and p_tier_id in ('plus', 'pro') then
    select * into v_tier from public.subscription_tiers where id = p_tier_id;
    v_next_credits := v_wallet.credits_remaining;

    if p_grant_monthly_credits and p_credit_grant_request_id is not null then
      select exists(select 1 from public.credit_ledger where request_id = p_credit_grant_request_id)
      into v_ledger_exists;

      if not v_ledger_exists then
        if p_is_renewal then
          v_next_credits := v_tier.monthly_credits;
        else
          v_next_credits := greatest(v_tier.monthly_credits, v_wallet.credits_remaining);
        end if;
        v_delta := v_next_credits - v_wallet.credits_remaining;
        insert into public.credit_ledger (
          request_id, user_id, feature, credits_delta, balance_after, estimated_usd, metadata
        ) values (
          p_credit_grant_request_id,
          p_user_id,
          'subscription_cycle',
          v_delta,
          v_next_credits,
          0,
          jsonb_build_object('tier_id', p_tier_id, 'subscription_id', p_subscription_id)
        );
      end if;
    end if;

    update public.user_credit_wallets
    set tier_id = p_tier_id,
        credits_allowance = v_tier.monthly_credits,
        credits_remaining = v_next_credits,
        period_start_at = coalesce(p_period_start, now()),
        updated_at = now()
    where user_id = p_user_id
    returning * into v_wallet;

  elsif p_status in ('halted', 'expired', 'completed')
     or (p_status = 'cancelled' and (p_period_end is null or p_period_end <= now())) then
    update public.user_credit_wallets
    set tier_id = 'free',
        credits_allowance = 60,
        credits_remaining = least(v_wallet.credits_remaining, 60),
        period_start_at = now(),
        updated_at = now()
    where user_id = p_user_id
    returning * into v_wallet;
  end if;

  return query select v_wallet.tier_id, v_wallet.credits_remaining, v_wallet.credits_allowance, p_status;
end;
$$;

revoke all on function public.apply_subscription_state(uuid, text, text, text, text, timestamptz, timestamptz, boolean, text, boolean, boolean) from public, anon, authenticated;
grant execute on function public.apply_subscription_state(uuid, text, text, text, text, timestamptz, timestamptz, boolean, text, boolean, boolean) to service_role;
