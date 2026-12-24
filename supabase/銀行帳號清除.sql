-- 把雲端上所有的銀行帳號清掉，並擋住以後再存進來。可以重複執行。
-- 用法：先在每台填過帳號的裝置打開一次新版網頁（帳號會留在那台裝置），
--       再到 Supabase → SQL Editor → New query，全部貼上 → Run。
-- 只會拿掉「銀行帳號」這一欄，請款單、收款人、金額和修改紀錄都保留。
begin;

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

-- 清掉現有資料（暫停修改紀錄，避免舊帳號又被抄進紀錄裡）
alter table public.records disable trigger user;
update public.records set data = data - 'acct' where kind = 'claim' and data ? 'acct';
alter table public.records enable trigger user;

update public.user_settings
  set data = (data #- '{data,head,acct}') #- '{data,settings,acct}'
  where slot like 'tool%'
    and (data #> '{data,head,acct}' is not null or data #> '{data,settings,acct}' is not null);

-- 清掉修改紀錄裡的舊帳號
update public.audit_log set old_data = old_data - 'acct', new_data = new_data - 'acct'
  where kind = 'claim' and (old_data ? 'acct' or new_data ? 'acct');

commit;

-- 檢查：三個數字都要是 0
select
  (select count(*) from public.records where kind = 'claim' and data ? 'acct') as "請款單",
  (select count(*) from public.user_settings where slot like 'tool%'
     and (data #> '{data,head,acct}' is not null or data #> '{data,settings,acct}' is not null)) as "個人請款工具",
  (select count(*) from public.audit_log where kind = 'claim' and (old_data ? 'acct' or new_data ? 'acct')) as "修改紀錄";
