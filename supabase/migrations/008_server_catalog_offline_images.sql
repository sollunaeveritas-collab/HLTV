-- HLTV Clicker catalog migration 008
-- Move the built-in teams into the shared Supabase catalog and enable team avatars.
alter table public.game_catalog_teams add column if not exists image_url text;

insert into public.game_catalog_teams (id,tag,name,rarity,cost,click,auto,is_active) values
('bubal','BBL','BUBAL','common',0,1,0.1,true),
('magic','MGC','magic','common',100,3,0.3,true),
('highlights','HL','Highlights Gaming','common',600,8,0.9,true),
('eclipse','ECL','Eclipse Project','common',2500,20,2.2,true),
('purple','PD','Purple Division','common',9000,50,5,true),
('clientmod','CM','Client Mod','common',30000,120,12,true),
('hvst','HVST','HVST Esports','common',90000,280,28,true),
('godlike','GL','GodLike','common',250000,620,60,true),
('academyfalcons','AF','Academy Falcons','rare',650000,1300,120,true),
('drx','DRX','DRX TEAM','rare',1600000,2800,250,true),
('evolution','EVO','Evolution','rare',4000000,6000,520,true),
('memento','MEM','MEMENTO MORE','rare',9500000,13000,1100,true),
('wildcard','WC','WildCard | WC','rare',22000000,28000,2300,true),
('imperial','IMP','Imperial Esports','rare',50000000,60000,4800,true),
('parivision','PAR','PARIVISION','epic',110000000,130000,10000,true),
('aurora','AUR','Aurora Gaming','epic',240000000,280000,21000,true),
('heroic','HER','Heroic Gaming','epic',520000000,600000,44000,true),
('big','BIG','BIG','epic',1100000000,1300000,92000,true),
('furia','FUR','Furia','epic',2400000000,2800000,190000,true),
('virtuspro','VP','VIRTUS PRO','legendary',5200000000,6000000,400000,true),
('astralis','AST','Astralis','legendary',11000000000,13000000,850000,true),
('navi','NAVI','Navi','legendary',24000000000,28000000,1800000,true),
('g2','G2','G2 Esports','legendary',52000000000,60000000,3800000,true),
('vitality','VIT','Vitality','legendary',110000000000,130000000,8000000,true),
('spirit','SPR','Team Spirit','mythic',240000000000,280000000,17000000,true),
('falcons','FLC','Falcons','mythic',600000000000,700000000,40000000,true)
on conflict (id) do update set tag=excluded.tag,name=excluded.name,rarity=excluded.rarity,cost=excluded.cost,click=excluded.click,auto=excluded.auto;

-- Public avatar bucket; writes are performed only by the service-role Edge Function.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('team-avatars','team-avatars',true,2097152,array['image/png','image/jpeg','image/webp']) on conflict (id) do update set public=true,file_size_limit=2097152,allowed_mime_types=array['image/png','image/jpeg','image/webp'];


-- The game-api exposes catalog data to clients; direct table access remains service-role only.

create table if not exists public.game_achievement_catalog (
  achievement_key text primary key,
  title text not null,
  description text not null,
  reward numeric(30,2) not null default 0 check (reward >= 0),
  icon text not null default '🏅',
  rule text not null,
  goal numeric(30,2) not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.game_achievement_catalog enable row level security;
revoke all on public.game_achievement_catalog from anon, authenticated;
grant select,insert,update on public.game_achievement_catalog to service_role;

insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('first','Первый клик','Сделай первый клик',50,'👆','lifetimeClicks',1) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('cl100','Разминка','Сделай 100 кликов',200,'🖱','lifetimeClicks',100) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('cl1k','Кликер','Сделай 1 000 кликов',1200,'⚡','lifetimeClicks',1000) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('cl10k','Мастер кликов','Сделай 10 000 кликов',12000,'🔥','lifetimeClicks',10000) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('buy3','Коллекционер','Собери 3 команды',600,'🛡','ownedTeams',3) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('buy7','Капитан','Собери 7 команд',6000,'🏆','ownedTeams',7) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('buyall','Полная коллекция','Собери все команды',2000000,'💎','allTeams',1) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('lvl5','Опытный менеджер','Прокачай команду до 5 уровня',900,'📈','maxLevel',5) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('lvl10','Профессионал','Прокачай команду до 10 уровня',6000,'🚀','maxLevel',10) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('lvl25','Легенда','Прокачай команду до 25 уровня',150000,'👑','maxLevel',25) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('earn1m','Первый миллион','Заработай 1 миллион монет',25000,'🪙','lifetimeEarned',1000000) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('earn1b','Миллиардер','Заработай 1 миллиард монет',6000000,'💰','lifetimeEarned',1000000000) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('auto100','Автоматизация','Достигни 100 монет/сек',6000,'⚡','autoIncome',100) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('auto10k','Конвейер','Достигни 10 000 монет/сек',250000,'🏭','autoIncome',10000) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('rare','Редкий скаут','Открой редкую команду',1200,'🔵','rarity:rare',1) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('epic','Эпический скаут','Открой эпическую команду',12000,'🟣','rarity:epic',1) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('leg','Легендарный скаут','Открой легендарную команду',120000,'🟠','rarity:legendary',1) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;
insert into public.game_achievement_catalog (achievement_key,title,description,reward,icon,rule,goal) values ('myth','Мифический скаут','Открой мифическую команду',1200000,'🔴','rarity:mythic',1) on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,reward=excluded.reward,icon=excluded.icon,rule=excluded.rule,goal=excluded.goal;

-- Direct access is restricted; game-api serves this catalog to authenticated players.
