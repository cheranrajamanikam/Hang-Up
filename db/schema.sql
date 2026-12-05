-- HangUp Supabase Schema & Row Level Security (RLS)
-- Canonical database schema mirror (identical to supabase/schema.sql).
-- Stores text/transcripts and structured AI summaries ONLY (never audio or image files).

create extension if not exists "pgcrypto";

create table if not exists public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('call', 'message', 'screenshot')),
  title text not null,
  language text not null default 'en-IN',
  verdict text not null,
  risk_score integer not null check (risk_score >= 0 and risk_score <= 100),
  scam_type text not null,
  stage_reached text[] not null default '{}',
  transcript_or_text text not null,
  summary jsonb not null default '{}'::jsonb,
  actions jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists analyses_user_created_idx
  on public.analyses (user_id, created_at desc);

alter table public.analyses enable row level security;

create policy "Users can view own analyses"
  on public.analyses
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own analyses"
  on public.analyses
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own analyses"
  on public.analyses
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own analyses"
  on public.analyses
  for delete
  using (auth.uid() = user_id);
