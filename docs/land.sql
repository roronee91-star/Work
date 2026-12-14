/* 🗺️ 땅따먹기 상금 (12-14): 1등 10만 원 · 2등 2만 원(3명 이상일 때), 한 번에 최대 10만 · 하루 최대 20만 원
   하루에 받은 돈은 지갑 stocks.__land 에 기록 (wallet_ledger 안 씀). 이 파일 전체를 SQL Editor에 붙여넣고 Run */
create or replace function public.land_reward(p_name text, p_key text, p_amount double precision) returns wallets language plpgsql security definer set search_path = public as $$
declare w wallets; m jsonb; d text := _kst_day(); got double precision; give double precision; last double precision; nowe double precision := extract(epoch from now());
begin
  perform _auth(p_name, p_key); w := _wallet(p_name);
  m := coalesce(w.stocks -> '__land', '{}'::jsonb);
  got := case when m ->> 'd' = d then coalesce((m ->> 'g')::double precision, 0) else 0 end;
  last := coalesce((m ->> 't')::double precision, 0);
  give := greatest(0, least(coalesce(p_amount, 0), 100000, 200000 - got));
  if nowe - last < 30 then give := 0; end if; /* 한 판(30초)보다 빨리 또 받기 X */
  if give > 0 then
    w.cash := w.cash + give;
    w.stocks := jsonb_set(coalesce(w.stocks, '{}'::jsonb), '{__land}', jsonb_build_object('d', d, 'g', got + give, 't', nowe));
  end if;
  return _save(w);
end $$;
revoke execute on function public.land_reward(text, text, double precision) from public;
grant execute on function public.land_reward(text, text, double precision) to anon, authenticated;
notify pgrst, 'reload schema';
