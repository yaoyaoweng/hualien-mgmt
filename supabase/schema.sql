-- =====================================================================
-- 花蓮業務中心 營運管理系統｜資料庫結構與權限規則
-- 版本：2.0（多使用者）
-- 使用方式：Supabase 後台 → SQL Editor → 貼上整份 → Run（可重複執行）
-- 權限全部在資料庫端（Row Level Security）判斷，前端無法繞過。
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. 使用者資料（角色：admin 最高管理員／leader 組負責人／member 一般成員）
-- ---------------------------------------------------------------------
create table if not exists public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text not null default '',
  role text not null default 'member' check (role in ('admin','leader','member')),
  group_key text check (group_key in ('edu','org','biz','info','fin')),
  title text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 新帳號（由管理員在 Supabase 後台邀請）自動建立 profile，預設為一般成員
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id,email,display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name',''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2. 身分判斷函式
-- ---------------------------------------------------------------------
create or replace function public.me_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active $$;
create or replace function public.me_group() returns text
language sql stable security definer set search_path = public as $$
  select group_key from public.profiles where id = auth.uid() and active $$;
create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select active from public.profiles where id = auth.uid()), false) $$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.me_role() = 'admin', false) $$;

-- 第一次設定用：系統還沒有管理員時，目前登入者可領取最高管理員
create or replace function public.claim_first_admin() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from public.profiles where role = 'admin') then return false; end if;
  update public.profiles set role = 'admin', group_key = null, active = true where id = auth.uid();
  return found;
end $$;

create or replace function public.has_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where role = 'admin' and active) $$;

-- ---------------------------------------------------------------------
-- 3. 組別狀態（主管可暫時鎖定某組編輯）
-- ---------------------------------------------------------------------
create table if not exists public.group_state(
  group_key text primary key check (group_key in ('edu','org','biz','info','fin')),
  locked boolean not null default false
);
insert into public.group_state(group_key) values ('edu'),('org'),('biz'),('info'),('fin') on conflict do nothing;
create or replace function public.group_locked(g text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select locked from public.group_state where group_key = g), false) $$;

-- ---------------------------------------------------------------------
-- 4. 資料種類權限表（每一種資料誰能看、誰能改）
--   read_mode : all 全體成員／leaders 所有組負責人／groups 指定組負責人
--               own_group 該筆資料所屬組的負責人／published 組負責人＋已公布時全體
--               admin 只有最高管理員
--   write_mode: admin 只有管理員／groups 指定組負責人／own_group 所屬組負責人
--   member_own: 一般成員可新增、修改、刪除「自己建立的」這類資料（例如報名）
--   最高管理員一律可讀寫；任何人一律可讀自己建立的資料。
-- ---------------------------------------------------------------------
create table if not exists public.kind_acl(
  kind text primary key,
  label text not null,
  read_mode text not null check (read_mode in ('all','leaders','groups','own_group','published','admin')),
  read_groups text[] not null default '{}',
  write_mode text not null check (write_mode in ('admin','groups','own_group')),
  write_groups text[] not null default '{}',
  member_own boolean not null default false
);
insert into public.kind_acl(kind,label,read_mode,read_groups,write_mode,write_groups,member_own) values
 ('ann','主管公告','all','{}','admin','{}',false),
 ('task','任務交辦','leaders','{}','own_group','{edu,org,biz,info,fin}',false),
 ('cal','行事曆','all','{}','own_group','{edu,org,biz,info,fin}',false),
 ('person','人員名冊（基本）','all','{}','groups','{org,edu}',false),
 ('person_pii','人員名冊（聯絡資料）','groups','{org,edu}','groups','{org,edu}',false),
 ('edu.course','課程','all','{}','groups','{edu}',false),
 ('edu.drawrow','主持／記錄','all','{}','groups','{edu}',false),
 ('edu.cfg','教育訓練設定','leaders','{}','groups','{edu}',false),
 ('edu.duty','值星表','all','{}','groups','{edu}',false),
 ('edu.minutes','會議記錄','leaders','{}','groups','{fin}',false),
 ('biz.honor','三強三傑榮耀榜','published','{}','groups','{biz}',false),
 ('biz.lottery','抽獎紀錄','all','{}','groups','{biz}',false),
 ('biz.eip','EIP 匯入紀錄','leaders','{}','groups','{biz}',false),
 ('org.recruit','增員追蹤','leaders','{}','groups','{org}',false),
 ('fin.entry','財務收支','leaders','{}','groups','{fin}',false),
 ('fin.cfg','財務設定','leaders','{}','groups','{fin}',false),
 ('info.post','粉專發文排程','leaders','{}','groups','{info}',false),
 ('info.cfg','禁用詞設定','all','{}','groups','{info}',false),
 ('event','活動／課程','all','{}','groups','{org,biz,edu}',false),
 ('reg','報名與繳費','leaders','{}','groups','{org,biz,edu,fin}',true),
 ('claim','請款','leaders','{}','groups','{org,biz,fin}',false),
 ('center.cfg','中心設定','leaders','{}','admin','{}',false),
 ('tpl','公版範本資訊','leaders','{}','admin','{}',false)
on conflict (kind) do update set label=excluded.label, read_mode=excluded.read_mode, read_groups=excluded.read_groups,
  write_mode=excluded.write_mode, write_groups=excluded.write_groups, member_own=excluded.member_own;

create or replace function public.can_read(k text, g text, d jsonb, creator uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare a public.kind_acl; r text; mg text;
begin
  if not public.is_active() then return false; end if;
  r := public.me_role(); mg := public.me_group();
  if r = 'admin' then return true; end if;
  if creator = auth.uid() then return true; end if;
  select * into a from public.kind_acl where kind = k;
  if not found then return false; end if;
  return case a.read_mode
    when 'all' then true
    when 'leaders' then r = 'leader'
    when 'groups' then r = 'leader' and mg = any(a.read_groups)
    when 'own_group' then r = 'leader' and mg = g
    when 'published' then r = 'leader' or coalesce(d->>'st','') = '已公布'
    else false end;
end $$;

create or replace function public.can_write(k text, g text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare a public.kind_acl; r text; mg text;
begin
  if not public.is_active() then return false; end if;
  r := public.me_role(); mg := public.me_group();
  if r = 'admin' then return true; end if;
  if r <> 'leader' or mg is null or public.group_locked(mg) then return false; end if;
  select * into a from public.kind_acl where kind = k;
  if not found then return false; end if;
  return case a.write_mode
    when 'groups' then mg = any(a.write_groups)
    when 'own_group' then mg = g and mg = any(a.write_groups)
    else false end;
end $$;

create or replace function public.member_own(k text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select member_own from public.kind_acl where kind = k), false) and public.is_active() $$;

-- ---------------------------------------------------------------------
-- 5. 共用資料中心：所有模組資料都存在 records（kind 決定權限）
-- ---------------------------------------------------------------------
create table if not exists public.records(
  kind text not null references public.kind_acl(kind),
  id text not null,
  owner_group text,
  data jsonb not null default '{}'::jsonb,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_by uuid,
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);
create index if not exists records_kind_idx on public.records(kind);

create or replace function public.records_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid(); new.created_at := now();
  else
    new.kind := old.kind; new.id := old.id; new.created_by := old.created_by; new.created_at := old.created_at;
  end if;
  new.updated_by := auth.uid(); new.updated_at := now();
  return new;
end $$;
drop trigger if exists records_stamp on public.records;
create trigger records_stamp before insert or update on public.records
  for each row execute function public.records_stamp();

alter table public.records enable row level security;
drop policy if exists records_select on public.records;
drop policy if exists records_insert on public.records;
drop policy if exists records_update on public.records;
drop policy if exists records_delete on public.records;
create policy records_select on public.records for select to authenticated
  using (public.can_read(kind, owner_group, data, created_by));
create policy records_insert on public.records for insert to authenticated
  with check (public.can_write(kind, owner_group) or public.member_own(kind));
create policy records_update on public.records for update to authenticated
  using (public.can_write(kind, owner_group) or (created_by = auth.uid() and public.member_own(kind)))
  with check (public.can_write(kind, owner_group) or (created_by = auth.uid() and public.member_own(kind)));
create policy records_delete on public.records for delete to authenticated
  using (public.can_write(kind, owner_group) or (created_by = auth.uid() and public.member_own(kind)));

-- ---------------------------------------------------------------------
-- 6. 個人化設定（AI 助理人物、主題）：只有本人能讀寫，互不影響
-- ---------------------------------------------------------------------
create table if not exists public.user_settings(
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  slot text not null,           -- athena / edu / org / biz / info / fin / _prefs
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, slot)
);
alter table public.user_settings enable row level security;
drop policy if exists user_settings_own on public.user_settings;
create policy user_settings_own on public.user_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 7. profiles／group_state 權限
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
drop policy if exists profiles_select on public.profiles;
drop policy if exists profiles_update on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- 非管理員只能改自己的顯示名稱；角色、組別、啟用狀態只有管理員能改
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- 第一次設定：系統還沒有任何管理員時，允許本人把自己設為管理員
  if not exists (select 1 from public.profiles where role = 'admin')
     and new.id = auth.uid() and new.role = 'admin' then
    new.updated_at := now();
    return new;
  end if;
  if not public.is_admin() then
    if new.role is distinct from old.role or new.group_key is distinct from old.group_key
       or new.active is distinct from old.active or new.title is distinct from old.title
       or new.email is distinct from old.email then
      raise exception '只有最高管理員可以修改角色、組別或帳號狀態';
    end if;
  end if;
  if new.role = 'leader' and new.group_key is null then
    raise exception '組負責人必須指定組別';
  end if;
  -- 至少保留一位啟用中的管理員
  if old.role = 'admin' and (new.role <> 'admin' or not new.active)
     and not exists (select 1 from public.profiles where role='admin' and active and id <> old.id) then
    raise exception '系統至少要保留一位啟用中的最高管理員';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

alter table public.group_state enable row level security;
drop policy if exists group_state_select on public.group_state;
drop policy if exists group_state_admin on public.group_state;
create policy group_state_select on public.group_state for select to authenticated using (public.is_active());
create policy group_state_admin on public.group_state for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 8. 修改紀錄（自動記錄，任何人都不能改或刪；只有管理員能查）
-- ---------------------------------------------------------------------
create table if not exists public.audit_log(
  id bigserial primary key,
  at timestamptz not null default now(),
  actor uuid default auth.uid(),
  actor_email text,
  action text not null,
  tbl text not null,
  kind text,
  record_id text,
  old_data jsonb,
  new_data jsonb
);
create index if not exists audit_log_at_idx on public.audit_log(at desc);
alter table public.audit_log enable row level security;
drop policy if exists audit_select on public.audit_log;
create policy audit_select on public.audit_log for select to authenticated using (public.is_admin());

create or replace function public.audit_records() returns trigger
language plpgsql security definer set search_path = public as $$
declare em text;
begin
  select email into em from public.profiles where id = auth.uid();
  if tg_table_name = 'records' then
    insert into public.audit_log(actor,actor_email,action,tbl,kind,record_id,old_data,new_data)
    values (auth.uid(), em, lower(tg_op), 'records',
      coalesce(new.kind, old.kind), coalesce(new.id, old.id),
      case when tg_op in ('UPDATE','DELETE') then old.data end,
      case when tg_op in ('INSERT','UPDATE') then new.data end);
  else
    insert into public.audit_log(actor,actor_email,action,tbl,kind,record_id,old_data,new_data)
    values (auth.uid(), em, lower(tg_op), tg_table_name, null,
      coalesce(new.id::text, old.id::text),
      case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
      case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists audit_records on public.records;
create trigger audit_records after insert or update or delete on public.records
  for each row execute function public.audit_records();
drop trigger if exists audit_profiles on public.profiles;
create trigger audit_profiles after update on public.profiles
  for each row execute function public.audit_records();

-- ---------------------------------------------------------------------
-- 9. 檔案儲存（Storage）
--    portraits ：個人上傳的 AI 助理肖像，路徑「使用者ID/檔名」，只有本人可讀寫
--    library   ：系統形象庫，所有啟用成員可讀，只有管理員可上傳
--    templates ：公司公版（Word / PPT），組負責人以上可讀，只有管理員可上傳
-- ---------------------------------------------------------------------
insert into storage.buckets(id,name,public) values
  ('portraits','portraits',false),('library','library',false),('templates','templates',false)
on conflict (id) do nothing;

drop policy if exists hl_portraits_own on storage.objects;
drop policy if exists hl_library_read on storage.objects;
drop policy if exists hl_library_admin on storage.objects;
drop policy if exists hl_templates_read on storage.objects;
drop policy if exists hl_templates_admin on storage.objects;
create policy hl_portraits_own on storage.objects for all to authenticated
  using (bucket_id = 'portraits' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'portraits' and (storage.foldername(name))[1] = auth.uid()::text);
create policy hl_library_read on storage.objects for select to authenticated
  using (bucket_id = 'library' and public.is_active());
create policy hl_library_admin on storage.objects for all to authenticated
  using (bucket_id = 'library' and public.is_admin())
  with check (bucket_id = 'library' and public.is_admin());
create policy hl_templates_read on storage.objects for select to authenticated
  using (bucket_id = 'templates' and (public.is_admin() or public.me_role() = 'leader'));
create policy hl_templates_admin on storage.objects for all to authenticated
  using (bucket_id = 'templates' and public.is_admin())
  with check (bucket_id = 'templates' and public.is_admin());

-- ---------------------------------------------------------------------
-- 9-2. 銀行帳號只留在使用者的裝置
-- ---------------------------------------------------------------------
-- 銀行帳號不進資料庫：存檔前一律拿掉（就算有人還開著舊版網頁也存不進來）
create or replace function public.strip_acct() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_table_name = 'records' then
    if new.kind = 'claim' then new.data := new.data - 'acct'; end if;
  elsif new.slot like 'tool%' then
    new.data := (new.data #- '{data,head,acct}') #- '{data,settings,acct}';
  end if;
  return new;
end $$;
drop trigger if exists strip_acct on public.records;
create trigger strip_acct before insert or update on public.records
  for each row execute function public.strip_acct();
drop trigger if exists strip_acct on public.user_settings;
create trigger strip_acct before insert or update on public.user_settings
  for each row execute function public.strip_acct();

-- ---------------------------------------------------------------------
-- 10. 權限：匿名（未登入）不能碰任何資料
-- ---------------------------------------------------------------------
revoke all on public.records, public.profiles, public.user_settings, public.audit_log, public.group_state, public.kind_acl from anon;
grant select, insert, update, delete on public.records, public.user_settings to authenticated;
grant select, update on public.profiles, public.group_state to authenticated;
grant select on public.audit_log, public.kind_acl to authenticated;
-- 邀請成員的後台小程式（Edge Function）要讀寫成員資料表；新的 Supabase 專案不會自動給這個權限
grant select, update on public.profiles to service_role;
-- 權限規則表：登入的人只能看，不能改（只有在 SQL Editor 裡才能改）
alter table public.kind_acl enable row level security;
revoke insert, update, delete, truncate on public.kind_acl from anon, authenticated;
drop policy if exists kind_acl_select on public.kind_acl;
create policy kind_acl_select on public.kind_acl for select to authenticated using (true);
grant execute on function public.claim_first_admin(), public.has_admin() to authenticated;
revoke execute on function public.claim_first_admin(), public.has_admin() from anon;
-- 完成
