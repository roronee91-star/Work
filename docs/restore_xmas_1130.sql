/* 🎄 출석 도장 되찾기 (11-30, 사용자: '다른 사람들 출석이 초기화됐대')
   서버 지갑으로 옮기기 전(11/24 ~ 11/26)에는 출석 도장이 각 기기에만 있었고, 옮길 때 처음 들어온 기기 것만 가져옴
   → 사이트에 들어오면 그 기기에 남은 11/24 ~ 11/26 도장 중 서버에 없는 것을 다시 받음(그 뒤 날짜는 원래 서버가 기록).
   출석 선물(루돌프 · 목도리 …)도 날짜 수에 맞춰 다시 줌. 12월 4일 0시까지만.
   Supabase → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전. 맨 아래는 확인용 표(사람별 출석 일수). */
create or replace function public.wallet_restore_xmas(p_name text, p_key text, p_days jsonb) returns wallets language plpgsql security definer set search_path = public as $$
declare w wallets; ds jsonb; its jsonb; v text; n int; r record;
begin
  perform _auth(p_name, p_key); w := _wallet(p_name);
  if now() >= timestamptz '2026-12-04 00:00:00+09' then return w; end if;
  ds := coalesce(w.stocks -> '__xmas', '[]'::jsonb);
  for v in select x from jsonb_array_elements_text(case when jsonb_typeof(p_days) = 'array' then p_days else '[]'::jsonb end) x loop
    if v in ('2026-11-24', '2026-11-25', '2026-11-26') and not ds ? v then ds := ds || to_jsonb(v); end if;
  end loop;
  select count(*) into n from jsonb_array_elements_text(ds) x where x >= '2026-11-24' and x <= '2026-12-25';
  its := coalesce(w.stocks -> '__items', '[]'::jsonb);
  for r in select * from (values ('rudolph', 1), ('xknit', 3), ('santasack', 6), ('santaboots', 10), ('santacoat', 15), ('snowwings', 21)) vv(id, need) loop
    if n >= r.need and not its ? r.id then its := its || to_jsonb(r.id); end if;
  end loop;
  w.stocks := jsonb_set(jsonb_set(coalesce(w.stocks, '{}'::jsonb), '{__xmas}', ds), '{__items}', its);
  return _save(w);
end $$;
revoke execute on function public.wallet_restore_xmas(text, text, jsonb) from public;
grant execute on function public.wallet_restore_xmas(text, text, jsonb) to anon, authenticated;
notify pgrst, 'reload schema';

/* 확인: 사람별 출석 일수 (적은 사람이 위) */
select name, jsonb_array_length(coalesce(stocks -> '__xmas', '[]'::jsonb)) as 출석일수, stocks -> '__xmas' as 출석날짜 from wallets order by 2, name;
