import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
let BASE_TEAMS:any[] = [];
const QUESTS = [
  {id:'clicks',field:'clicks',goal:250,reward:600},
  {id:'earned',field:'earned',goal:10000,reward:1200},
  {id:'upgrades',field:'upgrades',goal:8,reward:1600},
  {id:'buys',field:'buys',goal:2,reward:2600},
];
const ACHIEVEMENTS:any[] = []; // Definitions and rules live in game_achievement_catalog.

const PROMOS:any = {
  hltv2026: {type:'coins',value:677,label:'677 монет'},
  kizaro: {type:'coins',value:3000,label:'3000 монет'},
  team: {type:'team',rarity:'epic',label:'Случайная эпическая команда'},
  mythic67: {type:'team',rarity:'mythic',label:'Случайная мифическая команда'},
  adminpanel67: {type:'admin',label:'Старый код доступа администратора'},
};
const today = () => new Date().toISOString().slice(0,10);
function defaultState() {
  return { coins:0, lifetimeEarned:0, lifetimeClicks:0, teams:{bubal:{level:1}}, active:'bubal', customTeams:[], deletedTeams:[], adminUnlocked:false, usedPromos:{}, dailyDate:today(), daily:{clicks:0,earned:0,upgrades:0,buys:0}, claimed:{}, achievements:{}, lastSeen:Date.now(), lastAccruedAt:Date.now(), lastClickAt:0 };
}
function allTeams(s:any) { const hidden=[...(s.deletedTeams||[]),...(s.hiddenTeamIds||[])]; return BASE_TEAMS.filter((t:any)=>!hidden.includes(t.id)).concat(s.customTeams||[]); }
function maxLevel(s:any) { return Math.max(0,...Object.values(s.teams||{}).map((x:any)=>Number(x.level)||0)); }
function mult(s:any,t:any) { return 1+0.25*((s.teams[t.id]?.level||1)-1); }
function autoIncome(s:any) { const t=activeTeam(s); return t?t.auto*mult(s,t):0; }
function hasRarity(s:any,r:string) { return allTeams(s).some((t:any)=>t.rarity===r&&!!s.teams[t.id]); }
function activeTeam(s:any) { return allTeams(s).find((t:any)=>t.id===s.active&&s.teams[t.id]); }
function upgradeCost(s:any,t:any) { return Math.ceil(Math.max(60,t.cost*0.35)*Math.pow(1.55,(s.teams[t.id].level||1)-1)); }
function dailyReset(s:any) { if(s.dailyDate!==today()) { s.dailyDate=today(); s.daily={clicks:0,earned:0,upgrades:0,buys:0}; s.claimed={}; } }
function accrue(s:any) {
  // Сначала обновляем суточный счётчик: офлайн-доход после смены даты
  // должен попадать в новый день, а не теряться при сбросе.
  dailyReset(s);
  const now=Date.now(); const last=Number(s.lastAccruedAt)||now;
  const seconds=Math.max(0,(now-last)/1000);
  const gain=autoIncome(s)*seconds;
  if(gain>0) { s.coins+=gain; s.lifetimeEarned+=gain; s.daily.earned+=gain; }
  s.lastAccruedAt=now; s.lastSeen=now;
  return gain;
}
function achievementValue(s:any, rule:string) {
  if(rule==='lifetimeClicks') return Number(s.lifetimeClicks)||0;
  if(rule==='lifetimeEarned') return Number(s.lifetimeEarned)||0;
  if(rule==='ownedTeams') return Object.keys(s.teams||{}).length;
  if(rule==='maxLevel') return maxLevel(s);
  if(rule==='autoIncome') return autoIncome(s);
  if(rule==='allTeams') return allTeams(s).every((t:any)=>!!s.teams[t.id])?1:0;
  if(rule.startsWith('rarity:')) return hasRarity(s,rule.slice(7))?1:0;
  return 0;
}
function grantAchievements(s:any, hiddenAchievementIds:string[] = [], catalog:any[] = []) {
  const earned=[];
  for(const a of catalog) {
    const key=String(a.achievement_key);
    if(hiddenAchievementIds.includes(key)) continue;
    if(!s.achievements[key] && achievementValue(s,String(a.rule))>=Number(a.goal)) {
      s.achievements[key]=true; const reward=Number(a.reward)||0; s.coins+=reward; s.lifetimeEarned+=reward; earned.push({id:key,reward});
    }
  }
  return earned;
}
function addTransaction(db:any,userId:string,type:string,amount:number,details:any={}) {
  return db.from('game_transactions').insert({user_id:userId,type,amount,details});
}

Deno.serve(async (req) => {
  if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
  if(req.method!=='POST') return json({error:'Method not allowed'},405);
  const auth=req.headers.get('Authorization')||'';
  const jwt=auth.startsWith('Bearer ')?auth.slice(7):'';
  if(!jwt) return json({error:'Unauthorized'},401);
  const url=Deno.env.get('SUPABASE_URL');
  const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if(!url||!service) return json({error:'Server secrets are not configured'},500);
  const db=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:userData,error:userError}=await db.auth.getUser(jwt);
  const user=userData.user;
  if(userError||!user) return json({error:'Unauthorized'},401);
  const {data:profile,error:profileError}=await db.from('profiles').select('nickname,must_change_password').eq('id',user.id).single();
  if(profileError||!profile) return json({error:'Profile not found'},404);
  if(profile.must_change_password) return json({error:'Сначала установи новый пароль.'},403);
  const {data:adminRow}=await db.from('admin_users').select('user_id').eq('user_id',user.id).maybeSingle();
  const isAdmin=!!adminRow;
  let body:any={};
  try { body=await req.json(); } catch { return json({error:'Invalid JSON'},400); }
  const action=String(body.action||'');
  if(action==='chat_list') {
    const before=String(body.before||'');
    let query=db.from('game_chat_messages').select('id,user_id,nickname,message,created_at').order('created_at',{ascending:false}).limit(100);
    if(before) query=query.lt('created_at',before);
    const {data,error}=await query;
    if(error) return json({error:'Не удалось загрузить сообщения чата'},500);
    const messages=(data||[]).reverse();
    let mutedUsers:any[]=[];
    if(isAdmin && messages.length) {
      const ids=[...new Set(messages.map((m:any)=>m.user_id))];
      const {data:mutes}=await db.from('game_chat_mutes').select('user_id,muted_until,reason').in('user_id',ids);
      mutedUsers=mutes||[];
    }
    return json({messages,mutedUsers,isAdmin});
  }
  if(action==='chat_send') {
    const {data:mute}=await db.from('game_chat_mutes').select('muted_until,reason').eq('user_id',user.id).maybeSingle();
    if(mute && (!mute.muted_until || new Date(mute.muted_until).getTime()>Date.now())) {
      const until= mute.muted_until ? new Date(mute.muted_until).toLocaleString('ru-RU') : 'бессрочно';
      return json({error:`Ты не можешь писать в чат. Мут до: ${until}${mute.reason?' · Причина: '+mute.reason:''}`},403);
    }
    if(mute?.muted_until && new Date(mute.muted_until).getTime()<=Date.now()) await db.from('game_chat_mutes').delete().eq('user_id',user.id);
    const message=String(body.message||'').trim();
    if(!message) return json({error:'Напиши сообщение'},400);
    if(message.length>500) return json({error:'Сообщение не должно превышать 500 символов'},400);
    const {data:last}=await db.from('game_chat_messages').select('created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(1).maybeSingle();
    if(last && Date.now()-new Date(last.created_at).getTime()<1500) return json({error:'Не отправляй сообщения так быстро'},429);
    const {data:created,error}=await db.from('game_chat_messages').insert({user_id:user.id,nickname:String(profile.nickname||'Игрок').slice(0,20),message}).select('id,user_id,nickname,message,created_at').single();
    if(error) return json({error:'Не удалось отправить сообщение'},500);
    return json({message:created});
  }
  if(action==='admin_chat_delete') {
    if(!isAdmin) return json({error:'Недостаточно прав'},403);
    const id=Number(body.id);
    if(!Number.isSafeInteger(id)||id<=0) return json({error:'Некорректное сообщение'},400);
    const {error}=await db.from('game_chat_messages').delete().eq('id',id);
    if(error) return json({error:'Не удалось удалить сообщение'},500);
    return json({ok:true,message:'Сообщение удалено'});
  }
  if(action==='admin_chat_mute') {
    if(!isAdmin) return json({error:'Недостаточно прав'},403);
    const target=String(body.user_id||'');
    const minutes=Number(body.minutes);
    const reason=String(body.reason||'').trim().slice(0,200);
    if(!target || target===user.id) return json({error:'Нельзя выдать мут этому игроку'},400);
    if(minutes===0) {
      const {error}=await db.from('game_chat_mutes').delete().eq('user_id',target);
      if(error) return json({error:'Не удалось снять мут'},500);
      return json({ok:true,message:'Мут снят'});
    }
    if(![10,60,1440,10080,-1].includes(minutes)) return json({error:'Выбери срок мута из списка'},400);
    const muted_until=minutes===-1?null:new Date(Date.now()+minutes*60000).toISOString();
    const {error}=await db.from('game_chat_mutes').upsert({user_id:target,muted_until,reason,muted_by:user.id,created_at:new Date().toISOString()},{onConflict:'user_id'});
    if(error) return json({error:'Не удалось выдать мут'},500);
    return json({ok:true,message:minutes===-1?'Выдан бессрочный мут':'Мут выдан'});
  }
  if(action==='leaderboard') {
    const {data:states,error}=await db.from('game_states').select('user_id,state').order('updated_at',{ascending:false}).limit(500);
    if(error) return json({error:error.message},500);
    const ids=(states||[]).map((x:any)=>x.user_id);
    const {data:profiles,error:pe}=await db.from('profiles').select('id,nickname').in('id',ids.length?ids:['00000000-0000-0000-0000-000000000000']);
    if(pe) return json({error:pe.message},500);
    const names=new Map((profiles||[]).map((x:any)=>[x.id,x.nickname]));
    const rows=(states||[]).map((x:any)=>({nickname:names.get(x.user_id)||'Игрок',coins:Number(x.state?.coins)||0})).sort((a:any,b:any)=>b.coins-a.coins).slice(0,10);
    return json({leaderboard:rows});
  }
  if(action==='admin_players') {
    if(!isAdmin) return json({error:'Недостаточно прав'},403);
    const {data:profiles,error:pe}=await db.from('profiles').select('id,nickname,created_at').order('created_at',{ascending:false}).limit(500);
    if(pe) return json({error:pe.message},500);
    const ids=(profiles||[]).map((x:any)=>x.id);
    const {data:states,error:se}=await db.from('game_states').select('user_id,state').in('user_id',ids.length?ids:['00000000-0000-0000-0000-000000000000']);
    if(se) return json({error:se.message},500);
    const balances=new Map((states||[]).map((x:any)=>[x.user_id,Number(x.state?.coins)||0]));
    return json({players:(profiles||[]).map((x:any)=>({nickname:x.nickname,coins:balances.get(x.id)||0,created_at:x.created_at}))});
  }
  if(action==='admin_list_content') {
    if(!isAdmin) return json({error:'Недостаточно прав'},403);
    const kind=String(body.kind||'');
    if(kind==='achievements') {
      const [{data:hiddenRows,error:he},{data:builtRows,error:be},{data:custom,error:ce}]=await Promise.all([
        db.from('game_admin_hidden_achievements').select('achievement_key'),
        db.from('game_achievement_catalog').select('achievement_key,title,description').eq('is_active',true).order('created_at'),
        db.from('game_admin_achievements').select('id,title,description,field,goal,reward').eq('is_active',true).order('id')
      ]);
      if(he||be||ce) return json({error:'Не удалось загрузить достижения'},500);
      const hiddenIds=new Set((hiddenRows||[]).map((x:any)=>x.achievement_key));
      const builtinAchievements=(builtRows||[]).filter((a:any)=>!hiddenIds.has(String(a.achievement_key))).map((a:any)=>({key:String(a.achievement_key),title:a.title,description:a.description,source:'builtin'}));
      const added=(custom||[]).map((a:any)=>({key:String(a.id),title:a.title,description:a.description,source:'custom'}));
      return json({items:[...builtinAchievements,...added]});
    }
    if(kind==='teams') {
      const [{data:hiddenRows,error:he},{data:custom,error:ce}]=await Promise.all([
        db.from('game_admin_hidden_teams').select('team_id'),
        db.from('game_catalog_teams').select('id,tag,name,rarity,cost,click,auto,image_url').eq('is_active',true).order('created_at')
      ]);
      if(he||ce) return json({error:'Не удалось загрузить команды'},500);
      const hiddenIds=new Set((hiddenRows||[]).map((x:any)=>x.team_id));
      return json({items:(custom||[]).filter((t:any)=>!hiddenIds.has(t.id))});
    }
    if(kind==='promos') {
      const {data,error}=await db.from('game_admin_promos').select('code,reward,reward_type,team_rarity,activation_limit,activations').order('created_at',{ascending:false});
      if(error)return json({error:'Не удалось загрузить промокоды'},500);return json({items:data||[]});
    }
    if(kind==='quests') {
      const {data,error}=await db.from('game_admin_quests').select('id,title,description,goal,reward').eq('is_active',true).order('id');
      if(error)return json({error:'Не удалось загрузить задания'},500);return json({items:data||[]});
    }
    return json({error:'Неизвестный раздел'},400);
  }
  if(action==='admin_delete_achievement') {
    if(!isAdmin) return json({error:'Недостаточно прав'},403);
    const key=String(body.key||''),source=String(body.source||'');
    if(!key||!['builtin','custom'].includes(source))return json({error:'Достижение не найдено'},400);
    if(source==='builtin') {
      const {data:exists}=await db.from('game_achievement_catalog').select('achievement_key').eq('achievement_key',key).maybeSingle(); if(!exists)return json({error:'Достижение не найдено'},404);
      const {error}=await db.from('game_admin_hidden_achievements').upsert({achievement_key:key,hidden_by:user.id});
      if(error)return json({error:'Не удалось удалить достижение'},500);
    } else {
      const {error}=await db.from('game_admin_achievements').update({is_active:false}).eq('id',Number(key));
      if(error)return json({error:'Не удалось удалить достижение'},500);
    }
    return json({message:'Достижение удалено'});
  }
  if(action==='admin_create_promo'||action==='admin_create_achievement'||action==='admin_create_quest') {
    if(!isAdmin) return json({error:'Недостаточно прав'},403);
    if(action==='admin_create_promo') {
      const code=String(body.code||'').trim().toLowerCase(), type=String(body.type||'coins'), reward=type==='coins'?Number(body.reward):0, rarity=String(body.teamRarity||'');
      const limit=Math.max(0,Math.floor(Number(body.limit)||0));
      if(!/^[a-z0-9_-]{3,32}$/.test(code)||!['coins','team'].includes(type)||(type==='coins'&&(!Number.isFinite(reward)||reward<=0))||(type==='team'&&!['common','rare','epic','legendary','mythic'].includes(rarity))) return json({error:'Проверь промокод и награду'},400);
      const {error:e}=await db.from('game_admin_promos').insert({code,reward,reward_type:type,team_rarity:type==='team'?rarity:null,activation_limit:limit});
      if(e) return json({error:e.message},400);
      return json({message:'Промокод создан: '+code});
    }
    if(action==='admin_create_achievement') {
      const title=String(body.title||'').trim().slice(0,60),description=String(body.description||'').trim().slice(0,160),field=String(body.field||''),goal=Math.floor(Number(body.goal)),reward=Math.max(0,Number(body.reward)||0);
      if(!title||!description||!['clicks','earned','upgrades','buys'].includes(field)||!Number.isFinite(goal)||goal<1) return json({error:'Заполни название, описание и условие'},400);
      const {error:e}=await db.from('game_admin_achievements').insert({title,description,field,goal,reward});
      if(e) return json({error:e.message},400);
      return json({message:'Достижение добавлено'});
    }
    const title=String(body.title||'').trim().slice(0,60),description=String(body.description||'').trim().slice(0,160),field=String(body.field||''),goal=Math.floor(Number(body.goal)),reward=Math.max(0,Number(body.reward)||0);
    if(!title||!description||!['clicks','earned','upgrades','buys'].includes(field)||!Number.isFinite(goal)||goal<1) return json({error:'Проверь параметры задания'},400);
    const {error:e}=await db.from('game_admin_quests').insert({title,description,field,goal,reward});
    if(e) return json({error:e.message},400);
    return json({message:'Ежедневное задание добавлено'});
  }
  const [{data:hiddenTeamRows,error:hiddenTeamError},{data:hiddenAchievementRows,error:hiddenAchievementError}]=await Promise.all([
    db.from('game_admin_hidden_teams').select('team_id'),
    db.from('game_admin_hidden_achievements').select('achievement_key')
  ]);
  if(hiddenTeamError||hiddenAchievementError)return json({error:'Не удалось загрузить настройки каталога'},500);
  const hiddenTeamIds=(hiddenTeamRows||[]).map((x:any)=>x.team_id);
  const hiddenAchievementIds=(hiddenAchievementRows||[]).map((x:any)=>x.achievement_key);
  const {data:achievementCatalog,error:achievementCatalogError}=await db.from('game_achievement_catalog').select('achievement_key,title,description,reward,icon,rule,goal').eq('is_active',true).order('created_at');
  if(achievementCatalogError)return json({error:'Не удалось загрузить каталог достижений'},500);
  const {data:row,error:stateError}=await db.from('game_states').select('state,updated_at').eq('user_id',user.id).maybeSingle();
  if(stateError) return json({error:stateError.message},500);
  let s:any=row?.state||defaultState();
  s=Object.assign(defaultState(),s);
  s.daily=Object.assign({clicks:0,earned:0,upgrades:0,buys:0},s.daily||{});
  s.teams=s.teams||{bubal:{level:1}}; s.customTeams=Array.isArray(s.customTeams)?s.customTeams:[]; s.deletedTeams=Array.isArray(s.deletedTeams)?s.deletedTeams:[]; s.hiddenTeamIds=hiddenTeamIds; s.hiddenAchievementIds=hiddenAchievementIds;
  s.usedPromos=s.usedPromos||{}; s.claimed=s.claimed||{}; s.achievements=s.achievements||{};
  // Custom teams are a shared server catalog, not a private copy in the admin's save.
  const {data:catalogRows,error:catalogError}=await db.from('game_catalog_teams').select('id,tag,name,rarity,cost,click,auto,image_url').eq('is_active',true).order('created_at',{ascending:true});
  if(catalogError) return json({error:'Не удалось загрузить каталог команд: '+catalogError.message},500);
  s.customTeams=(catalogRows||[]).map((t:any)=>({id:t.id,tag:t.tag,name:t.name,rarity:t.rarity,cost:Number(t.cost),click:Number(t.click),auto:Number(t.auto),image_url:t.image_url||null}));
  for(const hiddenId of hiddenTeamIds) delete s.teams[hiddenId];
  if(!allTeams(s).some((t:any)=>t.id===s.active&&s.teams[t.id])) { const fallback=allTeams(s).find((t:any)=>s.teams[t.id])||allTeams(s)[0]; if(fallback)s.active=fallback.id; }
  s.adminUnlocked=isAdmin;
  const [{data:customAchievementRows,error:caError},{data:customQuestRows,error:cqError}]=await Promise.all([
    db.from('game_admin_achievements').select('id,title,description,field,goal,reward,is_active').eq('is_active',true).order('id'),
    db.from('game_admin_quests').select('id,title,description,field,goal,reward,is_active').eq('is_active',true).order('id')
  ]);
  if(caError||cqError) return json({error:'Не удалось загрузить достижения и задания: '+(caError?.message||cqError?.message)},500);
  const customAchievements=(customAchievementRows||[]).map((a:any)=>({...a,goal:Number(a.goal),reward:Number(a.reward)}));
  const customQuests=(customQuestRows||[]).map((q:any)=>({...q,goal:Number(q.goal),reward:Number(q.reward)}));
  s.customAchievementClaims=s.customAchievementClaims||{}; s.customQuestClaims=s.customQuestClaims||{};
  const offlineGain=accrue(s);
  let message=''; let transaction:any=null; let acceptedClicks:number|undefined=undefined;
  const team=(id:string)=>allTeams(s).find((t:any)=>t.id===id);
  if(action==='get_state') { /* state accrued above */ }
  else if(action==='click_batch') {
    // Серверный token bucket: максимум 35 кликов/с на аккаунт,
    // независимо от клиента и количества устройств.
    const requested=Math.max(1,Math.min(35,Math.floor(Number(body.count)||1)));
    const now=Date.now();
    const tokenAt=Number(s.clickTokenAt)||now;
    const storedTokens=Number.isFinite(Number(s.clickTokens))?Number(s.clickTokens):35;
    const available=Math.min(35,Math.max(0,storedTokens+Math.max(0,now-tokenAt)*35/1000));
    const accepted=Math.min(requested,Math.floor(available+1e-8));
    acceptedClicks=accepted;
    s.clickTokens=available-accepted;
    s.clickTokenAt=now;
    if(accepted>0) {
      const t=activeTeam(s); if(!t) return json({error:'Нет активной команды'},400);
      const gain=t.click*mult(s,t)*accepted;
      s.coins+=gain; s.lifetimeEarned+=gain; s.daily.earned+=gain; s.lifetimeClicks+=accepted; s.daily.clicks+=accepted; s.lastClickAt=now;
      transaction={type:'click',amount:gain,details:{accepted_clicks:accepted}};
    } else {
      message='Достигнут лимит 35 кликов в секунду';
    }
  }
  else if(action==='buy_team') {
    const id=String(body.id||''); const t=team(id);
    if(!t) return json({error:'Команда не найдена'},404);
    if(s.teams[id]) return json({error:'Команда уже куплена'},409);
    if(s.coins<t.cost) return json({error:'Недостаточно монет'},400);
    s.coins-=t.cost; s.teams[id]={level:1}; s.daily.buys++; s.active=id;
    transaction={type:'buy_team',amount:-t.cost,details:{team_id:id,team_name:t.name}};
    message='Подписана команда: '+t.name;
  }
  else if(action==='upgrade_team') {
    const id=String(body.id||''); const t=team(id);
    if(!t||!s.teams[id]) return json({error:'Команда не найдена в коллекции'},404);
    const cost=upgradeCost(s,t); if(s.coins<cost) return json({error:'Недостаточно монет'},400);
    s.coins-=cost; s.teams[id].level++; s.daily.upgrades++;
    transaction={type:'upgrade_team',amount:-cost,details:{team_id:id,level:s.teams[id].level}};
    message=t.name+' → уровень '+s.teams[id].level;
  }
  else if(action==='select_team') { const id=String(body.id||''); if(!s.teams[id]||!team(id)) return json({error:'Команда не принадлежит игроку'},400); s.active=id; }
  else if(action==='claim_quest') {
    const id=String(body.id||'');
    const customId=id.startsWith('custom_')?Number(id.slice(7)):null;
    const q=customId!==null?customQuests.find((x:any)=>x.id===customId):QUESTS.find(x=>x.id===id);
    if(!q) return json({error:'Задание не найдено'},404);
    const claimKey=customId!==null?'custom_'+customId:id;
    if(s.claimed[claimKey]||s.customQuestClaims[claimKey]) return json({error:'Награда уже получена'},409);
    if(Number(s.daily[q.field]||0)<q.goal) return json({error:'Задание ещё не выполнено'},400);
    const reward=Math.floor(Number(q.reward)||0);
    if(customId!==null)s.customQuestClaims[claimKey]=s.dailyDate; else s.claimed[id]=true;
    s.coins+=reward; s.lifetimeEarned+=reward;
    transaction={type:'quest_reward',amount:reward,details:{quest_id:claimKey}}; message='Награда получена: +'+reward+' монет';
  }
  else if(action==='activate_promo') {
    const code=String(body.code||'').trim().toLowerCase();
    let p=PROMOS[code];
    if(!p) {
      const {data:customPromo,error:promoError}=await db.from('game_admin_promos').select('code,reward,reward_type,team_rarity,activation_limit,activations,is_active').eq('code',code).maybeSingle();
      if(promoError) return json({error:'Не удалось проверить промокод'},500);
      if(!customPromo) return json({error:'Промокод не существует'},200);
      if(!customPromo.is_active) return json({error:'Промокод не активен'},200);
      if(customPromo.activation_limit>0 && customPromo.activations>=customPromo.activation_limit) {
        return json({error:'У промокода закончились активации'},200);
      }
      const {data:redeemed,error:redeemError}=await db.rpc('hltv_redeem_promo',{p_code:code,p_user_id:user.id});
      if(redeemError) return json({error:'Не удалось активировать промокод'},500);
      if(!redeemed?.ok) {
        const redeemMessage=String(redeemed?.error||'');
        if(/не существует/i.test(redeemMessage)) return json({error:'Промокод не существует'},200);
        if(/законч|активац|лимит/i.test(redeemMessage)) return json({error:'У промокода закончились активации'},200);
        if(/уже использован/i.test(redeemMessage)) return json({error:'Этот промокод уже использован'},200);
        return json({error:'Не удалось активировать промокод'},500);
      }
      p=redeemed.reward_type==='team'?{type:'team',rarity:redeemed.team_rarity,label:'Случайная команда',custom:true}:{type:'coins',value:Number(redeemed.reward),label:`${redeemed.reward} монет`,custom:true};
    }
    if(!p) return json({error:'Промокод не существует'},200);
    if(s.usedPromos[code]) return json({error:'Этот промокод уже использован'},200);
    s.usedPromos[code]=true;
    if(p.type==='coins') { s.coins+=p.value; s.lifetimeEarned+=p.value; transaction={type:'promo',amount:p.value,details:{code}}; message='Промокод активирован! +'+p.value+' монет'; }
    else if(p.type==='team') {
      const available=allTeams(s).filter((t:any)=>t.rarity===p.rarity&&!s.teams[t.id]);
      if(available.length) { const t=available[Math.floor(Math.random()*available.length)]; s.teams[t.id]={level:1}; s.active=t.id; message='Получена команда: '+t.name; transaction={type:'promo_team',amount:0,details:{code,team_id:t.id}}; }
      else { const reward=p.rarity==='epic'?5000000:50000000; s.coins+=reward; s.lifetimeEarned+=reward; message='Все команды этой редкости собраны. Начислено '+reward+' монет'; transaction={type:'promo',amount:reward,details:{code}}; }
    } else if(p.type==='admin') { message=isAdmin?'Админ-доступ уже активен.':'Этот старый код больше не выдаёт права администратора.'; }
  }
  else if(action==='admin_give_coins') {
    if(!isAdmin) return json({error:'Недостаточно прав'},403);
    const amount=Number(body.amount); if(!Number.isFinite(amount)||amount<=0||amount>1e15) return json({error:'Некорректная сумма'},400);
    s.coins+=amount; s.lifetimeEarned+=amount; transaction={type:'admin_credit',amount,details:{by:user.id}}; message='Начислено '+amount+' монет';
  }
  else if(action==='admin_set_team_image') {
    if(!isAdmin) return json({error:'Недостаточно прав'},403);
    const id=String(body.id||''), raw=String(body.imageBase64||'');
    const match=raw.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
    if(!id||!match) return json({error:'Выбери PNG, JPG или WebP изображение'},400);
    const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
    if(bytes.length>2*1024*1024) return json({error:'Изображение должно быть не больше 2 МБ'},400);
    const ext=match[1]==='image/png'?'png':match[1]==='image/webp'?'webp':'jpg';
    const {data:existing,error:lookupError}=await db.from('game_catalog_teams').select('id').eq('id',id).maybeSingle();
    if(lookupError||!existing) return json({error:'Команда не найдена в каталоге'},404);
    const {error:uploadError}=await db.storage.from('team-avatars').upload(id+'.'+ext,bytes,{contentType:match[1],upsert:true});
    if(uploadError) return json({error:'Не удалось загрузить изображение: '+uploadError.message},500);
    const image_url=db.storage.from('team-avatars').getPublicUrl(id+'.'+ext).data.publicUrl;
    const {error:updateError}=await db.from('game_catalog_teams').update({image_url,updated_at:new Date().toISOString()}).eq('id',id);
    if(updateError) return json({error:'Не удалось сохранить изображение команды'},500);
    return json({message:'Аватар команды обновлён',image_url});
  }
  else if(action==='admin_add_team') {
    if(!isAdmin) return json({error:'Недостаточно прав'},403);
    const tag=String(body.tag||'').trim().slice(0,6), name=String(body.name||'').trim().slice(0,60), rarity=String(body.rarity||'common');
    const cost=Math.max(0,Number(body.cost)||0), click=Math.max(0,Number(body.click)||0), auto=Math.max(0,Number(body.auto)||0);
    if(!tag||!name||!['common','rare','epic','legendary','mythic'].includes(rarity)||(!click&&!auto)||cost>1e15||click>1e15||auto>1e15) return json({error:'Проверь данные команды'},400);
    const id='team_'+crypto.randomUUID().replaceAll('-','').slice(0,20);
    let image_url:string|null=null;
    if(body.imageBase64){
      const raw=String(body.imageBase64); const match=raw.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
      if(!match) return json({error:'Изображение должно быть PNG, JPG или WebP'},400);
      const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
      if(bytes.length>2*1024*1024) return json({error:'Изображение должно быть не больше 2 МБ'},400);
      const ext=match[1]==='image/png'?'png':match[1]==='image/webp'?'webp':'jpg';
      const {error:uploadError}=await db.storage.from('team-avatars').upload(id+'.'+ext,bytes,{contentType:match[1],upsert:true});
      if(uploadError) return json({error:'Не удалось загрузить изображение команды: '+uploadError.message},500);
      image_url=db.storage.from('team-avatars').getPublicUrl(id+'.'+ext).data.publicUrl;
    }
    const {error:insertError}=await db.from('game_catalog_teams').insert({id,tag,name,rarity,cost,click,auto,image_url,created_by:user.id});
    if(insertError) return json({error:'Не удалось добавить команду: '+insertError.message},500);
    s.customTeams.push({id,tag,name,rarity,cost,click,auto,image_url}); message='Команда добавлена для всех игроков: '+name;
  }
  else if(action==='admin_delete_team') {
    if(!isAdmin) return json({error:'Недостаточно прав'},403);
    const id=String(body.id||''); if(allTeams(s).length<=1) return json({error:'Нельзя удалить последнюю команду'},400);
    if(!team(id)) return json({error:'Команда не найдена'},404);
    if(s.customTeams.some((x:any)=>x.id===id)) {
      const {error:deleteError}=await db.from('game_catalog_teams').update({is_active:false,updated_at:new Date().toISOString()}).eq('id',id);
      if(deleteError) return json({error:'Не удалось отключить команду'},500);
      s.customTeams=s.customTeams.filter((x:any)=>x.id!==id);
    } else {
      const {error:hideError}=await db.from('game_admin_hidden_teams').upsert({team_id:id,hidden_by:user.id});
      if(hideError)return json({error:'Не удалось удалить команду'},500);
      if(!s.deletedTeams.includes(id))s.deletedTeams.push(id);
    }
    delete s.teams[id]; if(s.active===id) s.active=(allTeams(s).find((x:any)=>s.teams[x.id])||allTeams(s)[0]).id; message='Команда удалена для всех игроков';
  }
  else if(action==='reset_progress') { s=defaultState(); s.adminUnlocked=isAdmin; message='Прогресс сброшен'; }
  else return json({error:'Unknown action'},400);

  // Проверяем достижения после любого серверного действия, включая офлайн-доход
  // и административное начисление. Флаг в состоянии защищает от повторной награды.
  const newlyEarned=grantAchievements(s,hiddenAchievementIds,achievementCatalog||[]);
  const newlyEarnedCustom:any[]=[];
  for(const a of customAchievements){
    const key=String(a.id);
    const current=Number(a.field==='clicks'?s.lifetimeClicks:a.field==='earned'?s.lifetimeEarned:s.daily?.[a.field]||0);
    if(!s.customAchievementClaims[key] && current>=a.goal){
      s.customAchievementClaims[key]=true;
      const reward=Math.max(0,Number(a.reward)||0);
      if(reward){s.coins+=reward;s.lifetimeEarned+=reward;}
      newlyEarnedCustom.push({id:a.id,title:a.title,reward});
    }
  }
  delete s._lastAction;
  s.lastSeen=Date.now();
  // Optimistic concurrency: never overwrite a newer state from another device/request.
  const {data:saved,error:saveError}=await db.rpc('hltv_save_game_state',{
    p_user_id:user.id, p_state:s, p_expected_updated_at:row?.updated_at ?? null
  });
  if(saveError) return json({error:'Не удалось сохранить прогресс: '+saveError.message},500);
  if(saved!==true) return json({error:'Прогресс изменился в другом запросе. Обнови игру и повтори действие.'},409);
  if(transaction) { const {error:txError}=await addTransaction(db,user.id,transaction.type,transaction.amount,transaction.details); if(txError) console.error('transaction log error',txError.message); }
  if(offlineGain>0) { const {error:txError}=await addTransaction(db,user.id,'offline_income',offlineGain,{seconds:offlineGain/Math.max(1,autoIncome(s))}); if(txError) console.error('offline transaction log error',txError.message); }
  for(const a of newlyEarned) { const {error:txError}=await addTransaction(db,user.id,'achievement_reward',a.reward,{achievement_id:a.id}); if(txError) console.error('achievement transaction log error',txError.message); }
  for(const a of newlyEarnedCustom) { const {error:txError}=await addTransaction(db,user.id,'custom_achievement_reward',a.reward,{achievement_id:a.id,title:a.title}); if(txError) console.error('custom achievement transaction log error',txError.message); }
  let leaderboard:any[]=[];
  if(action==='get_state') {
    const {data:top}=await db.from('game_states').select('user_id,state').order('updated_at',{ascending:false}).limit(100);
    const ids=(top||[]).map((x:any)=>x.user_id);
    const {data:pn}=await db.from('profiles').select('id,nickname').in('id',ids.length?ids:['00000000-0000-0000-0000-000000000000']);
    const nm=new Map((pn||[]).map((x:any)=>[x.id,x.nickname]));
    leaderboard=(top||[]).map((x:any)=>({nickname:nm.get(x.user_id)||'Игрок',coins:Number(x.state?.coins)||0})).sort((a:any,b:any)=>b.coins-a.coins).slice(0,10);
  }
  const achievementProgress=customAchievements.map((a:any)=>({ ...a, progress:Number(a.field==='clicks'?s.lifetimeClicks:a.field==='earned'?s.lifetimeEarned:s.daily[a.field]||0), unlocked:!!s.customAchievementClaims[String(a.id)] }));
  const questProgress=customQuests.map((q:any)=>({ ...q, progress:Number(s.daily[q.field]||0), claimed:s.customQuestClaims['custom_'+q.id]===s.dailyDate }));
  const achievementCatalogProgress=(achievementCatalog||[]).filter((a:any)=>!hiddenAchievementIds.includes(String(a.achievement_key))).map((a:any)=>({...a,progress:achievementValue(s,String(a.rule)),unlocked:!!s.achievements[String(a.achievement_key)]}));
  return json({state:s,message,admin:isAdmin,acceptedClicks,earnedAchievements:[...newlyEarned,...newlyEarnedCustom],leaderboard,achievementCatalog:achievementCatalogProgress,customAchievements:achievementProgress,customQuests:questProgress});
});
