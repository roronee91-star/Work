/* 💰 돈 · 주식 되찾기 (11-30, 사용자: '젝슨피자도 주식 다 잃었대 — 갖고 있던 건 다 돌려줘')
   원인: 서버 지갑으로 옮길 때(wallet_import) 주식은 그때 값의 현금으로 바꿔 받았고, 아이템 + 현금 + 예금 + 주식을 합쳐 300만 원까지만 인정
        → 많이 갖고 있던 사람은 넘는 만큼 사라짐 · 다른 기기에만 있던 지갑은 못 가져옴
   되찾기: 사이트에 들어오면 그 기기에 남은 예전 지갑(현금 · 예금 · 주식)을 지금 서버 주가로 다시 셈
        → (예전 값 − 옮길 때 받은 돈 − 이미 되찾은 돈)이 1만 원 넘게 남으면, 예전 주식을 주식 그대로 먼저 돌려주고 나머지는 현금으로.
        한 사람 합계 700만 원까지 · 12월 4일 0시까지 · 여러 번 불러도 차액만.
   Supabase → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전. 맨 아래는 확인용 표. */
create or replace function public.wallet_reimport(p_name text, p_key text, p_cash double precision, p_savings double precision, p_stocks jsonb) returns wallets language plpgsql security definer set search_path = public as $$
declare w wallets; imp double precision; done double precision; val double precision; owed double precision; added double precision := 0;
  k text; h jsonb; q int; c double precision; pr double precision; give int; hold jsonb; hq int; hc double precision;
  st jsonb := case when jsonb_typeof(p_stocks) = 'object' then p_stocks else '{}'::jsonb end;
begin
  perform _auth(p_name, p_key); w := _wallet(p_name); perform _ensure_prices();
  if now() >= timestamptz '2026-12-04 00:00:00+09' then return w; end if;
  select coalesce(sum(amount), 0) into imp from wallet_ledger where name = p_name and kind = 'import';
  select coalesce(sum(amount), 0) into done from wallet_ledger where name = p_name and kind = 'reimport';
  val := greatest(0, least(coalesce(p_cash, 0), 1e8)) + greatest(0, least(coalesce(p_savings, 0), 1e8));
  for k, h in select key, value from jsonb_each(st) loop
    if jsonb_typeof(h) <> 'object' then continue; end if;
    select round(price / 10) * 10 into pr from stock_prices where code = k and stock_prices.h = _hour();
    q := greatest(0, least(coalesce((h ->> 'q')::int, 0), 100000));
    if pr is not null then val := val + q * pr; end if;
  end loop;
  owed := least(val - imp - done, 7000000 - done);
  if owed < 10000 then return w; end if;
  /* 주식은 주식 그대로 먼저 */
  for k, h in select key, value from jsonb_each(st) loop
    if jsonb_typeof(h) <> 'object' then continue; end if;
    select round(price / 10) * 10 into pr from stock_prices where code = k and stock_prices.h = _hour();
    q := greatest(0, least(coalesce((h ->> 'q')::int, 0), 100000)); c := greatest(0, coalesce((h ->> 'c')::double precision, pr));
    if pr is null or q < 1 then continue; end if;
    give := least(q, floor(owed / pr)::int);
    if give < 1 then continue; end if;
    hold := coalesce(w.stocks -> k, '{"q":0,"c":0}'::jsonb); hq := coalesce((hold ->> 'q')::int, 0); hc := coalesce((hold ->> 'c')::double precision, 0);
    w.stocks := jsonb_set(w.stocks, array[k], jsonb_build_object('q', hq + give, 'c', (hc * hq + c * give) / (hq + give)));
    owed := owed - give * pr; added := added + give * pr;
  end loop;
  if owed >= 1 then w.cash := w.cash + owed; added := added + owed; end if;
  w := _save(w);
  insert into wallet_ledger (name, kind, amount, day) values (p_name, 'reimport', added, _kst_day());
  return w;
end $$;
revoke execute on function public.wallet_reimport(text, text, double precision, double precision, jsonb) from public;
grant execute on function public.wallet_reimport(text, text, double precision, double precision, jsonb) to anon, authenticated;
notify pgrst, 'reload schema';

/* 확인: 사람별 — 옮길 때 받은 돈 · 되찾은 돈 · 되찾은 아이템 값 · 지금 현금 · 주식 · 아이템 수 · 출석 일수 */
select w.name,
  (select coalesce(sum(amount), 0) from wallet_ledger l where l.name = w.name and l.kind = 'import') as 옮길때받은돈,
  (select coalesce(sum(amount), 0) from wallet_ledger l where l.name = w.name and l.kind = 'reimport') as 되찾은돈,
  (select coalesce(sum(amount), 0) from wallet_ledger l where l.name = w.name and l.kind = 'restore') as 되찾은아이템값,
  round(w.cash) as 지금현금,
  (select jsonb_object_agg(key, value -> 'q') from jsonb_each(w.stocks) where key not like '\_\_%' and jsonb_typeof(value) = 'object') as 주식,
  jsonb_array_length(coalesce(w.stocks -> '__items', '[]'::jsonb)) as 아이템수,
  jsonb_array_length(coalesce(w.stocks -> '__xmas', '[]'::jsonb)) as 출석일수
from wallets w order by w.name;
