/* 🎅 김아무개 산타 복장 되돌리기 (11-30 제보) — 산타 모자 · 산타 코트 · 산타 부츠 · 산타 보따리를 넣고 입힘
   Supabase → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전. 맨 아래 표로 확인. */
with fix(name, item, slot) as (values
  ('김아무개', 'santa', 'head'),
  ('김아무개', 'santacoat', 'body'),
  ('김아무개', 'santaboots', 'feet'),
  ('김아무개', 'santasack', 'bag')
), agg as (
  select name, jsonb_agg(item) as items, jsonb_object_agg(slot, item) as wear from fix group by name
)
update wallets w set stocks = jsonb_set(jsonb_set(coalesce(w.stocks, '{}'::jsonb), '{__items}',
    coalesce(w.stocks -> '__items', '[]'::jsonb) || coalesce((select jsonb_agg(x) from jsonb_array_elements(a.items) x where not coalesce(w.stocks -> '__items', '[]'::jsonb) @> jsonb_build_array(x)), '[]'::jsonb)),
  '{__wear}', coalesce(w.stocks -> '__wear', '{}'::jsonb) || a.wear), updated_at = now()
from agg a where w.name = a.name;

select name, stocks -> '__items' as items, stocks -> '__wear' as wear from wallets where name like '%김아무개%';
