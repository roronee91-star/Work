/* 🎱 다 같이 미로 상금 (12-11): 탈출하면 팀원 각자 2만 원(+ 별 3개 보너스 1만 원), 한 번에 최대 3만 · 하루 최대 9만 원
   하루에 받은 돈은 지갑 stocks.__maze 에 기록 (wallet_ledger 안 씀). 이 파일 전체를 SQL Editor에 붙여넣고 Run */
create or replace function public.maze_reward(p_name text, p_key text, p_amount double precision) returns wallets language plpgsql security definer set search_path = public as $$
declare w wallets; m jsonb; d text := _kst_day(); got double precision; give double precision; last double precision; nowe double precision := extract(epoch from now());
begin
  perform _auth(p_name, p_key); w := _wallet(p_name);
  m := coalesce(w.stocks -> '__maze', '{}'::jsonb);
  got := case when m ->> 'd' = d then coalesce((m ->> 'g')::double precision, 0) else 0 end;
  last := coalesce((m ->> 't')::double precision, 0);
  give := greatest(0, least(coalesce(p_amount, 0), 30000, 90000 - got));
  if nowe - last < 20 then give := 0; end if; /* 20초 안에 또 받기 X */
  if give > 0 then
    w.cash := w.cash + give;
    w.stocks := jsonb_set(coalesce(w.stocks, '{}'::jsonb), '{__maze}', jsonb_build_object('d', d, 'g', got + give, 't', nowe));
  end if;
  return _save(w);
end $$;
revoke execute on function public.maze_reward(text, text, double precision) from public;
grant execute on function public.maze_reward(text, text, double precision) to anon, authenticated;
notify pgrst, 'reload schema';
