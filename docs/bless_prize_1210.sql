/* 🏆 12-10 덕담 추천 1위 상금 10만 원 직접 지급 (12-11 사용자: '먀먀에게 10만 원')
   - 12-10 1위가 정말 먀먀이고, 아직 상금을 안 받았을 때만 10만 원을 넣음
   - 받은 표시(__bprize)도 같이 남겨서 사이트에 들어와도 두 번 받지 않음. 여러 번 실행해도 안전 */
update wallets w set cash = w.cash + 100000,
  stocks = jsonb_set(coalesce(w.stocks, '{}'::jsonb), '{__bprize}', coalesce(w.stocks -> '__bprize', '[]'::jsonb) || '["2026-12-10"]'::jsonb),
  updated_at = now()
where w.name = '먀먀'
  and (select from_name from blessing_top('2026-12-10') limit 1) = '먀먀'
  and not coalesce(w.stocks -> '__bprize', '[]'::jsonb) ? '2026-12-10';

/* 결과 확인: 1위 이름 · 먀먀 지갑 돈 · 받음 표시 */
select (select from_name from blessing_top('2026-12-10') limit 1) as "12-10 1위",
  w.name, w.cash as 현금, coalesce(w.stocks -> '__bprize', '[]'::jsonb) ? '2026-12-10' as 받음
from wallets w where w.name = '먀먀';
