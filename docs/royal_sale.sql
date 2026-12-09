/* 🏷️ 공주 · 왕자 컬렉션 50% 초특가 (12-09 ~ 12-10, 한국 시간 12-11 0시에 자동 종료)
   shop_buy만 바꿈: 기간 안에 이 10종을 사면 반값. 기간이 지나면 저절로 원래 값. 여러 번 실행해도 안전. */
create or replace function public.shop_buy(p_name text, p_key text, p_id text) returns wallets language plpgsql security definer set search_path = public as $$
declare w wallets; pr int; its jsonb;
begin
  perform _auth(p_name, p_key); w := _wallet(p_name);
  select price into pr from shop_prices where id = p_id;
  if pr is null then raise exception 'not_for_sale'; end if;
  if now() < timestamptz '2026-12-11 00:00:00+09' and p_id in ('pgown', 'pgownlav', 'ptiara', 'starwand', 'glassshoes', 'psuit', 'psuitnavy', 'pcrown', 'royalsword', 'royalcape') then pr := pr / 2; end if;
  its := coalesce(w.stocks -> '__items', '[]'::jsonb);
  if its ? p_id then return w; end if;
  if w.cash < pr then raise exception 'no_cash'; end if;
  w.cash := w.cash - pr; w.stocks := jsonb_set(w.stocks, '{__items}', its || to_jsonb(p_id));
  insert into wallet_ledger (name, kind, amount, day, ref) values (p_name, 'shop', -pr, _kst_day(), p_id);
  return _save(w);
end $$;
notify pgrst, 'reload schema';
