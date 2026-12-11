/* 🙏 덕담 추천 1위(현수막에 걸리는 덕담) 작성자 상금 20,000원 → 100,000원 (12-10 사용자 요청)
   아직 상금을 안 받은 날부터 10만 원. 이미 2만 원을 받은 날은 그대로. 이 파일 전체를 SQL Editor에 붙여넣고 Run */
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
revoke execute on function public.blessing_prize_claim(text, text) from public;
grant execute on function public.blessing_prize_claim(text, text) to anon, authenticated;
