-- ============================================================
-- Grand Line Single Elimination Tournament — Supabase Schema
-- Paste into Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================

create table if not exists public.tournaments (
  id                text primary key,
  title             text not null default 'Grand Line Tekken Showdown',
  subtitle          text not null default 'Single Elimination Party Tournament',
  registration_open boolean not null default true,
  bracket_data      jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists public.tournament_players (
  id             uuid primary key default gen_random_uuid(),
  tournament_id  text not null default 'main' references public.tournaments(id) on delete cascade,
  name           text not null,
  tag            text,
  avatar         text not null default 'luffy',
  seed           integer not null default 1,
  created_at     timestamptz not null default now()
);

alter table public.tournaments enable row level security;
alter table public.tournament_players enable row level security;

create index if not exists idx_tournament_players_seed
  on public.tournament_players (tournament_id, seed asc, created_at asc);

