-- Şemanın erişim kurallarını dener. Boş bir Postgres'te çalıştır:
--   psql -v ON_ERROR_STOP=1 -f test/sql/odda.sql
create role anon; create role authenticated;
\ir ../../supabase/migrations/20261230060000_odda.sql

create temp table t (k text primary key, v text);
grant all on t to anon;
set role anon;
set request.headers = '{"cf-connecting-ip":"10.0.0.1"}';

do $$
declare
  r jsonb; ali text; kaan text;
  oda jsonb := '{"room":{"width":3},"items":[{"type":"masa"}],"city":{"name":"İzmir"}}';
begin
  -- Tablolar ve iç işlevler kapalı
  begin perform * from odda.users; raise exception 'AÇIK: tablo'; exception when insufficient_privilege then null; end;
  begin perform odda.setup_admin('kaanklcrsln','1234','uzun-bir-parola'); raise exception 'AÇIK: setup_admin'; exception when insufficient_privilege then null; end;

  -- Yönetici adı kurulmadan alınamaz
  r := public.odda_open('kaanklcrsln', '0000'); assert r->>'status' = 'reserved', r::text;
  assert public.odda_open('KAANKLCRSLN', '0000')->>'status' = 'invalid';

  -- Hesap açma, kayıt, sürdürme
  r := public.odda_open('ali', '1111'); assert r->>'status' = 'ok' and r->>'admin' = 'false', r::text;
  ali := r->>'token';
  assert public.odda_exists('ali') and not public.odda_exists('veli');
  r := public.odda_save(ali, oda); assert r->>'version' = '1', r::text;
  assert public.odda_resume(ali)->'room' = oda;
  assert public.odda_save('yok', oda)->>'status' = 'expired';
  assert public.odda_save(ali, '{"a":1}')->>'status' = 'invalid';
  assert public.odda_save(ali, jsonb_set(oda, '{x}', to_jsonb(repeat('a', 400001))))->>'status' = 'large';

  -- Yönetici olmayan göremez
  assert public.odda_admin_unlock(ali, 'uzun-bir-parola')->>'status' = 'denied';
  assert public.odda_admin_users(ali)->>'status' = 'denied';
  assert public.odda_admin_room(ali, 'ali')->>'status' = 'denied';
  assert public.odda_admin_users(null)->>'status' = 'denied';
  insert into t values ('ali', ali);
end $$;

reset role;
select odda.setup_admin('kaanklcrsln', '4321', 'uzun-bir-parola');
set role anon;

do $$
declare r jsonb; ali text := (select v from t where k = 'ali'); kaan text;
begin
  assert public.odda_open('kaanklcrsln', '0000')->>'status' = 'wrong';
  r := public.odda_open('kaanklcrsln', '4321'); assert r->>'admin' = 'true', r::text;
  kaan := r->>'token';
  -- PIN tek başına yetmez
  assert public.odda_admin_users(kaan)->>'status' = 'denied';
  assert public.odda_admin_unlock(kaan, 'yanlis')->>'status' = 'wrong';
  assert public.odda_admin_unlock(kaan, 'uzun-bir-parola')->>'status' = 'ok';
  r := public.odda_admin_users(kaan);
  assert r->>'total' = '2' and jsonb_array_length(r->'users') = 2, r::text;
  assert r::text not like '%hash%', 'özet sızıyor';
  assert public.odda_admin_room(kaan, 'ali')#>>'{room,city,name}' = 'İzmir';
  -- Aynı yetki başka oturuma geçmez
  assert public.odda_admin_users(public.odda_open('kaanklcrsln', '4321')->>'token')->>'status' = 'denied';

  -- Beş yanlıştan sonra doğru PIN de bekler, açık oturum çalışır
  for i in 1..5 loop assert public.odda_open('ali', '9999')->>'status' = 'wrong'; end loop;
  assert public.odda_open('ali', '1111')->>'status' = 'locked';
  assert public.odda_resume(ali)->>'status' = 'ok';
  perform public.odda_close(ali);
  assert public.odda_resume(ali)->>'status' = 'expired';

  -- Aynı bağlantıdan çok hesap açılamaz
  for i in 1..19 loop assert public.odda_open('yeni' || i, '1111')->>'status' = 'ok'; end loop;
  assert public.odda_open('yeni20', '1111')->>'status' = 'busy';
end $$;
reset role;
\echo TAMAM
