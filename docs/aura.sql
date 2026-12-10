/* 🌌 오라 2종 (12-10) 서버 가격 — Supabase → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전. */
insert into public.shop_prices (id, price) values ('darkaura', 100000), ('lightaura', 100000) on conflict (id) do update set price = excluded.price;
select id, price from public.shop_prices where id in ('darkaura', 'lightaura') order by id;
