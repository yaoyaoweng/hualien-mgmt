-- 花蓮業務中心 營運管理系統｜各組互相看得到＋鎖住權限規則表（可重複執行）
-- 使用方式：Supabase 後台 → SQL Editor → 貼上整份 → Run
begin;

-- 1. 權限規則表：登入的人只能看，不能改
alter table public.kind_acl enable row level security;
revoke insert, update, delete, truncate on public.kind_acl from anon, authenticated;
grant select on public.kind_acl to authenticated;
drop policy if exists kind_acl_select on public.kind_acl;
create policy kind_acl_select on public.kind_acl for select to authenticated using (true);

-- 2. 各組負責人都看得到每一組的資料；誰能修改不變，一般成員看得到的範圍也不變
update public.kind_acl set read_mode = 'leaders', read_groups = '{}'
 where kind in ('task','biz.eip','org.recruit','fin.entry','fin.cfg','reg','claim');

-- 3. 邀請成員的後台小程式（Edge Function）要讀寫成員資料表；新的 Supabase 專案不會自動給這個權限
grant select, update on public.profiles to service_role;

commit;
