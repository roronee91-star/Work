/* 🥊 샌드백 '오늘의 순위' (11-29): 한 사람의 그날(한국 시간) 최고 점수만 · 매일 0시 새로 시작
   Supabase → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전. (security.sql의 _auth · _kst_day를 씀) */
create table if not exists public.punch_scores (
  day text not null, name text not null check (char_length(name) <= 16), score int not null,
  last_at timestamptz not null default now(), primary key (day, name)
);
alter table public.punch_scores enable row level security;
drop policy if exists punch_read on public.punch_scores;
create policy punch_read on public.punch_scores for select using (true);
grant select on public.punch_scores to anon, authenticated;
revoke insert, update, delete on public.punch_scores from anon, authenticated;

/* 점수 올리기: 지갑 키 확인 · 한 판(13초)보다 빨리 연달아 못 올림 · 말이 안 되게 높은 점수(4,500점 넘게)는 잘라 냄
   돌려주는 값: top = 이 점수로 오늘 1등이 바뀌었는지(내 기록 경신 포함) */
create or replace function public.punch_submit(p_name text, p_key text, p_score int) returns jsonb language plpgsql security definer set search_path = public as $$
declare t text := _kst_day(); s int := greatest(0, least(coalesce(p_score, 0), 4500)); last timestamptz; prev_top int; prev_name text;
begin
  perform _auth(p_name, p_key);
  perform pg_advisory_xact_lock(hashtext('punch'));
  select last_at into last from punch_scores where day = t and name = p_name;
  if last is not null and last > now() - interval '12 seconds' then return jsonb_build_object('ok', false, 'why', 'too_fast'); end if;
  select name, score into prev_name, prev_top from punch_scores where day = t order by score desc, last_at asc limit 1;
  insert into punch_scores (day, name, score, last_at) values (t, p_name, s, now())
    on conflict (day, name) do update set score = greatest(punch_scores.score, excluded.score), last_at = now();
  return jsonb_build_object('ok', true, 'score', s, 'top', s > 0 and s > coalesce(prev_top, 0), 'prev', prev_name);
end $$;
revoke execute on function public.punch_submit(text, text, int) from public;
grant execute on function public.punch_submit(text, text, int) to anon, authenticated;
notify pgrst, 'reload schema';
