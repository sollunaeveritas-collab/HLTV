import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function temporaryPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  const token = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `Hltv-${token}!`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Unauthorized' }, 401);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const callerClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: callerData, error: callerError } = await callerClient.auth.getUser();
  if (callerError || !callerData.user) return json({ error: 'Unauthorized' }, 401);

  const adminClient = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: role, error: roleError } = await adminClient
    .from('admin_users').select('user_id').eq('user_id', callerData.user.id).maybeSingle();
  if (roleError || !role) return json({ error: 'Forbidden' }, 403);

  let nickname = '';
  try { nickname = String((await req.json()).nickname || '').trim(); }
  catch { return json({ error: 'Invalid JSON' }, 400); }
  if (!/^[A-Za-z0-9_]{3,20}$/.test(nickname)) return json({ error: 'Invalid nickname' }, 400);

  const { data: profile, error: profileError } = await adminClient
    .from('profiles').select('id,nickname').ilike('nickname', nickname).maybeSingle();
  if (profileError || !profile) return json({ error: 'Player not found' }, 404);

  const tempPassword = temporaryPassword();
  const { error: updateError } = await adminClient.auth.admin.updateUserById(profile.id, { password: tempPassword });
  if (updateError) return json({ error: 'Could not reset password' }, 500);

  const { error: flagError } = await adminClient.from('profiles')
    .update({ must_change_password: true }).eq('id', profile.id);
  if (flagError) return json({ error: 'Password reset, but force-change flag failed' }, 500);

  // Пароль возвращается только авторизованному администратору в ответе и нигде не записывается.
  return json({ nickname: profile.nickname, temporaryPassword: tempPassword, mustChangePassword: true });
});
