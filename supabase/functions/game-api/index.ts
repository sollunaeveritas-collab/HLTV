import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const BASE_TEAMS = [
  // common
  {id:'bubal',        tag:'BBL',  name:'BUBAL',                  rarity:'common',    cost:0,             click:1,            auto:0.1},
  {id:'magic',        tag:'MGC',  name:'magic',                  rarity:'common',    cost:100,           click:3,            auto:0.3},
  {id:'highlights',   tag:'HL',   name:'Highlights Gaming',      rarity:'common',    cost:600,           click:8,            auto:0.9},
  {id:'eclipse',      tag:'ECL',  name:'Eclipse Project',        rarity:'common',    cost:2500,          click:20,           auto:2.2},
  {id:'purple',       tag:'PD',   name:'Purple Division',        rarity:'common',    cost:9000,          click:50,           auto:5},
  {id:'clientmod',    tag:'CM',   name:'Client Mod',             rarity:'common',    cost:30000,         click:120,          auto:12},
  {id:'hvst',         tag:'HVST', name:'HVST Esports',           rarity:'common',    cost:90000,         click:280,          auto:28},
  {id:'godlike',      tag:'GL',   name:'GodLike',                rarity:'common',    cost:250000,        click:620,          auto:60},

  // rare
  {id:'academyfalcons', tag:'AF', name:'Academy Falcons',        rarity:'rare',      cost:650000,        click:1300,         auto:120},
  {id:'drx',          tag:'DRX',  name:'DRX TEAM',               rarity:'rare',      cost:1600000,       click:2800,         auto:250},
  {id:'evolution',    tag:'EVO',  name:'Evolution',              rarity:'rare',      cost:4000000,       click:6000,         auto:520},
  {id:'memento',      tag:'MEM',  name:'MEMENTO MORE',           rarity:'rare',      cost:9500000,       click:13000,        auto:1100},
  {id:'wildcard',     tag:'WC',   name:'WildCard | WC',          rarity:'rare',      cost:22000000,      click:28000,        auto:2300},
  {id:'imperial',     tag:'IMP',  name:'Imperial Esports',       rarity:'rare',      cost:50000000,      click:60000,        auto:4800},

  // epic
  {id:'parivision',   tag:'PAR',  name:'PARIVISION',             rarity:'epic',      cost:110000000,     click:130000,       auto:10000},
  {id:'aurora',       tag:'AUR',  name:'Aurora Gaming',          rarity:'epic',      cost:240000000,     click:280000,       auto:21000},
  {id:'heroic',       tag:'HER',  name:'Heroic Gaming',          rarity:'epic',      cost:520000000,     click:600000,       auto:44000},
  {id:'big',          tag:'BIG',  name:'BIG',                    rarity:'epic',      cost:1100000000,    click:1300000,      auto:92000},
  {id:'furia',        tag:'FUR',  name:'Furia',                  rarity:'epic',      cost:2400000000,    click:2800000,      auto:190000},

  // legendary
  {id:'virtuspro',    tag:'VP',   name:'VIRTUS PRO',             rarity:'legendary', cost:5200000000,    click:6000000,      auto:400000},
  {id:'astralis',     tag:'AST',  name:'Astralis',               rarity:'legendary', cost:11000000000,   click:13000000,     auto:850000},
  {id:'navi',         tag:'NAVI', name:'Navi',                   rarity:'legendary', cost:24000000000,   click:28000000,     auto:1800000},
  {id:'g2',           tag:'G2',   name:'G2 Esports',             rarity:'legendary', cost:52000000000,   click:60000000,     auto:3800000},
  {id:'vitality',     tag:'VIT',  name:'Vitality',               rarity:'legendary', cost:110000000000,  click:130000000,    auto:8000000},

  // mythic — самые редкие
  {id:'spirit',       tag:'SPR',  name:'Team Spirit',            rarity:'mythic',    cost:240000000000,  click:280000000,    auto:17000000},
  {id:'falcons',      tag:'FLC',  name:'Falcons',                rarity:'mythic',    cost:600000000000,  click:700000000,    auto:40000000}
];
const QUESTS = [
  {id:'clicks',field:'clicks',goal:250,reward:600},
  {id:'earned',field:'earned',goal:10000,reward:1200},
  {id:'upgrades',field:'upgrades',goal:8,reward:1600},
  {id:'buys',field:'buys',goal:2,reward:2600},
];
const ACHIEVEMENTS = [
  {id:'first',reward:50,check:(s:any)=>s.lifetimeClicks>=1},
  {id:'cl100',reward:200,check:(s:any)=>s.lifetimeClicks>=100},
  {id:'cl1k',reward:1200,check:(s:any)=>s.lifetimeClicks>=1000},
  {id:'cl10k',reward:12000,check:(s:any)=>s.lifetimeClicks>=10000},
  {id:'buy3',reward:600,check:(s:any)=>Object.keys(s.teams).length>=3},
  {id:'buy7',reward:6000,check:(s:any)=>Object.keys(s.teams).length>=7},
  {id:'buyall',reward:2000000,check:(s:any)=>allTeams(s).every((t:any)=>!!s.teams[t.id])},
  {id:'lvl5',reward:900,check:(s:any)=>maxLevel(s)>=5},
  {id:'lvl10',reward:6000,check:(s:any)=>maxLevel(s)>=10},
  {id:'lvl25',reward:150000,check:(s:any)=>maxLevel(s)>=25},
  {id:'earn1m',reward:25000,check:(s:any)=>s.lifetimeEarned>=1e6},
  {id:'earn1b',reward:6000000,check:(s:any)=>s.lifetimeEarned>=1e9},
  {id:'auto100',reward:6000,check:(s:any)=>autoIncome(s)>=100},
  {id:'auto10k',reward:250000,check:(s:any)=>autoIncome(s)>=10000},
  {id:'rare',reward:1200,check:(s:any)=>hasRarity(s,'rare')},
  {id:'epic',reward:12000,check:(s:any)=>hasRarity(s,'epic')},
  {id:'leg',reward:120000,check:(s:any)=>hasRarity(s,'legendary')},
  {id:'myth',reward:1200000,check:(s:any)=>hasRarity(s,'mythic')},
];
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
function allTeams(s:any) { return BASE_TEAMS.filter((t:any)=>!(s.deletedTeams||[]).includes(t.id)).concat(s.customTeams||[]); }
function maxLevel(s:any) { return Math.max(0,...Object.values(s.teams||{}).map((x:any)=>Number(x.level)||0)); }
function mult(s:any,t:any) { return 1+0.25*((s.teams[t.id]?.level||1)-1); }
function autoIncome(s:any) { return allTeams(s).reduce((sum:number,t:any)=>sum+(s.teams[t.id]?t.auto*mult(s,t):0),0); }
function hasRarity(s:any,r:string) { return allTeams(s).some((t:any)=>t.rarity===r&&!!s.teams[t.id]); }
function activeTeam(s:any) { return allTeams(s).find((t:any)=>t.id===s.active&&s.teams[t.id]); }
function upgradeCost(s:any,t:any) { return Math.ceil(Math.max(60,t.cost*0.35)*Math.pow(1.55,(s.teams[t.id].level||1)-1)); }
function dailyReset(s:any) { if(s.dailyDate!==today()) { s.dailyDate=today(); s.daily={clicks:0,earned:0,upgrades:0,buys:0}; s.claimed={}; } }
function accrue(s:any) {
  // Сначала обновляем суточный счётчик: офлайн-доход после смены даты
  // должен попадать в новый день, а не теряться при сбросе.
  dailyReset(s);
  const now=Date.now(); const last=Number(s.lastAccruedAt)||now;
  const seconds=Math.max(0,Math.min((now-last)/1000,8*3600));
  const gain=autoIncome(s)*seconds;
  if(gain>0) { s.coins+=gain; s.lifetimeEarned+=gain; s.daily.earned+=gain; }
  s.lastAccruedAt=now; s.lastSeen=now;
  return gain;
}
function grantAchievements(s:any) {
  const earned=[];
  for(const a of ACHIEVEMENTS) {
    if(!s.achievements[a.id] && a.check(s)) { s.achievements[a.id]=true; s.coins+=a.reward; s.lifetimeEarned+=a.reward; earned.push({id:a.id,reward:a.reward}); }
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
  if(action==='admin_create_promo'||action==='admin_create_achievement'||action==='admin_create_quest') {
    if(!isAdmin) return json({error:'Недостаточно прав'},403);
    if(action==='admin_create_promo') {
      const code=String(body.code||'').trim().toLowerCase(), reward=Number(body.reward), limit=Math.max(0,Math.floor(Number(body.limit)||0));
      if(!/^[a-z0-9_-]{3,32}$/.test(code)||!Number.isFinite(reward)||reward<=0) return json({error:'Проверь промокод и награду'},400);
      const {error:e}=await db.from('game_admin_promos').insert({code,reward,activation_limit:limit});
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
  const {data:row,error:stateError}=await db.from('game_states').select('state,updated_at').eq('user_id',user.id).maybeSingle();
  if(stateError) return json({error:stateError.message},500);
  let s:any=row?.state||defaultState();
  s=Object.assign(defaultState(),s);
  s.daily=Object.assign({clicks:0,earned:0,upgrades:0,buys:0},s.daily||{});
  s.teams=s.teams||{bubal:{level:1}}; s.customTeams=Array.isArray(s.customTeams)?s.customTeams:[]; s.deletedTeams=Array.isArray(s.deletedTeams)?s.deletedTeams:[];
  s.usedPromos=s.usedPromos||{}; s.claimed=s.claimed||{}; s.achievements=s.achievements||{};
  // Custom teams are a shared server catalog, not a private copy in the admin's save.
  const {data:catalogRows,error:catalogError}=await db.from('game_catalog_teams').select('id,tag,name,rarity,cost,click,auto').eq('is_active',true).order('created_at',{ascending:true});
  if(catalogError) return json({error:'Не удалось загрузить каталог команд: '+catalogError.message},500);
  s.customTeams=(catalogRows||[]).map((t:any)=>({id:t.id,tag:t.tag,name:t.name,rarity:t.rarity,cost:Number(t.cost),click:Number(t.click),auto:Number(t.auto)}));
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
  let message=''; let transaction:any=null;
  const team=(id:string)=>allTeams(s).find((t:any)=>t.id===id);
  if(action==='get_state') { /* state accrued above */ }
  else if(action==='click_batch') {
    const count=Math.max(1,Math.min(20,Math.floor(Number(body.count)||1)));
    const now=Date.now(); const elapsed=s.lastClickAt?Math.max(0,(now-s.lastClickAt)/1000):1;
    const allowed=Math.max(1,Math.min(20,Math.floor(elapsed*12)+1));
    const accepted=Math.min(count,allowed);
    const t=activeTeam(s); if(!t) return json({error:'Нет активной команды'},400);
    const gain=t.click*mult(s,t)*accepted;
    s.coins+=gain; s.lifetimeEarned+=gain; s.daily.earned+=gain; s.lifetimeClicks+=accepted; s.daily.clicks+=accepted; s.lastClickAt=now;
    message=accepted<count?'Часть кликов ограничена сервером.':'';
    transaction={type:'click',amount:gain,details:{accepted_clicks:accepted}};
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
    const reward=Math.floor(q.reward*(1+s.lifetimeEarned/150000));
    if(customId!==null)s.customQuestClaims[claimKey]=s.dailyDate; else s.claimed[id]=true;
    s.coins+=reward; s.lifetimeEarned+=reward;
    transaction={type:'quest_reward',amount:reward,details:{quest_id:claimKey}}; message='Награда получена: +'+reward+' монет';
  }
  else if(action==='activate_promo') {
    const code=String(body.code||'').trim().toLowerCase();
    let p=PROMOS[code];
    if(!p) {
      const {data:customPromo,error:promoError}=await db.from('game_admin_promos').select('code,reward,activation_limit,activations,is_active').eq('code',code).maybeSingle();
      if(promoError) return json({error:promoError.message},500);
      if(customPromo?.is_active && (!customPromo.activation_limit || customPromo.activations<customPromo.activation_limit)) {
        p={type:'coins',value:Number(customPromo.reward),label:`${customPromo.reward} монет`,custom:true};
        const {data:redeemed,error:redeemError}=await db.rpc('hltv_redeem_promo',{p_code:code,p_user_id:user.id});
        if(redeemError) return json({error:redeemError.message},500);
        if(!redeemed?.ok) return json({error:redeemed?.error||'Промокод уже использован или лимит исчерпан'},409);
      }
    }
    if(!p) return json({error:'Промокод не найден, отключён или закончились активации'},404);
    if(s.usedPromos[code]) return json({error:'Этот промокод уже использован'},409);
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
  else if(action==='admin_add_team') {
    if(!isAdmin) return json({error:'Недостаточно прав'},403);
    const tag=String(body.tag||'').trim().slice(0,6), name=String(body.name||'').trim().slice(0,60), rarity=String(body.rarity||'common');
    const cost=Math.max(0,Number(body.cost)||0), click=Math.max(0,Number(body.click)||0), auto=Math.max(0,Number(body.auto)||0);
    if(!tag||!name||!['common','rare','epic','legendary','mythic'].includes(rarity)||(!click&&!auto)||cost>1e15||click>1e15||auto>1e15) return json({error:'Проверь данные команды'},400);
    const id='custom_'+crypto.randomUUID().replaceAll('-','').slice(0,20);
    const {error:insertError}=await db.from('game_catalog_teams').insert({id,tag,name,rarity,cost,click,auto,created_by:user.id});
    if(insertError) return json({error:'Не удалось добавить команду: '+insertError.message},500);
    s.customTeams.push({id,tag,name,rarity,cost,click,auto}); message='Команда добавлена для всех игроков: '+name;
  }
  else if(action==='admin_delete_team') {
    if(!isAdmin) return json({error:'Недостаточно прав'},403);
    const id=String(body.id||''); if(allTeams(s).length<=1) return json({error:'Нельзя удалить последнюю команду'},400);
    if(!team(id)) return json({error:'Команда не найдена'},404);
    if(s.customTeams.some((x:any)=>x.id===id)) {
      const {error:deleteError}=await db.from('game_catalog_teams').update({is_active:false,updated_at:new Date().toISOString()}).eq('id',id);
      if(deleteError) return json({error:'Не удалось отключить команду: '+deleteError.message},500);
      s.customTeams=s.customTeams.filter((x:any)=>x.id!==id);
    } else if(!s.deletedTeams.includes(id)) s.deletedTeams.push(id);
    delete s.teams[id]; if(s.active===id) s.active=(allTeams(s).find((x:any)=>s.teams[x.id])||allTeams(s)[0]).id; message='Команда удалена';
  }
  else if(action==='reset_progress') { s=defaultState(); s.adminUnlocked=isAdmin; message='Прогресс сброшен'; }
  else return json({error:'Unknown action'},400);

  // Проверяем достижения после любого серверного действия, включая офлайн-доход
  // и административное начисление. Флаг в состоянии защищает от повторной награды.
  const newlyEarned=grantAchievements(s);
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
  if(offlineGain>0) { const {error:txError}=await addTransaction(db,user.id,'offline_income',offlineGain,{capped_hours:8}); if(txError) console.error('offline transaction log error',txError.message); }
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
  return json({state:s,message,admin:isAdmin,earnedAchievements:[...newlyEarned,...newlyEarnedCustom],leaderboard,customAchievements:achievementProgress,customQuests:questProgress});
});
