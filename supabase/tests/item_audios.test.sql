-- Plan 09, paso 3.1 · Audios: los límites, quién los oye y los añade, el bucket con su tope por
-- persona, las notas protegidas, los huérfanos, borrar la cuenta y duplicar. La misma gente que en
-- `item_files.test.sql`. En una transacción que se deshace al final. `pnpm db:test`.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

\set ana    '''00000000-0000-4000-a910-00000000000a'''
\set bea    '''00000000-0000-4000-a910-00000000000b'''
\set carlos '''00000000-0000-4000-a910-00000000000c'''
\set casa   '''00000000-0000-4000-a910-0000000000a1'''
\set notas  '''00000000-0000-4000-a910-0000000000a2'''
\set poliza '''00000000-0000-4000-a910-0000000000d1'''
\set grifo  '''00000000-0000-4000-a910-0000000000d2'''
\set wifi   '''00000000-0000-4000-a910-0000000000d3'''
\set contrato '''00000000-0000-4000-a910-0000000000d4'''

\set uno  '''00000000-0000-4000-a910-00000000000a/poliza/1.m4a'''
\set dos  '''00000000-0000-4000-a910-00000000000b/poliza/2.webm'''
\set tres '''00000000-0000-4000-a910-00000000000a/contrato/3.m4a'''


insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data,
                        created_at, updated_at)
select id::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', email,
       '{}', jsonb_build_object('full_name', name), now(), now()
from (values (:ana, 'ana-91@example.com', 'Ana'), (:bea, 'bea-91@example.com', 'Bea'),
             (:carlos, 'carlos-91@example.com', 'Carlos')) as u(id, email, name);

create function pg_temp.claims(uid uuid) returns text language sql as $$
  select set_config('request.jwt.claims',
                    json_build_object('sub', uid, 'role', 'authenticated')::text, true)
$$;
\set as_ana 'reset role; select pg_temp.claims(''00000000-0000-4000-a910-00000000000a''); set local role authenticated;'
\set as_bea 'reset role; select pg_temp.claims(''00000000-0000-4000-a910-00000000000b''); set local role authenticated;'
\set as_carlos 'reset role; select pg_temp.claims(''00000000-0000-4000-a910-00000000000c''); set local role authenticated;'

-- Valores con la forma de los de verdad (base64), como en protected_notes.
\set salt   '''c2FsLWRlLTE2LWJ5dGVzIQ=='''
\set iv     '''aXYtZGUtMTItYnl0'''
\set wrap   '''Y2xhdmUtZGUtbGEtY2FqYS1jaWZyYWRhLWNvbi1sYS1jbGF2ZS1wcml2YWRhISE='''
\set check  '''Y29tcHJvYmFkb3ItZGUtMzItYnl0ZXMtc2hhMjU2ISE='''
\set sealed '''dGV4dG8tY2lmcmFkby1kZS1sYS1ub3RhLWRlbC13aWZpLWNvbi1sYS1ldGlxdWV0YQ=='''

:as_ana
insert into public.private_vaults (kdf_iterations, kdf_salt, wrap_iv, wrapped_key, key_check)
values (600000, :salt, :iv, :wrap, :check);
insert into public.lists (id, owner_id, name, color, kind, position) values
  (:casa, :ana, 'Casa', 'coral', 'list', 2000),
  (:notas, :ana, 'Notas', 'teal', 'list', 3000);
insert into public.items (id, list_id, created_by, kind, title, notes, status, position) values
  (:poliza, :casa, :ana, 'task', 'Revisar la póliza del coche', null, 'pending', 1000),
  (:grifo, :casa, :ana, 'task', 'Arreglar el grifo', null, 'pending', 2000),
  (:wifi, :notas, :ana, 'note', 'Wifi de casa', 'Clave: tq8M-29xk-Lp4r', 'pending', 3000),
  (:contrato, :notas, :ana, 'note', 'Contrato del alquiler', 'Firmado el 1 de marzo', 'pending',
   4000);
reset role;
select key_id as ana_key from public.private_vaults where user_id = :ana \gset

-- ─── Añadir: el tipo, la duración, el tamaño y la carpeta ────────────────────────────────────

:as_ana
insert into public.item_audios (item_id, path, mime, size_bytes, duration_ms, peaks, position)
values (:poliza, :uno, 'audio/mp4', 190000, 42000, '{10,80,100,0}', 1000);
select is((select created_by from public.item_audios where path = :uno), :ana::uuid,
  'Ana añade un audio, a su nombre');
select throws_ok(
  format($$insert into public.item_audios (item_id, path, mime, size_bytes, duration_ms)
           values (%L, %L, 'audio/wav', 1000, 1000)$$, :poliza, :ana || '/x.wav'),
  '23514', null, 'un .wav no vale');
select throws_ok(
  format($$insert into public.item_audios (item_id, path, mime, size_bytes, duration_ms)
           values (%L, %L, 'audio/mp4', 1000, 360000)$$, :poliza, :ana || '/x.m4a'),
  '23514', null, 'de seis minutos, tampoco');
select throws_ok(
  format($$insert into public.item_audios (item_id, path, mime, size_bytes, duration_ms)
           values (%L, %L, 'audio/mp4', 11000000, 1000)$$, :poliza, :ana || '/x.m4a'),
  '23514', null, 'ni de más de 10 MB');
select throws_ok(
  format($$insert into public.item_audios (item_id, path, mime, size_bytes, duration_ms, peaks)
           values (%L, %L, 'audio/mp4', 1000, 1000, '{101}')$$, :poliza, :ana || '/x.m4a'),
  '23514', null, 'ni con una onda de más de 100');
select throws_ok(
  format($$insert into public.item_audios (item_id, path, mime, size_bytes, duration_ms)
           values (%L, %L, 'audio/mp4', 1000, 1000)$$, :poliza, :bea || '/x.m4a'),
  '23514', null, 'ni en la carpeta de otra persona');

-- ─── Los de la lista ─────────────────────────────────────────────────────────────────────────

reset role;
insert into public.list_members (list_id, user_id, role, accepted_at, position)
values (:casa, :bea, 'editor', now(), 3000);

:as_bea
insert into public.item_audios (item_id, path, mime, size_bytes, duration_ms, position)
values (:poliza, :dos, 'audio/webm', 60000, 15000, 2000);
select is((select count(*)::integer from public.item_audios where item_id = :poliza), 2,
  'Bea, que está en la lista, ve el de Ana y añade otro');
select ok(public.can_see_audio(:uno), 'y puede escuchar el de Ana');
update public.item_audios set duration_ms = 1 where path = :uno;
select is((select duration_ms from public.item_audios where path = :uno), 42000,
  'un audio no se cambia');
delete from public.item_audios where path = :uno;
insert into public.item_audios (item_id, created_by, path, mime, size_bytes, duration_ms, position)
values (:poliza, :ana, :uno, 'audio/mp4', 190000, 42000, 1000);
select is((select created_by from public.item_audios where path = :uno), :ana::uuid,
  'si quita el de Ana y deshace, vuelve a nombre de Ana');
select throws_ok(
  format($$insert into public.item_audios (item_id, created_by, path, mime, size_bytes, duration_ms)
           values (%L, %L, %L, 'audio/mp4', 1000, 1000)$$, :poliza, :carlos, :carlos || '/x.m4a'),
  '42501', null, 'pero no a nombre de alguien que no está en la lista');

:as_carlos
select is_empty(format('select 1 from public.item_audios where item_id = %L', :poliza),
  'Carlos no ve los audios de una lista que no es suya');
select throws_ok(
  format($$insert into public.item_audios (item_id, path, mime, size_bytes, duration_ms)
           values (%L, %L, 'audio/mp4', 1000, 1000)$$, :poliza, :carlos || '/x.m4a'),
  '42501', null, 'ni los añade');
select ok(not public.can_see_audio(:uno), 'ni los puede escuchar');

-- ─── El directo, como mucho 5 y la misma subida dos veces ────────────────────────────────────

reset role;
update public.items set updated_at = now() - interval '1 day' where id = :grifo;
:as_ana
insert into public.item_audios (id, item_id, path, mime, size_bytes, duration_ms, position)
select ('00000000-0000-4000-a910-0000000000e' || n)::uuid, :grifo, :ana || '/g/' || n || '.m4a',
       'audio/mp4', 1000, 1000, n * 1000
from generate_series(1, 5) n;
select ok((select updated_at > now() - interval '1 minute' from public.items where id = :grifo),
  'añadir un audio toca su cosa, para que el directo avise');
select throws_ok(
  format($$insert into public.item_audios (item_id, path, mime, size_bytes, duration_ms)
           values (%L, %L, 'audio/mp4', 1000, 1000)$$, :grifo, :ana || '/g/6.m4a'),
  '23514', null, 'el sexto no entra');
select lives_ok(
  format($$insert into public.item_audios (id, item_id, path, mime, size_bytes, duration_ms)
           values ('00000000-0000-4000-a910-0000000000e5', %L, %L, 'audio/mp4', 1000, 1000)
           on conflict (id) do nothing$$, :grifo, :ana || '/g/5.m4a'),
  'el quinto, si llega dos veces, no falla');

-- ─── Las notas protegidas ────────────────────────────────────────────────────────────────────

update public.items
set protected = true, notes = null, sealed_notes = :sealed, sealed_iv = :iv,
    sealed_key_id = :'ana_key'
where id = :wifi;
select throws_ok(
  format($$insert into public.item_audios (item_id, path, mime, size_bytes, duration_ms)
           values (%L, %L, 'audio/mp4', 1000, 1000)$$, :wifi, :ana || '/w.m4a'),
  '23514', null, 'una nota protegida no lleva audios');
insert into public.item_audios (item_id, path, mime, size_bytes, duration_ms)
values (:contrato, :tres, 'audio/mp4', 1000, 1000);
select throws_ok(
  format($$update public.items set protected = true, notes = null, sealed_notes = %L,
           sealed_iv = %L, sealed_key_id = %L where id = %L$$,
         :sealed, :iv, :'ana_key', :contrato),
  '23514', null, 'y una nota con audios no se protege');

-- ─── El bucket y el espacio ──────────────────────────────────────────────────────────────────

reset role;
select results_eq(
  $$select public, file_size_limit, allowed_mime_types = public.item_audio_types()
    from storage.buckets where id = 'item-audios'$$,
  $$values (false, 10485760::bigint, true)$$,
  'el bucket es privado, de 10 MB y con los mismos tipos');

:as_ana
select lives_ok(
  format($$insert into storage.objects (bucket_id, name, owner) values ('item-audios', %L, %L)$$,
         :ana || '/poliza/hueco.m4a', :ana),
  'con sitio, Ana sube un audio a su carpeta');
select throws_ok(
  format($$insert into storage.objects (bucket_id, name, owner) values ('item-audios', %L, %L)$$,
         :bea || '/poliza/x.m4a', :ana),
  '42501', null, 'pero no a la de Bea');

reset role;
insert into storage.objects (bucket_id, name, owner, created_at, metadata) values
  ('item-audios', :uno, :ana, now() - interval '1 hour', '{"size": 190000}'),
  ('item-audios', :ana || '/poliza/viejo.m4a', :ana, now() - interval '1 hour',
   '{"size": 52428800}');
:as_ana
select results_eq('select used_bytes, max_bytes from public.audio_space()',
  $$values (52618800::bigint, 52428800::bigint)$$, 'audio_space suma lo de su carpeta');
select throws_ok(
  format($$insert into storage.objects (bucket_id, name, owner) values ('item-audios', %L, %L)$$,
         :ana || '/poliza/otro.m4a', :ana),
  '42501', null, 'con los 50 MB llenos, no sube más');
:as_bea
select lives_ok(
  format($$insert into storage.objects (bucket_id, name, owner) values ('item-audios', %L, %L)$$,
         :bea || '/poliza/b.webm', :bea),
  'y el tope de Ana no es el de Bea');

-- ─── Los huérfanos, borrar la cuenta, duplicar y borrar ──────────────────────────────────────

:as_ana
select results_eq('select public.orphan_audios()',
  format('values (%L)', :ana || '/poliza/viejo.m4a'),
  'huérfano, solo el que no usa nadie y no se acaba de subir');
select is((select count(*)::integer from public.own_audios()), 3,
  'own_audios da todos los de su carpeta');
select throws_ok('select public.delete_own_account()', '55000', null,
  'con audios en el bucket, la cuenta no se borra');

select public.duplicate_list(:casa, 'Casa (2)') as result \gset
select is(
  (select jsonb_agg((a ->> 'duration_ms')::integer order by (a ->> 'position')::integer)
   from jsonb_array_elements(:'result'::jsonb -> 'audios') a
   where (a ->> 'item_id')::uuid = (select id from public.items
                                    where list_id = (:'result'::jsonb ->> 'list_id')::uuid
                                      and title = 'Revisar la póliza del coche')),
  '[42000, 15000]'::jsonb, 'duplicar devuelve los dos audios, en su orden');

delete from public.items where id = :poliza;
select is_empty(format('select 1 from public.item_audios where item_id = %L', :poliza),
  'borrar la cosa se lleva sus audios');

select * from finish(true);
rollback;
