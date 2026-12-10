/* 🥊 샌드백 최고점 넓히기 (12-10): 4,500점 → 99,999점. 여러 번 실행해도 안전 */
create or replace function public.punch_submit(p_name text, p_key text, p_score int) returns jsonb language plpgsql security definer set search_path = public as $$
declare t text := _kst_day(); s int := greatest(0, least(coalesce(p_score, 0), 99999)); last timestamptz; prev_top int; prev_name text;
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
notify pgrst, 'reload schema';
