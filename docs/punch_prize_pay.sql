/* 🏆 샌드백 상금 직접 지급 (12-10): 12-09부터 어제까지 날마다 1등 20만 · 2등 3만 · 3등 1만 원, 아직 못 받은 사람에게만
   (사이트에 들어오면 자동으로 받는 것과 같은 표시를 써서 두 번 받지 않음) — 여러 번 실행해도 안전 */
with r as (
  select day, name, row_number() over (partition by day order by score desc, last_at asc) rk from punch_scores
  where day >= '2026-12-09' and day < to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD')
), owed as (
  select r.name, sum((array[200000, 30000, 10000])[r.rk]) amt, jsonb_agg(r.day) days from r join wallets w on w.name = r.name
  where r.rk <= 3 and not coalesce(w.stocks -> '__pprize', '[]'::jsonb) ? r.day group by r.name
)
update wallets w set cash = w.cash + o.amt, stocks = jsonb_set(coalesce(w.stocks, '{}'::jsonb), '{__pprize}', coalesce(w.stocks -> '__pprize', '[]'::jsonb) || o.days), updated_at = now()
from owed o where w.name = o.name;

select r.day, r.rk as 순위, r.name, r.score, (w.stocks -> '__pprize') ? r.day as 받음 from (
  select day, name, score, row_number() over (partition by day order by score desc, last_at asc) rk from punch_scores where day >= '2026-12-09'
) r left join wallets w on w.name = r.name where r.rk <= 3 order by r.day, r.rk;
