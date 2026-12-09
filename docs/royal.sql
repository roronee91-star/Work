/* 👑 공주 · 왕자 컬렉션 10종 (12-09) 서버 가격 — Supabase → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전. */
insert into public.shop_prices (id, price) values ('pgown', 650000), ('pgownlav', 650000), ('ptiara', 350000), ('starwand', 250000), ('glassshoes', 300000), ('psuit', 600000), ('psuitnavy', 600000), ('pcrown', 400000), ('royalsword', 450000), ('royalcape', 500000) on conflict (id) do update set price = excluded.price;
select id, price from public.shop_prices where id in ('pgown', 'pgownlav', 'ptiara', 'starwand', 'glassshoes', 'psuit', 'psuitnavy', 'pcrown', 'royalsword', 'royalcape') order by price;
