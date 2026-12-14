-- QA H39 · La copia de la foto de la web (`web_image_path`): se olvida al cambiar el enlace, la ven
-- los de la lista y no la borra la limpieza mientras se usa. En una transacción que se deshace.
-- `pnpm db:test`.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

\set ana '''00000000-0000-4000-a390-00000000000a'''
\set bea '''00000000-0000-4000-a390-00000000000b'''
\set carlos '''00000000-0000-4000-a390-00000000000c'''
\set lista '''00000000-0000-4000-a390-0000000000c1'''
\set tele '''00000000-0000-4000-a390-0000000000e1'''

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data,
                        created_at, updated_at)
select id::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', email,
       '{}', jsonb_build_object('full_name', name), now(), now()
from (values (:ana, 'ana-h39@example.com', 'Ana'), (:bea, 'bea-h39@example.com', 'Bea'),
             (:carlos, 'carlos-h39@example.com', 'Carlos')) as u(id, email, name);

create function pg_temp.claims(uid uuid) returns text language sql as $$
  select set_config('request.jwt.claims',
                    json_build_object('sub', uid, 'role', 'authenticated')::text, true)
$$;
\set as_ana 'reset role; select pg_temp.claims(''00000000-0000-4000-a390-00000000000a''); set local role authenticated;'
\set as_bea 'reset role; select pg_temp.claims(''00000000-0000-4000-a390-00000000000b''); set local role authenticated;'
\set as_carlos 'reset role; select pg_temp.claims(''00000000-0000-4000-a390-00000000000c''); set local role authenticated;'

:as_ana
insert into public.lists (id, owner_id, name, color, kind, position)
values (:lista, :ana, 'Compras H39', 'blue', 'shopping', 9000);
insert into public.items (id, list_id, kind, title, status, created_by, url, image_url)
values (:tele, :lista, 'shopping', 'Tele', 'pending', :ana, 'https://tienda.example/tele',
        'https://cdn.tienda.example/tele.jpg');
select invite_token as token from public.create_list_invite(:lista) \gset
:as_bea
select public.accept_list_invite(:'token');

-- Bea la ve primero y la copia (a su carpeta).
update public.items set web_image_path = :'bea' || '/' || :'tele' || '/copia.webp' where id = :tele;
select is((select web_image_path from public.items where id = :tele),
          :'bea' || '/' || :'tele' || '/copia.webp', 'la copia se guarda');

:as_ana
select ok(public.can_see_photo(:'bea' || '/' || :'tele' || '/copia-thumb.webp'),
          'Ana, que está en la lista, ve la copia (y su miniatura)');
:as_carlos
select ok(not public.can_see_photo(:'bea' || '/' || :'tele' || '/copia.webp'),
          'Carlos, que no está, no');

:as_ana
update public.items set title = 'Tele grande' where id = :tele;
select isnt((select web_image_path from public.items where id = :tele), null,
            'cambiar otra cosa no la toca');
update public.items set image_url = 'https://cdn.tienda.example/otra.jpg' where id = :tele;
select is((select web_image_path from public.items where id = :tele), null,
          'otra foto de la web deja vieja la copia: fuera');

select * from finish();
rollback;
