-- Dynamic admin content for HLTV Clicker Online
create table if not exists public.game_admin_promos (
  code text primary key check (code ~ '^[a-z0-9_-]{3,32}$'),
  reward numeric(30,2) not null check (reward > 0),
  activation_limit integer not null default 0 check (activation_limit >= 0),
  activations integer not null default 0 check (activations >= 0),
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.game_admin_achievements (
  id bigint generated always as identity primary key,
  title text not null,
  description text not null,
  field text not null check (field in ('clicks','earned','upgrades','buys')),
  goal numeric(30,2) not null check (goal > 0),
  reward numeric(30,2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.game_admin_quests (
  id bigint generated always as identity primary key,
  title text not null,
  description text not null,
  field text not null check (field in ('clicks','earned','upgrades','buys')),
  goal numeric(30,2) not null check (goal > 0),
  reward numeric(30,2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.game_admin_promos enable row level security;
alter table public.game_admin_achievements enable row level security;
alter table public.game_admin_quests enable row level security;
revoke all on public.game_admin_promos, public.game_admin_achievements, public.game_admin_quests from anon, authenticated;
grant select,insert,update on public.game_admin_promos to service_role;
grant select,insert,update on public.game_admin_achievements to service_role;
grant select,insert,update on public.game_admin_quests to service_role;
grant usage,select on sequence public.game_admin_achievements_id_seq, public.game_admin_quests_id_seq to service_role;
