/* 🎂 생일 · 축하 쪽지(롤링페이퍼) (12-02)
   - birthdays: 이름별 생일(월-일). 누구나 읽기(오늘 생일인 사람을 알려 주려고), 쓰기는 본인만(지갑 키) birthday_set
   - bday_msgs: 축하 쪽지. 아무도 직접 못 읽음 → 생일인 본인만 bday_msgs_mine으로 봄. 쓰기는 그 사람 생일 당일(한국 시간)에만, 한 사람당 한 장(다시 쓰면 고쳐짐)
   Supabase → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전. (security.sql의 _auth를 씀) */
create table if not exists public.birthdays (name text primary key check (char_length(name) <= 16), md text not null check (md ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'), updated_at timestamptz not null default now());
create table if not exists public.bday_msgs (
  id bigserial primary key, to_name text not null, yr int not null, from_name text not null, text text not null check (char_length(text) between 1 and 200),
  color text not null default '#fff3a8' check (color ~ '^#[0-9a-fA-F]{6}$'), created_at timestamptz not null default now(), unique (to_name, yr, from_name)
);
alter table public.birthdays enable row level security;
alter table public.bday_msgs enable row level security;
drop policy if exists birthdays_read on public.birthdays;
create policy birthdays_read on public.birthdays for select using (true);
grant select on public.birthdays to anon, authenticated;
revoke insert, update, delete on public.birthdays from anon, authenticated;
revoke all on public.bday_msgs from anon, authenticated;

/* 내 생일 저장 (빈 값이면 지움) */
create or replace function public.birthday_set(p_name text, p_key text, p_md text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform _auth(p_name, p_key);
  if coalesce(p_md, '') = '' then delete from birthdays where name = p_name; return; end if;
  insert into birthdays (name, md) values (p_name, p_md) on conflict (name) do update set md = excluded.md, updated_at = now();
end $$;

/* 축하 쪽지 쓰기: 받는 사람의 생일 당일에만 · 나 자신에게는 안 됨 */
create or replace function public.bday_msg_add(p_name text, p_key text, p_to text, p_text text, p_color text) returns void language plpgsql security definer set search_path = public as $$
declare k timestamp := now() at time zone 'Asia/Seoul'; t text := btrim(coalesce(p_text, ''));
begin
  perform _auth(p_name, p_key);
  if p_to = p_name then raise exception 'not_self'; end if;
  if not exists (select 1 from birthdays where name = p_to and md = to_char(k, 'MM-DD')) then raise exception 'not_today'; end if;
  if char_length(t) < 1 then raise exception 'empty'; end if;
  insert into bday_msgs (to_name, yr, from_name, text, color) values (p_to, extract(year from k)::int, p_name, left(t, 200), case when p_color ~ '^#[0-9a-fA-F]{6}$' then p_color else '#fff3a8' end)
    on conflict (to_name, yr, from_name) do update set text = excluded.text, color = excluded.color, created_at = now();
end $$;

/* 내 롤링페이퍼 (올해 받은 쪽지) — 본인만 */
create or replace function public.bday_msgs_mine(p_name text, p_key text) returns table (from_name text, text text, color text, created_at timestamptz) language plpgsql security definer set search_path = public as $$
begin
  perform _auth(p_name, p_key);
  return query select m.from_name, m.text, m.color, m.created_at from bday_msgs m where m.to_name = p_name and m.yr = extract(year from now() at time zone 'Asia/Seoul')::int order by m.created_at;
end $$;

revoke execute on function public.birthday_set(text, text, text), public.bday_msg_add(text, text, text, text, text), public.bday_msgs_mine(text, text) from public;
grant execute on function public.birthday_set(text, text, text), public.bday_msg_add(text, text, text, text, text), public.bday_msgs_mine(text, text) to anon, authenticated;
notify pgrst, 'reload schema';
