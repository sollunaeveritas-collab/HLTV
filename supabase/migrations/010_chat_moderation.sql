-- Модерация общего чата: временные и бессрочные муты.
create table if not exists public.game_chat_mutes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  muted_until timestamptz,
  reason text not null default '' check (char_length(reason) <= 200),
  muted_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists game_chat_mutes_until_idx on public.game_chat_mutes(muted_until);
alter table public.game_chat_mutes enable row level security;
revoke all on public.game_chat_mutes from anon, authenticated;
grant all on public.game_chat_mutes to service_role;
