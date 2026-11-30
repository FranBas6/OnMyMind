-- QA H19 (testeo del 2026-11-20): `list_counters` tardaba 0,8 s con 8 listas, 6,7 s con 50 y
-- pasaba del límite de 8 s hacia las 60 listas o las 1.000 cosas, y la app entera se quedaba en
-- blanco. Dos causas:
--
-- 1. `user_timezone` y `start_of_user_day` buscaban la zona del perfil en
--    `pg_catalog.pg_timezone_names`, que lee la base de zonas entera: ~34 ms por llamada. Ahora se
--    comprueba usándola (`now() at time zone`); si no es válida, `Europe/Madrid`, como antes.
--    `user_timezone` también se usa fila a fila en los avisos, el resumen de Hoy y el calendario.
-- 2. La vista hacía `cross join (select start_of_user_day() as today) d`: el planificador aplanaba
--    la subconsulta y llamaba a la función en cada fila y en cada `filter` que usa `d.today`. Con
--    `offset 0` la subconsulta no se aplana y se calcula una vez.

create or replace function public.user_timezone(p_user_id uuid)
returns text language plpgsql stable set search_path = '' as $$
declare
  zone text;
begin
  select p.settings ->> 'timezone' into zone from public.profiles p where p.id = p_user_id;
  if zone is null or zone = '' then
    return 'Europe/Madrid';
  end if;
  -- Una zona que Postgres no conoce da error: entonces, la de siempre.
  perform now() at time zone zone;
  return zone;
exception when others then
  return 'Europe/Madrid';
end
$$;

create or replace function public.start_of_user_day()
returns timestamptz language sql stable set search_path = '' as $$
  select date_trunc('day', now() at time zone zone.name) at time zone zone.name
  from (select public.user_timezone((select auth.uid())) as name) zone
$$;

create or replace view public.list_counters
with (security_invoker = true) as
select
  l.id as list_id,
  (count(i.id) filter (where i.completed_at is null and i.kind <> 'note'
    and not coalesce(p.choose_one, false)
    and not (i.kind = 'event' and i.recurrence is null and i.due_at < d.today))
   + count(distinct i.parent_id) filter (where i.completed_at is null and p.choose_one
    and not (i.kind = 'event' and i.recurrence is null and i.due_at < d.today)))::integer
    as pending_count,
  (count(i.id) filter (where i.completed_at is not null
    or (i.kind = 'event' and i.recurrence is null and i.due_at < d.today)))::integer
    as done_count,
  (coalesce(sum(i.price_cents) filter (where i.kind = 'shopping' and i.completed_at is null
    and i.currency = 'EUR' and not coalesce(p.choose_one, false)), 0)
   + max(o.cents))::integer
    as pending_price_cents,
  (count(i.id) filter (where i.kind = 'note' and not coalesce(p.choose_one, false)))::integer
    as notes_count,
  max(k.notes)::integer as note_total,
  max(k.tasks)::integer as task_total,
  max(k.shopping)::integer as shopping_total,
  max(k.events)::integer as event_total,
  (count(i.id) filter (where i.kind = 'shopping' and i.completed_at is null
    and i.due_at is not null))::integer
    as payment_count,
  (count(i.id) filter (where i.kind = 'shopping' and i.completed_at is null and i.trial
    and i.due_at >= d.today + interval '1 day'))::integer
    as trial_count,
  case when bool_or(i.kind = 'shopping' and i.completed_at is null and i.due_at is not null
                    and i.recurrence is not null) then
    round(coalesce(sum(i.price_cents * public.recurrence_per_year(i.recurrence))
      filter (where i.kind = 'shopping' and i.completed_at is null and i.due_at is not null
        and i.recurrence is not null and i.currency = 'EUR'
        and not (i.trial and i.due_at >= d.today + interval '1 day')), 0))::integer
  end
    as yearly_cents,
  (coalesce(sum(i.price_cents) filter (where i.kind = 'shopping' and i.completed_at is null
    and i.currency = 'EUR' and not coalesce(p.choose_one, false)
    and (i.recurrence is null or i.due_at is null)), 0)
   + max(o.cents))::integer
    as once_cents
from public.lists l
cross join (select public.start_of_user_day() as today offset 0) d
cross join lateral (
  select coalesce(sum(
    case
      when e.id is not null then
        case when e.kind = 'shopping' and e.currency = 'EUR' then e.price_cents end
      else (
        select min(c.price_cents) from public.items c
        where c.parent_id = s.id and c.kind = 'shopping' and c.completed_at is null
          and c.currency = 'EUR' and c.price_cents is not null
      )
    end), 0) as cents
  from public.items s
  left join public.items e
    on e.id = s.chosen_id and e.parent_id = s.id and e.completed_at is null
  where s.list_id = l.id and s.kind = 'sublist' and s.choose_one
    and public.is_active_sublist_status(s.status)
) o
cross join lateral (
  select
    count(*) filter (where x.kind = 'note') as notes,
    count(*) filter (where x.kind = 'task') as tasks,
    count(*) filter (where x.kind = 'shopping') as shopping,
    count(*) filter (where x.kind = 'event') as events
  from public.items x
  where x.list_id = l.id
) k
left join (
  public.items i
  left join public.items p on p.id = i.parent_id
) on i.list_id = l.id
   and i.kind <> 'sublist'
   and (i.parent_id is null or public.is_active_sublist_status(p.status))
group by l.id;
