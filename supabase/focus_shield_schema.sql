-- Additive optional schema for Focus Shield detailed telemetry.
-- Existing Focus Shield sync also writes idempotently to `study_sessions` so the
-- web Dashboard and Analytics work immediately even before running this migration.

create table if not exists public.focus_shield_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  focus_session_id uuid not null,
  subject text not null,
  study_goal text default '',
  planned_duration_minutes integer not null check (planned_duration_minutes > 0),
  actual_duration_minutes integer not null check (actual_duration_minutes >= 0),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  completion_status text not null,
  session_settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_focus_shield_sessions_user_created
  on public.focus_shield_sessions(user_id, ended_at desc);

alter table public.focus_shield_sessions enable row level security;

create policy "Users can view own focus shield sessions"
  on public.focus_shield_sessions for select
  using (auth.uid() = user_id);

create policy "Users can insert own focus shield sessions"
  on public.focus_shield_sessions for insert
  with check (auth.uid() = user_id);

create policy "Users can update own focus shield sessions"
  on public.focus_shield_sessions for update
  using (auth.uid() = user_id);
