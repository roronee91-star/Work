/* 🏆 샌드백 순위 상금 바꾸기 (12-10 사용자: '1등이 아니라 2등에게 20만 원'): 12-10 순위부터 1등 3만 · 2등 20만 · 3등 1만 원. 12-09는 예전 그대로(1등 20만).
   Supabase → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전. */
create or replace function public.punch_prize_claim(p_name text, p_key text) returns wallets language plpgsql security definer set search_path = public as $$
declare w wallets; r record; got jsonb;
begin
  perform _auth(p_name, p_key); w := _wallet(p_name);
  got := coalesce(w.stocks -> '__pprize', '[]'::jsonb);
  for r in select day, rk from (select day, name, row_number() over (partition by day order by score desc, last_at asc) rk from punch_scores where day >= '2026-12-09' and day < _kst_day()) x where name = p_name and rk <= 3 loop
    if not got ? r.day then
      w.cash := w.cash + case when r.day >= '2026-12-10' then (array[30000, 200000, 10000])[r.rk] else (array[200000, 30000, 10000])[r.rk] end;
      got := got || to_jsonb(r.day);
    end if;
  end loop;
  w.stocks := jsonb_set(coalesce(w.stocks, '{}'::jsonb), '{__pprize}', got);
  return _save(w);
end $$;
revoke execute on function public.punch_prize_claim(text, text) from public;
grant execute on function public.punch_prize_claim(text, text) to anon, authenticated;
notify pgrst, 'reload schema';
select name, score from punch_scores where day = to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD') order by score desc, last_at asc limit 5;
