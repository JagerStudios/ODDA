-- ODDA veritabanı.
--
-- Site herkese açık olduğu için tarayıcıdaki anahtar da herkese açıktır. Bu yüzden
-- tablolar API'ye kapalı "odda" şemasında durur; tarayıcı yalnızca aşağıdaki
-- public.odda_* işlevlerini çağırabilir. PIN, oturum ve yönetici denetimi buradadır.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create schema odda;
revoke all on schema odda from public, anon, authenticated;

create table odda.users (
  nick text primary key check (char_length(nick) between 2 and 24),
  pin_hash text,                       -- boşsa hesap henüz kurulmamıştır, kimse giremez
  room jsonb,
  version integer not null default 0,
  fails integer not null default 0,
  locked_until timestamptz,
  is_admin boolean not null default false,
  admin_hash text,
  admin_fails integer not null default 0,
  admin_locked_until timestamptz,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table odda.sessions (
  token_hash bytea primary key,        -- anahtarın kendisi saklanmaz
  nick text not null references odda.users on delete cascade,
  expires_at timestamptz not null default now() + interval '30 days',
  admin_until timestamptz
);
create index on odda.sessions (nick);

-- Aynı bağlantıdan arka arkaya deneme ve hesap açmayı sınırlar. Bir gün sonra silinir.
create table odda.attempts (
  ip_hash bytea not null,
  kind text not null,
  at timestamptz not null default now()
);
create index on odda.attempts (ip_hash, kind, at);

alter table odda.users enable row level security;
alter table odda.sessions enable row level security;
alter table odda.attempts enable row level security;

-- ---- İç işlevler ----

create function odda.token_hash(p_token text) returns bytea
language sql immutable set search_path = '' as $$
  select extensions.digest(coalesce(p_token, ''), 'sha256')
$$;

create function odda.client_ip() returns bytea
language sql stable set search_path = '' as $$
  select extensions.digest(
    nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip', 'sha256')
$$;

create function odda.too_many(p_kind text, p_max integer) returns boolean
language sql stable set search_path = '' as $$
  select count(*) >= p_max from odda.attempts
  where ip_hash = odda.client_ip() and kind = p_kind and at > now() - interval '1 hour'
$$;

create function odda.note_attempt(p_kind text) returns void
language plpgsql set search_path = '' as $$
begin
  delete from odda.attempts where at < now() - interval '1 day';
  if odda.client_ip() is not null then
    insert into odda.attempts (ip_hash, kind) values (odda.client_ip(), p_kind);
  end if;
end $$;

-- Beşinci yanlıştan sonra 15, 30, sonra 60 dakika bekletir.
create function odda.lock_time(p_fails integer) returns timestamptz
language sql stable set search_path = '' as $$
  select case when p_fails >= 5
    then now() + least(60, 15 * power(2, least(p_fails, 10) - 5)) * interval '1 minute' end
$$;

create function odda.session_nick(p_token text) returns text
language sql stable set search_path = '' as $$
  select nick from odda.sessions
  where token_hash = odda.token_hash(p_token) and expires_at > now()
$$;

create function odda.is_admin_session(p_token text) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from odda.sessions s join odda.users u using (nick)
    where s.token_hash = odda.token_hash(p_token)
      and s.expires_at > now() and s.admin_until > now() and u.is_admin)
$$;

-- Yönetici hesabını kurar ya da PIN ve parolasını yeniler. Yalnızca SQL Editor'den çalışır.
create function odda.setup_admin(p_nick text, p_pin text, p_password text) returns text
language plpgsql set search_path = '' as $$
begin
  if p_pin !~ '^[0-9]{4}$' then raise exception 'PIN dört rakam olmalı.'; end if;
  if char_length(p_password) < 12 then raise exception 'Yönetici parolası en az 12 karakter olmalı.'; end if;
  update odda.users set
    pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 10)),
    admin_hash = extensions.crypt(p_password, extensions.gen_salt('bf', 12)),
    fails = 0, locked_until = null, admin_fails = 0, admin_locked_until = null
  where nick = p_nick and is_admin;
  if not found then raise exception 'Böyle bir yönetici hesabı yok.'; end if;
  delete from odda.sessions where nick = p_nick;
  return 'Yönetici hesabı hazır.';
end $$;

-- ---- Sitenin çağırdığı işlevler ----
-- Beklenen sonuçlar hata yerine "status" ile döner: hata, yanlış deneme sayacını da geri alırdı.

create function public.odda_exists(p_nick text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from odda.users where nick = p_nick)
$$;

create function public.odda_open(p_nick text, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  u odda.users;
  token text;
begin
  if p_nick is null or p_pin is null or p_nick !~ '^[^[:space:][:cntrl:]<>"''&/\\]{2,24}$'
     or p_nick <> lower(p_nick) or p_pin !~ '^[0-9]{4}$' then
    return jsonb_build_object('status', 'invalid');
  end if;
  if odda.too_many('pin', 30) then return jsonb_build_object('status', 'busy'); end if;

  select * into u from odda.users where nick = p_nick for update;
  if not found then
    if odda.too_many('new', 20) then return jsonb_build_object('status', 'busy'); end if;
    insert into odda.users (nick, pin_hash)
      values (p_nick, extensions.crypt(p_pin, extensions.gen_salt('bf', 10)))
      on conflict do nothing returning * into u;
    -- Aynı anda başkası aldıysa ikinci istek yeniden denemeli.
    if u.nick is null then return jsonb_build_object('status', 'busy'); end if;
    perform odda.note_attempt('new');
  else
    if u.pin_hash is null then return jsonb_build_object('status', 'reserved'); end if;
    if u.locked_until > now() then
      return jsonb_build_object('status', 'locked', 'until', u.locked_until);
    end if;
    if extensions.crypt(p_pin, u.pin_hash) <> u.pin_hash then
      perform odda.note_attempt('pin');
      update odda.users set fails = fails + 1, locked_until = odda.lock_time(fails + 1)
        where nick = p_nick;
      return jsonb_build_object('status', 'wrong');
    end if;
    update odda.users set fails = 0, locked_until = null, last_seen_at = now() where nick = p_nick;
  end if;

  delete from odda.sessions where expires_at < now();
  token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into odda.sessions (token_hash, nick) values (odda.token_hash(token), p_nick);
  return jsonb_build_object('status', 'ok', 'token', token, 'nick', p_nick,
    'room', u.room, 'version', u.version, 'admin', u.is_admin);
end $$;

create function public.odda_resume(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u odda.users;
begin
  update odda.users set last_seen_at = now()
    where nick = odda.session_nick(p_token) returning * into u;
  if u.nick is null then return jsonb_build_object('status', 'expired'); end if;
  return jsonb_build_object('status', 'ok', 'nick', u.nick, 'room', u.room,
    'version', u.version, 'admin', u.is_admin);
end $$;

create function public.odda_save(p_token text, p_room jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  if p_room is null or jsonb_typeof(p_room -> 'room') is distinct from 'object'
     or jsonb_typeof(p_room -> 'items') is distinct from 'array' then
    return jsonb_build_object('status', 'invalid');
  end if;
  if octet_length(p_room::text) > 400000 then return jsonb_build_object('status', 'large'); end if;
  update odda.users set room = p_room, version = version + 1, last_seen_at = now()
    where nick = odda.session_nick(p_token) returning version into v;
  if v is null then return jsonb_build_object('status', 'expired'); end if;
  return jsonb_build_object('status', 'ok', 'version', v);
end $$;

create function public.odda_close(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from odda.sessions where token_hash = odda.token_hash(p_token)
$$;

-- Yönetici sekmesi, PIN'den ayrı bir parolayla iki saatliğine açılır.
create function public.odda_admin_unlock(p_token text, p_password text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u odda.users;
begin
  select * into u from odda.users
    where nick = odda.session_nick(p_token) and is_admin for update;
  if not found or u.admin_hash is null then return jsonb_build_object('status', 'denied'); end if;
  if u.admin_locked_until > now() then
    return jsonb_build_object('status', 'locked', 'until', u.admin_locked_until);
  end if;
  if extensions.crypt(coalesce(p_password, ''), u.admin_hash) <> u.admin_hash then
    update odda.users set admin_fails = admin_fails + 1,
      admin_locked_until = odda.lock_time(admin_fails + 1) where nick = u.nick;
    return jsonb_build_object('status', 'wrong');
  end if;
  update odda.users set admin_fails = 0, admin_locked_until = null where nick = u.nick;
  update odda.sessions set admin_until = now() + interval '2 hours'
    where token_hash = odda.token_hash(p_token);
  return jsonb_build_object('status', 'ok');
end $$;

create function public.odda_admin_users(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not odda.is_admin_session(p_token) then return jsonb_build_object('status', 'denied'); end if;
  return jsonb_build_object('status', 'ok',
    'total', (select count(*) from odda.users where pin_hash is not null),
    'users', (select coalesce(jsonb_agg(t order by t.seen desc), '[]') from (
      select nick, created_at as created, last_seen_at as seen, room is not null as "hasRoom",
        case when jsonb_typeof(room -> 'items') = 'array' then jsonb_array_length(room -> 'items') else 0 end as items,
        room #>> '{city,name}' as city
      from odda.users where pin_hash is not null order by last_seen_at desc limit 500) t));
end $$;

create function public.odda_admin_room(p_token text, p_nick text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not odda.is_admin_session(p_token) then return jsonb_build_object('status', 'denied'); end if;
  return jsonb_build_object('status', 'ok', 'room', (select room from odda.users where nick = p_nick));
end $$;

-- ---- Yetkiler ----
revoke all on all tables in schema odda from public, anon, authenticated;
revoke all on all functions in schema odda from public, anon, authenticated;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname like 'odda\_%'
  loop
    execute format('revoke all on function %s from public, authenticated', f);
    execute format('grant execute on function %s to anon', f);
  end loop;
end $$;

-- Yönetici nickname'i ayrılır: setup_admin çalışana kadar kimse bu adla giremez ya da hesap açamaz.
insert into odda.users (nick, is_admin) values ('kaanklcrsln', true);
