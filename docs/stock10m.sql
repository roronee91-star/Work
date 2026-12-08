/* 📈 주가 10분마다 (12-04, 직원 요청) — 1시간마다 → 10분마다 한 칸
   - _hour()를 '2026-11-01부터 10분 칸 번호'로 바꿈(이름은 그대로 · 주식 함수에서만 씀). 예전 1시간 칸 기록은 남겨 두고, 지금 가격은 예전 마지막 가격 그대로 이어지게 함(보유 주식 값이 갑자기 튀지 않음)
   - 한 칸 변동 폭은 예전 1시간 폭 ÷ 2.45(√6) → 하루 전체 흔들림은 비슷, 대신 자주 움직임
   - 사이트에 지난 24시간(144칸)을 보냄
   Supabase → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전. */
create or replace function public._hour() returns int language sql stable as $$ select floor((extract(epoch from now()) - extract(epoch from timestamptz '2026-11-01 00:00:00+00')) / 600)::int $$;

create or replace function public._ensure_prices() returns void language plpgsql security definer set search_path = public as $$
declare st record; last_h int; p double precision; q double precision; hh int; cur int := _hour(); arr double precision[]; i int;
begin
  for st in select * from (values ('WRK', 52000.0, 0.0122), ('HGB', 18000.0, 0.0245), ('GRM', 34000.0, 0.0184), ('BYF', 9800.0, 0.0082)) s(code, base, vol) loop
    select h, price into last_h, p from stock_prices where code = st.code order by h desc limit 1;
    if last_h is null then last_h := cur - 1; p := st.base; end if;
    if last_h < cur - 2000 then /* 1시간 칸 → 10분 칸으로 처음 바뀔 때: 지난 24시간(144칸)을 만들되 '지금 가격 = 예전 마지막 가격'이 되게 맞춤(보유 주식 값이 튀지 않게) */
      arr := array[p];
      for i in 1..144 loop q := arr[i]; arr := arr || greatest(st.base * 0.2, q * (1 + (random() * 2 - 1) * st.vol + 0.05 * st.vol * ln(st.base / q))); end loop;
      for i in 0..144 loop insert into stock_prices (code, h, price) values (st.code, cur - 144 + i, arr[i + 1] * p / arr[145]) on conflict do nothing; end loop;
      continue;
    end if;
    hh := greatest(last_h + 1, cur - 400);
    while hh <= cur loop
      p := greatest(st.base * 0.2, p * (1 + (random() * 2 - 1) * st.vol + 0.05 * st.vol * ln(st.base / p) + 0.00002));
      insert into stock_prices (code, h, price) values (st.code, hh, p) on conflict do nothing;
      select price into p from stock_prices where code = st.code and h = hh;
      hh := hh + 1;
    end loop;
  end loop;
end $$;
revoke execute on function public._ensure_prices() from anon, authenticated, public;

create or replace function public.stock_prices_now() returns jsonb language plpgsql security definer set search_path = public as $$
declare cur int := _hour();
begin
  perform _ensure_prices();
  return jsonb_build_object('h', cur, 'step', 600, 'prices', (select jsonb_object_agg(code, arr) from (select code, jsonb_agg(price order by h) arr from stock_prices where h > cur - 145 and h <= cur group by code) x));
end $$;
notify pgrst, 'reload schema';
select key as 종목, round((value ->> -1)::numeric) as 지금가격 from jsonb_each(stock_prices_now() -> 'prices') order by key;
