/* ✏️ 이름(닉네임) 바꾸면 지갑도 같이 옮기기 (12-10). 여러 번 실행해도 안전
   - 예전 이름의 기기 키가 맞아야 함(내 지갑만 옮김)
   - 새 이름을 다른 사람이 이미 쓰면 'name_taken' (못 옮김)
   - 새 이름에 이 기기로 이미 생긴 지갑이 있으면(이름 바꾼 뒤 새로 생긴 지갑) 합침: 현금 · 예금 더하기(새 지갑 입사 축하금 10만 원은 빼고), 아이템 · 출석 · 주식 합치기 */
create or replace function public.wallet_rename(p_name text, p_key text, p_new text, p_newkey text) returns wallets language plpgsql security definer set search_path = public as $$
declare o wallets; n wallets; st jsonb; k text; v jsonb; q double precision; c double precision;
begin
  p_new := btrim(coalesce(p_new, ''));
  if char_length(p_new) < 1 or char_length(p_new) > 16 or p_new = p_name or char_length(coalesce(p_newkey, '')) < 12 then raise exception 'bad_input'; end if;
  perform _auth(p_name, p_key);
  if exists (select 1 from wallet_keys where name = p_new) and not exists (select 1 from wallet_keys where name = p_new and key_hash = md5(p_newkey || ':' || p_new)) then raise exception 'name_taken'; end if;
  perform pg_advisory_xact_lock(hashtext('rename'));
  o := _wallet(p_name);
  select * into n from wallets where name = p_new for update;
  if found then
    st := o.stocks;
    st := jsonb_set(st, '{__items}', (select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from jsonb_array_elements(coalesce(o.stocks -> '__items', '[]') || coalesce(n.stocks -> '__items', '[]')) x));
    st := jsonb_set(st, '{__xmas}', (select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from jsonb_array_elements(coalesce(o.stocks -> '__xmas', '[]') || coalesce(n.stocks -> '__xmas', '[]')) x));
    for k, v in select * from jsonb_each(n.stocks) loop
      if left(k, 2) = '__' or jsonb_typeof(v) <> 'object' then continue; end if;
      q := coalesce((st -> k ->> 'q')::double precision, 0); c := coalesce((st -> k ->> 'c')::double precision, 0);
      st := jsonb_set(st, array[k], jsonb_build_object('q', q + (v ->> 'q')::double precision,
        'c', case when q + (v ->> 'q')::double precision > 0 then (q * c + (v ->> 'q')::double precision * (v ->> 'c')::double precision) / (q + (v ->> 'q')::double precision) else 0 end));
    end loop;
    o.cash := o.cash + greatest(0, n.cash - case when exists (select 1 from wallet_ledger where name = p_new and kind = 'welcome') then 100000 else 0 end);
    o.savings := o.savings + n.savings; o.stocks := st;
    perform _save(o);
    delete from wallets where name = p_new;
  end if;
  update wallets set name = p_new, updated_at = now() where name = p_name;
  update wallet_ledger set name = p_new where name = p_name;
  delete from wallet_keys where name = p_name;
  insert into wallet_keys (name, key_hash) values (p_new, md5(p_newkey || ':' || p_new)) on conflict do nothing;
  if to_regclass('public.birthdays') is not null then execute 'update birthdays set name = $1 where name = $2 and not exists (select 1 from birthdays where name = $1)' using p_new, p_name; end if; /* 🎂 생일도 같이 */
  return _wallet(p_new);
end $$;
revoke execute on function public.wallet_rename(text, text, text, text) from public;
grant execute on function public.wallet_rename(text, text, text, text) to anon, authenticated;

/* ✏️ 이미 이름을 바꿔서 지갑을 잃은 사람: 예전 이름 → 새 이름으로 직접 옮기기 (사용자가 이름 두 개를 알려 주면 아래 두 줄만 바꿔 실행)
   select public.wallet_rename_admin('예전이름', '새이름'); */
create or replace function public.wallet_rename_admin(p_old text, p_new text) returns text language plpgsql security definer set search_path = public as $$
declare o wallets; n wallets; st jsonb; k text; v jsonb; q double precision; c double precision;
begin
  select * into o from wallets where name = p_old for update;
  if not found then return '예전 이름 지갑이 없어요'; end if;
  select * into n from wallets where name = p_new for update;
  if found then
    st := o.stocks;
    st := jsonb_set(st, '{__items}', (select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from jsonb_array_elements(coalesce(o.stocks -> '__items', '[]') || coalesce(n.stocks -> '__items', '[]')) x));
    st := jsonb_set(st, '{__xmas}', (select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from jsonb_array_elements(coalesce(o.stocks -> '__xmas', '[]') || coalesce(n.stocks -> '__xmas', '[]')) x));
    for k, v in select * from jsonb_each(n.stocks) loop
      if left(k, 2) = '__' or jsonb_typeof(v) <> 'object' then continue; end if;
      q := coalesce((st -> k ->> 'q')::double precision, 0); c := coalesce((st -> k ->> 'c')::double precision, 0);
      st := jsonb_set(st, array[k], jsonb_build_object('q', q + (v ->> 'q')::double precision,
        'c', case when q + (v ->> 'q')::double precision > 0 then (q * c + (v ->> 'q')::double precision * (v ->> 'c')::double precision) / (q + (v ->> 'q')::double precision) else 0 end));
    end loop;
    update wallets set cash = o.cash + greatest(0, n.cash - case when exists (select 1 from wallet_ledger where name = p_new and kind = 'welcome') then 100000 else 0 end),
      savings = o.savings + n.savings, stocks = st where name = p_old;
    delete from wallets where name = p_new;
  end if;
  update wallets set name = p_new, updated_at = now() where name = p_old;
  update wallet_ledger set name = p_new where name = p_old;
  /* 예전 이름 키는 지움(키에 이름이 섞여 있어 못 옮김). 새 이름 키(지금 쓰는 기기)는 그대로 */
  delete from wallet_keys where name = p_old;
  return p_old || ' → ' || p_new || ' 옮김';
end $$;
revoke execute on function public.wallet_rename_admin(text, text) from public, anon, authenticated;
notify pgrst, 'reload schema';
