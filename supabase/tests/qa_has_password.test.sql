-- QA H44 · `has_password`: si tu cuenta tiene contraseña (para pedir la actual al cambiarla), sin
-- enseñar nada más y solo de la tuya. En una transacción que se deshace al final. `pnpm db:test`.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_app_meta_data,
                        raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-4000-a440-00000000000a', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'ana-h44@example.com', crypt('una-clave-1', gen_salt('bf')),
   '{}', '{}', now(), now()),
  ('00000000-0000-4000-a440-00000000000b', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'bea-h44@example.com', '', '{}', '{}', now(), now());

create function pg_temp.claims(uid uuid) returns text language sql as $$
  select set_config('request.jwt.claims',
                    json_build_object('sub', uid, 'role', 'authenticated')::text, true)
$$;

select pg_temp.claims('00000000-0000-4000-a440-00000000000a');
set local role authenticated;
select is(public.has_password(), true, 'Ana entró con contraseña: la tiene');
select is(public.verify_current_password('una-clave-1'), true, 'su contraseña actual se reconoce');
select is(public.verify_current_password('otra-clave'), false, 'otra, no');

reset role;
select pg_temp.claims('00000000-0000-4000-a440-00000000000b');
set local role authenticated;
select is(public.has_password(), false, 'Bea entró con un código o con Google: no tiene');
select is(public.verify_current_password(''), false, 'sin contraseña, ninguna vale');

reset role;
set local role anon;
select throws_ok('select public.has_password()', '42501', null, 'sin sesión no se puede preguntar');
select throws_ok($$select public.verify_current_password('una-clave-1')$$, '42501', null,
                 'ni comprobar una contraseña');

reset role;
select * from finish(true);
rollback;
