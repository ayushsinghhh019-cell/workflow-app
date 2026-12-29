-- Study Flow AI — Core Tables, Row Level Security (RLS), and Profile Trigger
-- Idempotent runbook: safe to run in Supabase SQL Editor to verify strict tenant isolation.

-- 1. User Profiles
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  onboarded boolean not null default false,
  xp integer not null default 0,
  level integer not null default 1,
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  last_study_date text,
  last_login_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

drop policy if exists "Users can view own profile" on public.user_profiles;
create policy "Users can view own profile"
  on public.user_profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.user_profiles;
create policy "Users can insert own profile"
  on public.user_profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.user_profiles;
create policy "Users can update own profile"
  on public.user_profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can delete own profile" on public.user_profiles;
create policy "Users can delete own profile"
  on public.user_profiles for delete
  using (auth.uid() = id);

-- Automatically provision user_profiles row on new auth.users signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (id, email, full_name, onboarded, created_at)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'Student'), '@', 1)),
    coalesce((new.raw_user_meta_data ->> 'onboarded')::boolean, false),
    now()
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Study Sessions
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  topic text default '',
  duration_minutes integer not null check (duration_minutes >= 0),
  session_type text not null default 'Focus',
  created_at timestamptz not null default now()
);

alter table public.study_sessions enable row level security;

drop policy if exists "Users manage own study_sessions" on public.study_sessions;
create policy "Users manage own study_sessions"
  on public.study_sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Planner Tasks
create table if not exists public.tasks (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  completed boolean not null default false,
  due_date text not null,
  created_at timestamptz not null default now()
);

alter table public.tasks enable row level security;

drop policy if exists "Users manage own tasks" on public.tasks;
create policy "Users manage own tasks"
  on public.tasks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Mistake Logs
create table if not exists public.mistake_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  chapter text not null,
  question_text text not null,
  correct_answer text default '',
  error_reason text not null,
  ai_takeaway text default '',
  solution_notes text default '',
  review_stage integer not null default 0,
  next_review_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.mistake_logs enable row level security;

drop policy if exists "Users manage own mistake_logs" on public.mistake_logs;
create policy "Users manage own mistake_logs"
  on public.mistake_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. Attendance Subjects
create table if not exists public.attendance_subjects (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_name text not null,
  classes_attended integer not null default 0,
  classes_conducted integer not null default 0,
  target_percentage integer not null default 75,
  created_at timestamptz not null default now()
);

alter table public.attendance_subjects enable row level security;

drop policy if exists "Users manage own attendance_subjects" on public.attendance_subjects;
create policy "Users manage own attendance_subjects"
  on public.attendance_subjects for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6. AI Chat Logs
create table if not exists public.ai_chat_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null default 'academic',
  user_message text not null,
  ai_response text not null,
  created_at timestamptz not null default now()
);

alter table public.ai_chat_logs enable row level security;

drop policy if exists "Users manage own ai_chat_logs" on public.ai_chat_logs;
create policy "Users manage own ai_chat_logs"
  on public.ai_chat_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 7. High-Scale Query Indexes (prevents full-table scans past 1,000+ active students)
create index if not exists idx_user_profiles_xp_streak
  on public.user_profiles(xp desc, current_streak desc);

create index if not exists idx_study_sessions_user_created
  on public.study_sessions(user_id, created_at desc);

create index if not exists idx_tasks_user_due
  on public.tasks(user_id, due_date, created_at asc);

create index if not exists idx_mistake_logs_user_created
  on public.mistake_logs(user_id, created_at desc);

create index if not exists idx_attendance_subjects_user_created
  on public.attendance_subjects(user_id, created_at asc);

create index if not exists idx_ai_chat_logs_user_created
  on public.ai_chat_logs(user_id, created_at desc);
