-- QA H19 · La zona del perfil sin `pg_timezone_names` y `list_counters` que no crece por fila: con
-- 100 listas y 1.000 cosas tardaba 26 s y la app se quedaba en blanco. En una transacción que se
-- deshace al final. `pnpm db:test`.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

\set ana '''00000000-0000-4000-a190-00000000000a'''

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data,
                        created_at, updated_at)
values (:ana, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'ana-h19@example.com', '{}', '{"full_name": "Ana"}', now(), now());

-- La zona: la del perfil si Postgres la conoce; si no, o si no hay, Madrid.
update public.profiles set settings = settings || '{"timezone": "America/New_York"}' where id = :ana;
select is(public.user_timezone(:ana), 'America/New_York', 'una zona válida del perfil se respeta');

-- Desde `qa_server_limits` la base ya no deja guardarla; se simula un perfil de antes.
alter table public.profiles disable trigger profiles_normalize;
update public.profiles set settings = settings || '{"timezone": "Marte/Olympus"}' where id = :ana;
alter table public.profiles enable trigger profiles_normalize;
select is(public.user_timezone(:ana), 'Europe/Madrid', 'una zona que no existe vale Madrid');

update public.profiles set settings = settings - 'timezone' where id = :ana;
select is(public.user_timezone(:ana), 'Europe/Madrid', 'sin zona, Madrid');
select is(public.user_timezone(gen_random_uuid()), 'Europe/Madrid', 'sin perfil, Madrid');

-- 100 listas y 1.000 cosas de todos los tipos, con fechas y pagos que se repiten.
insert into public.lists (owner_id, name, color, kind, position)
select :ana, 'Carga ' || g, 'teal', 'list', 1000 + g from generate_series(1, 100) g;

insert into public.items (list_id, created_by, title, kind, status, due_at, recurrence, price_cents,
                          position)
select l.id, :ana, 'Cosa ' || g, k.kind, k.status,
       case when g % 3 = 0 then now() + make_interval(days => g % 40) end,
       case when g % 3 = 0 and k.kind = 'shopping' then 'FREQ=MONTHLY' end,
       case when k.kind = 'shopping' then 100 + g end,
       g
from generate_series(1, 1000) g
cross join lateral (
  select (array['task', 'shopping', 'note', 'event'])[1 + g % 4]::public.item_kind as kind,
         case 1 + g % 4 when 4 then 'upcoming' else 'pending' end as status
) k
cross join lateral (
  select id from public.lists where owner_id = :ana and name = 'Carga ' || (1 + g % 100)
) l;

create function pg_temp.claims(uid uuid) returns text language sql as $$
  select set_config('request.jwt.claims',
                    json_build_object('sub', uid, 'role', 'authenticated')::text, true)
$$;
select pg_temp.claims(:ana);
set local role authenticated;

create temp table timing (started timestamptz, rows integer) on commit drop;
insert into timing select clock_timestamp(), (select count(*) from public.list_counters);
select is((select rows from timing), 104, 'list_counters da una fila por lista (100 + las 4 de inicio)');
-- Con el arreglo, unos 30 ms en un Mac; antes, 26 s. El margen es amplio para no fallar por
-- una máquina lenta, pero muy por debajo del límite de 8 s de `authenticated`.
select cmp_ok(clock_timestamp() - (select started from timing), '<', interval '2 seconds',
              'list_counters con 100 listas y 1.000 cosas tarda menos de 2 s');

select * from finish(true);
rollback;
