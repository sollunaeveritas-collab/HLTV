-- HLTV Clicker Online: server-authoritative game state and transaction log
create table if not exists public.game_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.game_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  amount numeric not null default 0,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists game_transactions_user_created_idx
  on public.game_transactions(user_id, created_at desc);

alter table public.game_states enable row level security;
alter table public.game_transactions enable row level security;
-- All writes/reads to game state are performed by game-api using service_role.
revoke all on public.game_states from anon, authenticated;
revoke all on public.game_transactions from anon, authenticated;
