-- Atomic, per-account redemption for administrator-created promo codes.
create table if not exists public.game_admin_promo_redemptions (
  code text not null references public.game_admin_promos(code) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (code, user_id)
);
alter table public.game_admin_promo_redemptions enable row level security;
revoke all on public.game_admin_promo_redemptions from anon, authenticated;
grant select, insert on public.game_admin_promo_redemptions to service_role;
grant select, update on public.game_admin_promos to service_role;

create or replace function public.hltv_redeem_promo(p_code text, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.game_admin_promos%rowtype;
begin
  select * into p from public.game_admin_promos where code = lower(trim(p_code)) for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Промокод не существует');
  end if;
  if not p.is_active or (p.activation_limit > 0 and p.activations >= p.activation_limit) then
    return jsonb_build_object('ok', false, 'error', 'Промокод закончился');
  end if;
  if exists (select 1 from public.game_admin_promo_redemptions where code=p.code and user_id=p_user_id) then
    return jsonb_build_object('ok', false, 'error', 'Этот промокод уже использован');
  end if;
  insert into public.game_admin_promo_redemptions(code,user_id) values(p.code,p_user_id);
  update public.game_admin_promos set activations=activations+1 where code=p.code;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.hltv_redeem_promo(text,uuid) from public, anon, authenticated;
grant execute on function public.hltv_redeem_promo(text,uuid) to service_role;
