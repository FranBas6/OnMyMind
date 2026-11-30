-- QA H22, H21 y H18 · Lo que la interfaz limita, también en la base: el perfil se ajusta (para no
-- romper el registro), lo demás se rechaza. En una transacción que se deshace al final.
-- `pnpm db:test`.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

\set ana '''00000000-0000-4000-a220-00000000000a'''
\set casa '''00000000-0000-4000-a220-0000000000c1'''

-- El registro con Google sigue funcionando aunque el nombre sea larguísimo o la foto, de otra web.
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data,
                        created_at, updated_at)
values (:ana, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'ana-h22@example.com', '{}',
        json_build_object('full_name', repeat('Ana ', 50),
                          'avatar_url', 'https://rastreador.example/pixel.gif')::jsonb,
        now(), now());
select cmp_ok((select char_length(display_name) from public.profiles where id = :ana), '<=', 80,
              'un nombre larguísimo al registrarse se recorta a 80, sin romper el registro');
select is((select avatar_url from public.profiles where id = :ana), null,
          'una foto que no es de Google se descarta');

update public.profiles set display_name = E'  Ana\n<script>  ', avatar_url =
  'https://lh3.googleusercontent.com/a/foto' where id = :ana;
select is((select display_name from public.profiles where id = :ana), 'Ana <script>',
          'sin saltos de línea ni espacios de más');
select is((select avatar_url from public.profiles where id = :ana),
          'https://lh3.googleusercontent.com/a/foto', 'la de Google se queda');

select throws_ok(
  $$update public.profiles set settings = settings || '{"timezone": "Marte/Olympus"}'
    where id = '00000000-0000-4000-a220-00000000000a'$$,
  '22023', null, 'una zona horaria que no existe no se guarda');
select lives_ok(
  $$update public.profiles set settings = settings || '{"timezone": "America/New_York"}'
    where id = '00000000-0000-4000-a220-00000000000a'$$, 'una que existe, sí');
select throws_ok(
  $$update public.profiles set settings = settings || jsonb_build_object('basura', repeat('x', 9000))
    where id = '00000000-0000-4000-a220-00000000000a'$$,
  '22023', null, 'unos ajustes de más de 8 KB no se guardan');

-- Ítems.
insert into public.lists (id, owner_id, name, color, kind, position)
values (:casa, :ana, 'Casa H22', 'coral', 'list', 9000);

create function pg_temp.add(extra jsonb) returns void language sql as $$
  insert into public.items (list_id, created_by, title, kind, status, url, image_url, currency,
                            fields, due_at)
  select '00000000-0000-4000-a220-0000000000c1', '00000000-0000-4000-a220-00000000000a', 'x',
         'task', 'pending', extra ->> 'url', extra ->> 'image_url',
         coalesce(extra ->> 'currency', 'EUR'), coalesce(extra -> 'fields', '{}'),
         (extra ->> 'due_at')::timestamptz
$$;

select throws_ok($$select pg_temp.add('{"url": "javascript:alert(1)"}')$$, '23514', null,
                 'un enlace javascript: no se guarda (H21)');
select lives_ok($$select pg_temp.add('{"url": "https://www.ikea.com/es"}')$$, 'uno web, sí');
select throws_ok($$select pg_temp.add('{"image_url": "data:image/png;base64,AAAA"}')$$, '23514',
                 null, 'una foto que no es una web, no');
select throws_ok($$select pg_temp.add('{"currency": "eur"}')$$, '23514', null,
                 'una moneda que no son tres mayúsculas, no');
select throws_ok($$select pg_temp.add(jsonb_build_object('fields',
                   jsonb_build_object('x', repeat('x', 20000))))$$, '23514', null,
                 'unos campos de más de 16 KB, no');
select throws_ok($$select pg_temp.add('{"due_at": "9999-12-31T00:00:00Z"}')$$, '23514', null,
                 'una fecha del año 9999, no');
select throws_ok(
  $$insert into public.item_links (item_id, url)
    select id, 'javascript:alert(1)' from public.items
    where list_id = '00000000-0000-4000-a220-0000000000c1' limit 1$$,
  '23514', null, 'tampoco en los enlaces de una cosa');

-- Cuotas: con 1.000 listas, la 1.001 no entra.
insert into public.lists (owner_id, name, color, kind, position)
select :ana, 'Carga ' || g, 'teal', 'list', g from generate_series(1, 1000 - (
  select count(*)::integer from public.lists where owner_id = :ana)) g;
select throws_ok(
  $$insert into public.lists (owner_id, name, color, kind, position)
    values ('00000000-0000-4000-a220-00000000000a', 'Una más', 'teal', 'list', 1)$$,
  '54000', null, 'no más de 1.000 listas por persona');

select * from finish(true);
rollback;
