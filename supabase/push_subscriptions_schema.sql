-- Background Web Push Subscriptions & Reminder Preferences
-- Run this in Supabase SQL Editor to enable background Web Push scheduling across closed tabs.

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  subscription jsonb not null,
  prefs jsonb not null default '{"enabled":true,"timerAlerts":true,"morningCheckin":true,"eveningReminder":true,"streakGuard":true}'::jsonb,
  timezone_offset_minutes integer not null default -330,
  last_sent_morning text,
  last_sent_evening text,
  last_sent_streak text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_user
  on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;

create policy "Users can view own push subscriptions"
  on public.push_subscriptions for select
  using (auth.uid() = user_id);

create policy "Users can insert own push subscriptions"
  on public.push_subscriptions for insert
  with check (auth.uid() = user_id);

create policy "Users can update own push subscriptions"
  on public.push_subscriptions for update
  using (auth.uid() = user_id);

create policy "Users can delete own push subscriptions"
  on public.push_subscriptions for delete
  using (auth.uid() = user_id);
