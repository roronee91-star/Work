/* ⛄ 눈사람 마당 옮기기 (11-29): 눈싸움장 서쪽 → 정문 앞 광장 가운데(대형 트리 · 분수 자리)
   - 눈사람 놓는 자리 검사를 '광장 가운데 둥근 눈밭'으로 바꿈 (x 0, z 17에서 5.6m 안, 둘레 낮은 나무 울타리)
   - 예전 마당에 있던 눈사람은 새 마당 안으로 옮겨 줌
   Supabase → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전. */
create or replace function public.snowman_add(p_name text, p_key text, p_x real, p_z real, p_r1 real, p_r2 real, p_ry real, p_face text) returns snowmen language plpgsql security definer set search_path = public as $$
declare s snowmen; d double precision := sqrt(p_x * p_x + (p_z - 17) * (p_z - 17));
begin
  perform _auth(p_name, p_key);
  perform pg_advisory_xact_lock(hashtext('snowmen'));
  if (select count(*) from snowmen where owner = p_name) >= 3 then raise exception 'too_many'; end if;
  if (select count(*) from snowmen) >= 30 then raise exception 'yard_full'; end if;
  if d > 5.6 then raise exception 'bad_place'; end if;
  if p_r1 < 0.25 or p_r1 > 0.5 or p_r2 < 0.14 or p_r2 > p_r1 then raise exception 'bad_size'; end if;
  if p_face is null or left(p_face, 22) <> 'data:image/png;base64,' or char_length(p_face) > 60000 then raise exception 'bad_face'; end if;
  insert into snowmen (owner, x, z, r1, r2, ry, face) values (p_name, p_x, p_z, p_r1, p_r2, coalesce(p_ry, 0), p_face) returning * into s;
  return s;
end $$;
grant execute on function public.snowman_add(text, text, real, real, real, real, real, text) to anon, authenticated;

/* 예전 마당(새 마당 밖)에 있던 눈사람 → 새 마당 안으로 (안쪽 · 바깥쪽 고리에 번갈아) */
with old as (
  select id, row_number() over (order by created_at, id) - 1 as n from snowmen
  where sqrt(x * x + (z - 17) * (z - 17)) >  5.6
), pos as (
  select id, n * 2.4 + 0.4 as a, case n % 3 when 0 then 1.6 when 1 then 3.3 else 4.6 end as r from old
)
update snowmen s set x = round((cos(p.a) * p.r)::numeric, 2), z = round((17 + sin(p.a) * p.r)::numeric, 2) from pos p where s.id = p.id;

notify pgrst, 'reload schema';
select id, owner, x, z from snowmen order by id;
