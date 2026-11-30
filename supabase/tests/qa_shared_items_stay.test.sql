-- QA · En una lista compartida, quien no es su dueño solo mueve cosas entre listas del mismo dueño
-- (opción b de Fran, 2026-11-30). Ana comparte «Súper» y «Casa» con Bea. En una transacción que
-- se deshace al final. `pnpm db:test`.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

\set ana '''00000000-0000-4000-a910-00000000000a'''
\set bea '''00000000-0000-4000-a910-00000000000b'''
\set super '''00000000-0000-4000-a910-0000000000c1'''
\set casa '''00000000-0000-4000-a910-0000000000c2'''
\set privada '''00000000-0000-4000-a910-0000000000c3'''
\set suya '''00000000-0000-4000-a910-0000000000c4'''
\set pan '''00000000-0000-4000-a910-0000000000e1'''
\set leche '''00000000-0000-4000-a910-0000000000e2'''

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data,
                        created_at, updated_at)
select id::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', email,
       '{}', jsonb_build_object('full_name', name), now(), now()
from (values (:ana, 'ana-qa91@example.com', 'Ana'), (:bea, 'bea-qa91@example.com', 'Bea'))
  as u(id, email, name);

create function pg_temp.claims(uid uuid) returns text language sql as $$
  select set_config('request.jwt.claims',
                    json_build_object('sub', uid, 'role', 'authenticated')::text, true)
$$;
\set as_ana 'reset role; select pg_temp.claims(''00000000-0000-4000-a910-00000000000a''); set local role authenticated;'
\set as_bea 'reset role; select pg_temp.claims(''00000000-0000-4000-a910-00000000000b''); set local role authenticated;'

:as_ana
insert into public.lists (id, owner_id, name, color, kind, position)
values (:super, :ana, 'Súper QA', 'blue', 'shopping', 9000),
       (:casa, :ana, 'Casa QA', 'coral', 'list', 9001),
       (:privada, :ana, 'Privada QA', 'teal', 'list', 9002);
insert into public.items (id, list_id, kind, title, status, created_by)
values (:pan, :super, 'shopping', 'Pan', 'pending', :ana),
       (:leche, :super, 'shopping', 'Leche', 'pending', :ana);
select invite_token as t1 from public.create_list_invite(:super) \gset
select invite_token as t2 from public.create_list_invite(:casa) \gset

:as_bea
select public.accept_list_invite(:'t1');
select public.accept_list_invite(:'t2');
insert into public.lists (id, owner_id, name, color, kind, position)
values (:suya, :bea, 'Lo mío QA', 'green', 'list', 9003);

select throws_ok(
  format('update public.items set list_id = %L where id = %L', :suya, :pan),
  '42501', null,
  'Bea no puede sacar el pan de la lista de Ana a una suya');
select is((select list_id from public.items where id = :pan), :super::uuid, 'el pan sigue en Súper');

update public.items set list_id = :casa where id = :pan;
select is((select list_id from public.items where id = :pan), :casa::uuid,
          'pero sí moverlo a otra lista de Ana que comparte con ella');

update public.items set title = 'Pan de molde' where id = :pan;
select is((select title from public.items where id = :pan), 'Pan de molde',
          'editarlo sin moverlo, como siempre');

:as_ana
update public.items set list_id = :privada where id = :leche;
select is((select list_id from public.items where id = :leche), :privada::uuid,
          'Ana mueve lo suyo a donde quiera, también a una lista que no comparte');

select * from finish();
rollback;
