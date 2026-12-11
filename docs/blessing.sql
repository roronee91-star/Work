/* 🙏 오늘의 덕담 (12-09)
   - 하루 한 번: 동료를 골라 덕담 남기기 → 30,000원 (자기 자신 X · 200자)
   - 오늘 덕담에 👍 추천 (내 덕담 X · 한 덕담에 한 번)
   - 그날 추천 1위 덕담(추천 1개 이상, 같으면 먼저 쓴 것) 작성자 → 다음 날 이후 들어올 때 20,000원 (한 번만)
   - 그날 1위 덕담은 다음 날 사옥 정문 현수막에 (blessing_top)
   Supabase → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전. */
create table if not exists public.blessings (
  id bigserial primary key, day text not null, from_name text not null, to_name text not null,
  text text not null check (char_length(text) between 1 and 200), created_at timestamptz not null default now(), unique (day, from_name)
);
create table if not exists public.blessing_likes (blessing_id bigint not null references public.blessings(id) on delete cascade, liker text not null, created_at timestamptz not null default now(), primary key (blessing_id, liker));
alter table public.blessings enable row level security;
alter table public.blessing_likes enable row level security;
drop policy if exists blessings_read on public.blessings;
create policy blessings_read on public.blessings for select using (true);
drop policy if exists blessing_likes_read on public.blessing_likes;
create policy blessing_likes_read on public.blessing_likes for select using (true);
grant select on public.blessings, public.blessing_likes to anon, authenticated;
revoke insert, update, delete on public.blessings, public.blessing_likes from anon, authenticated;

create or replace function public.blessing_add(p_name text, p_key text, p_to text, p_text text) returns wallets language plpgsql security definer set search_path = public as $$
declare w wallets; t text := _kst_day(); tx text := btrim(coalesce(p_text, '')); tn text := btrim(coalesce(p_to, ''));
begin
  perform _auth(p_name, p_key); w := _wallet(p_name);
  if tn = '' or char_length(tn) > 16 then raise exception 'bad_to'; end if;
  if tn = p_name then raise exception 'not_self'; end if;
  if char_length(tx) < 2 then raise exception 'too_short'; end if;
  if exists (select 1 from blessings where day = t and from_name = p_name) then raise exception 'already'; end if;
  insert into blessings (day, from_name, to_name, text) values (t, p_name, tn, left(tx, 200));
  w.cash := w.cash + 30000;
  return _save(w);
end $$;

create or replace function public.blessing_like(p_name text, p_key text, p_id bigint) returns int language plpgsql security definer set search_path = public as $$
declare b blessings; n int;
begin
  perform _auth(p_name, p_key);
  select * into b from blessings where id = p_id;
  if b.id is null or b.day <> _kst_day() then raise exception 'not_today'; end if;
  if b.from_name = p_name then raise exception 'own'; end if;
  insert into blessing_likes (blessing_id, liker) values (p_id, p_name) on conflict do nothing;
  select count(*) into n from blessing_likes where blessing_id = p_id;
  return n;
end $$;

/* 그날 1위 덕담 (현수막용, 누구나) */
create or replace function public.blessing_top(p_day text) returns table (id bigint, from_name text, to_name text, text text, likes bigint) language sql stable security definer set search_path = public as $$
  select b.id, b.from_name, b.to_name, b.text, count(l.liker) as likes from blessings b left join blessing_likes l on l.blessing_id = b.id
  where b.day = p_day group by b.id having count(l.liker) >= 1 order by count(l.liker) desc, b.created_at asc limit 1
$$;

/* 지난날 1위 덕담 작성자 상금 100,000원 (12-10~) (날마다 한 번) */
create or replace function public.blessing_prize_claim(p_name text, p_key text) returns wallets language plpgsql security definer set search_path = public as $$
declare w wallets; d text; got jsonb; top text;
begin
  perform _auth(p_name, p_key); w := _wallet(p_name);
  got := coalesce(w.stocks -> '__bprize', '[]'::jsonb);
  for d in select distinct day from blessings where from_name = p_name and day < _kst_day() and day >= '2026-12-09' loop
    if got ? d then continue; end if;
    select from_name into top from blessing_top(d);
    if top = p_name then w.cash := w.cash + 100000; got := got || to_jsonb(d); end if;
  end loop;
  w.stocks := jsonb_set(coalesce(w.stocks, '{}'::jsonb), '{__bprize}', got);
  return _save(w);
end $$;

revoke execute on function public.blessing_add(text, text, text, text), public.blessing_like(text, text, bigint), public.blessing_prize_claim(text, text) from public;
grant execute on function public.blessing_add(text, text, text, text), public.blessing_like(text, text, bigint), public.blessing_prize_claim(text, text), public.blessing_top(text) to anon, authenticated;
notify pgrst, 'reload schema';
