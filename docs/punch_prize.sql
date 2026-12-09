/* 🏆 샌드백 순위 상금 (12-09부터 매일): 그날(한국 시간) 오늘의 순위 1등 20만 · 2등 3만 · 3등 1만 원
   - 밤 12시가 지나면 1~3등이 사이트에 들어올 때 자동으로 받아요(날마다 한 번만). 같은 점수면 먼저 낸 사람이 1등.
   - 며칠 동안 안 들어와도, 들어오면 그동안 1~3등 한 날 상금을 다 받아요.
   Supabase → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전. */
create or replace function public.punch_prize_claim(p_name text, p_key text) returns wallets language plpgsql security definer set search_path = public as $$
declare w wallets; r record; got jsonb;
begin
  perform _auth(p_name, p_key); w := _wallet(p_name);
  got := coalesce(w.stocks -> '__pprize', '[]'::jsonb);
  for r in select day, rk from (select day, name, row_number() over (partition by day order by score desc, last_at asc) rk from punch_scores where day >= '2026-12-09' and day < _kst_day()) x where name = p_name and rk <= 3 loop
    if not got ? r.day then w.cash := w.cash + (array[200000, 30000, 10000])[r.rk]; got := got || to_jsonb(r.day); end if;
  end loop;
  w.stocks := jsonb_set(coalesce(w.stocks, '{}'::jsonb), '{__pprize}', got);
  return _save(w);
end $$;
revoke execute on function public.punch_prize_claim(text, text) from public;
grant execute on function public.punch_prize_claim(text, text) to anon, authenticated;
notify pgrst, 'reload schema';
select name, score from punch_scores where day = to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD') order by score desc, last_at asc limit 5;
