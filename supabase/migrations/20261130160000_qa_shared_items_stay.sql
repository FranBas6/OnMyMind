-- QA, decisión a revisar (testeo del 2026-11-20), elegida por Fran el 2026-11-30 (opción b): en
-- una lista compartida, quien no es su dueño solo puede mover una cosa a otra lista del mismo
-- dueño (o dentro de la misma lista, a una sublista). Así nada sale de las listas de quien la
-- creó sin que se entere: antes, Bea podía pasar el «Pan» de la lista de Ana a una lista privada
-- suya, y Ana lo perdía sin aviso. El dueño sigue moviendo lo suyo a donde quiera. La app ni lo
-- ofrece (`canMoveBetween`); esto es lo que manda.

create or replace function public.items_keep_owner()
returns trigger language plpgsql set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  from_owner uuid;
  to_owner uuid;
begin
  -- Sin sesión (funciones del servidor, el cron), no hay a quién frenar.
  if me is null or new.list_id = old.list_id then
    return new;
  end if;
  select l.owner_id into from_owner from public.lists l where l.id = old.list_id;
  if from_owner = me then
    return new;
  end if;
  select l.owner_id into to_owner from public.lists l where l.id = new.list_id;
  if to_owner is distinct from from_owner then
    raise exception 'Esto es de una lista de otra persona: solo se puede mover entre sus listas.'
      using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger items_keep_owner
  before update of list_id on public.items
  for each row execute function public.items_keep_owner();
