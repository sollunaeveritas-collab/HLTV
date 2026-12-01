-- Admin management: globally hide built-in achievements/teams and allow team promo rewards.
alter table public.game_admin_promos drop constraint if exists game_admin_promos_reward_check;
alter table public.game_admin_promos add column if not exists reward_type text not null default 'coins' check (reward_type in ('coins','team'));
alter table public.game_admin_promos add column if not exists team_rarity text;
alter table public.game_admin_promos add constraint game_admin_promos_reward_check check (reward >= 0);
alter table public.game_admin_promos add constraint game_admin_promos_team_rarity_check check (team_rarity is null or team_rarity in ('common','rare','epic','legendary','mythic'));

create table if not exists public.game_admin_hidden_achievements (
  achievement_key text primary key,
  hidden_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.game_admin_hidden_teams (
  team_id text primary key,
  hidden_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.game_admin_hidden_achievements enable row level security;
alter table public.game_admin_hidden_teams enable row level security;
revoke all on public.game_admin_hidden_achievements, public.game_admin_hidden_teams from anon, authenticated;
grant select,insert,delete on public.game_admin_hidden_achievements, public.game_admin_hidden_teams to service_role;

create or replace function public.hltv_redeem_promo(p_code text, p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.game_admin_promos%rowtype;
begin
  select * into p from public.game_admin_promos where code=lower(trim(p_code)) for update;
  if not found then return jsonb_build_object('ok',false,'error','Промокод не существует'); end if;
  if not p.is_active or (p.activation_limit>0 and p.activations>=p.activation_limit) then
    return jsonb_build_object('ok',false,'error','Промокод закончился');
  end if;
  if exists(select 1 from public.game_admin_promo_redemptions where code=p.code and user_id=p_user_id) then
    return jsonb_build_object('ok',false,'error','Этот промокод уже использован');
  end if;
  insert into public.game_admin_promo_redemptions(code,user_id) values(p.code,p_user_id);
  update public.game_admin_promos set activations=activations+1 where code=p.code;
  return jsonb_build_object('ok',true,'reward_type',p.reward_type,'reward',p.reward,'team_rarity',p.team_rarity);
end; $$;
revoke all on function public.hltv_redeem_promo(text,uuid) from public,anon,authenticated;
grant execute on function public.hltv_redeem_promo(text,uuid) to service_role;
