/* 🏆 샌드백 1등 상금 이벤트 (12-09 하루): 그날(한국 시간) 오늘의 순위 1등에게 20만 원
   - 다음 날 0시가 지나면 1등이 사이트에 들어올 때 자동으로 받아요(한 번만). 같은 점수면 먼저 낸 사람이 1등.
   - 이벤트 날을 늘리려면 아래 days 목록에 날짜를 더하면 돼요.
   Supabase → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전. */
create or replace function public.punch_prize_claim(p_name text, p_key text) returns wallets language plpgsql security definer set search_path = public as $$
declare w wallets; d text; top text; got jsonb; t text := _kst_day(); days text[] := array['2026-12-09'];
begin
  perform _auth(p_name, p_key); w := _wallet(p_name);
  got := coalesce(w.stocks -> '__pprize', '[]'::jsonb);
  foreach d in array days loop
    if d >= t or got ? d then continue; end if;   /* 그날이 끝나야 · 이미 받았으면 건너뜀 */
    select name into top from punch_scores where day = d order by score desc, last_at asc limit 1;
    if top = p_name then w.cash := w.cash + 200000; got := got || to_jsonb(d); end if;
  end loop;
  w.stocks := jsonb_set(coalesce(w.stocks, '{}'::jsonb), '{__pprize}', got);
  return _save(w);
end $$;
revoke execute on function public.punch_prize_claim(text, text) from public;
grant execute on function public.punch_prize_claim(text, text) to anon, authenticated;
notify pgrst, 'reload schema';
select name, score from punch_scores where day = '2026-12-09' order by score desc, last_at asc limit 5;
