-- Prevent lost updates when the same account is active on multiple devices.
-- The Edge Function uses the service-role key and supplies the version it read.
create or replace function public.hltv_save_game_state(
  p_user_id uuid,
  p_state jsonb,
  p_expected_updated_at timestamptz default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare affected integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null or jsonb_typeof(p_state) <> 'object' then
    raise exception 'invalid game state';
  end if;

  if p_expected_updated_at is null then
    insert into public.game_states(user_id, state, updated_at)
    values (p_user_id, p_state, now())
    on conflict (user_id) do nothing;
    get diagnostics affected = row_count;
    return affected = 1;
  end if;

  update public.game_states
     set state = p_state, updated_at = now()
   where user_id = p_user_id
     and updated_at = p_expected_updated_at;
  get diagnostics affected = row_count;
  return affected = 1;
end;
$$;

revoke all on function public.hltv_save_game_state(uuid, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.hltv_save_game_state(uuid, jsonb, timestamptz) to service_role;
