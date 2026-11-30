-- Shared custom team catalog managed by admins and visible to every player.
create table if not exists public.game_catalog_teams (
  id text primary key,
  tag text not null check (char_length(tag) between 1 and 6),
  name text not null check (char_length(name) between 1 and 60),
  rarity text not null check (rarity in ('common','rare','epic','legendary','mythic')),
  cost numeric(30,2) not null default 0 check (cost >= 0),
  click numeric(30,2) not null default 0 check (click >= 0),
  auto numeric(30,2) not null default 0 check (auto >= 0),
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (click > 0 or auto > 0)
);
create index if not exists game_catalog_teams_active_created_idx
  on public.game_catalog_teams(is_active, created_at);
alter table public.game_catalog_teams enable row level security;
revoke all on public.game_catalog_teams from anon, authenticated;
grant all on public.game_catalog_teams to service_role;
