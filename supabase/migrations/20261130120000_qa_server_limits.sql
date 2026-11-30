-- QA H22, H21 y H18 (testeo del 2026-11-20): lo que la interfaz limita, la base no lo limitaba.
-- Con la clave pública y una sesión se podía guardar un nombre de 5.000 caracteres (y se ve en la
-- pantalla de invitación), 200 KB en los ajustes, una zona horaria inventada, una foto de perfil de
-- cualquier web (un píxel de rastreo que verían los de una lista compartida), un enlace
-- `javascript:`, la moneda «XXX», el año 9999 o 300 listas de una vez.
--
-- El perfil se crea solo al registrarse (`handle_new_user`, con el nombre y la foto de Google): una
-- regla que rechazara rompería el registro. Así que en el perfil se **ajusta** lo que llega (el
-- nombre, recortado; la foto que no es de Google, fuera) y solo se **rechaza** lo que nunca llega
-- por el registro (ajustes enormes o una zona que no existe). En los ítems y las listas, `check` y
-- cuotas de siempre.

-- Perfil ------------------------------------------------------------------------------------------

create or replace function public.profiles_normalize()
returns trigger language plpgsql set search_path = '' as $$
declare
  zone text := new.settings ->> 'timezone';
begin
  -- El nombre: sin espacios de más ni saltos de línea, y como mucho 80 caracteres (H18).
  if new.display_name is not null then
    new.display_name := nullif(
      btrim(left(btrim(regexp_replace(new.display_name, '[[:cntrl:]]+', ' ', 'g')), 80)), '');
  end if;
  -- La foto: solo la de Google, que es de donde viene (H22).
  if new.avatar_url is not null
     and new.avatar_url !~ '^https://[a-z0-9-]+\.googleusercontent\.com/' then
    new.avatar_url := null;
  end if;
  -- Los ajustes: pequeños, y una zona que Postgres conozca.
  if length(new.settings::text) > 8000 then
    raise exception 'Los ajustes ocupan demasiado.' using errcode = '22023';
  end if;
  if zone is not null then
    begin
      perform now() at time zone zone;
    exception when others then
      raise exception 'Zona horaria no válida: %', zone using errcode = '22023';
    end;
  end if;
  return new;
end
$$;

create trigger profiles_normalize
  before insert or update on public.profiles
  for each row execute function public.profiles_normalize();

-- Ítems y enlaces -----------------------------------------------------------------------------------

-- Un enlace es una web (H21): React ya neutraliza `javascript:`, pero el feed del calendario, una
-- exportación u otro cliente podrían no hacerlo.
alter table public.items
  add constraint items_url_web check (url is null or url ~* '^https?://'),
  add constraint items_image_url_web check (image_url is null or image_url ~* '^https?://'),
  add constraint items_currency_code check (currency ~ '^[A-Z]{3}$'),
  add constraint items_fields_size check (length(fields::text) <= 16000),
  add constraint items_due_at_range check (
    due_at is null or (due_at >= '1900-01-01' and due_at < '2200-01-01'));

alter table public.item_links
  add constraint item_links_url_web check (url ~* '^https?://'),
  add constraint item_links_currency_code check (currency is null or currency ~ '^[A-Z]{3}$');

-- Cuotas ----------------------------------------------------------------------------------------------

-- Una por persona y otra por lista, muy por encima del uso normal: frenan a quien llena la base a
-- propósito (y con ella, la vista `list_counters`, H19).
create or replace function public.lists_quota()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.lists l where l.owner_id = new.owner_id) >= 1000 then
    raise exception 'Has llegado al máximo de 1.000 listas.' using errcode = '54000';
  end if;
  return new;
end
$$;

create trigger lists_quota
  before insert on public.lists
  for each row execute function public.lists_quota();

create or replace function public.items_quota()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.items i where i.list_id = new.list_id) >= 10000 then
    raise exception 'Esta lista ha llegado al máximo de 10.000 cosas.' using errcode = '54000';
  end if;
  return new;
end
$$;

-- `a_` delante: los triggers corren por orden alfabético, y la cuota va antes que el resto.
create trigger a_items_quota
  before insert on public.items
  for each row execute function public.items_quota();
