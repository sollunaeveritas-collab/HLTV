-- HLTV Clicker Online: accounts and profile bootstrap
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists profiles_nickname_lower_uidx on public.profiles (lower(nickname));

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.admin_users enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Client cannot read or grant admin roles. Admin membership is checked by service-role Edge Functions.
revoke all on public.admin_users from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (nickname) on public.profiles to authenticated;

create or replace function public.hltv_handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare n text;
begin
  n := coalesce(new.raw_user_meta_data->>'nickname', split_part(new.email, '@', 1));
  if n !~ '^[A-Za-z0-9_]{3,20}$' then
    raise exception 'Invalid nickname';
  end if;
  insert into public.profiles(id, nickname) values(new.id, n)
  on conflict (id) do update set nickname = excluded.nickname;
  return new;
end;
$$;

drop trigger if exists on_hltv_auth_user_created on auth.users;
create trigger on_hltv_auth_user_created
  after insert on auth.users
  for each row execute procedure public.hltv_handle_new_user();

create or replace function public.complete_hltv_password_change()
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  update public.profiles set must_change_password = false, updated_at = now()
  where id = auth.uid();
  if not found then raise exception 'Profile not found'; end if;
end;
$$;
revoke all on function public.complete_hltv_password_change() from public;
grant execute on function public.complete_hltv_password_change() to authenticated;
