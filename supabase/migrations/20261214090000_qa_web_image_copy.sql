-- QA H39 (testeo del 2026-11-20), segunda parte: las fotos de producto se cargaban directamente de
-- las tiendas (`items.image_url`), así que ver una compra con foto le mandaba a Amazon, MediaMarkt
-- o la tienda que fuera la IP de quien la miraba, también a quien comparte la lista contigo. Ahora
-- la app copia esa foto una vez a Storage (`item-images`, como las propias) y la enseña desde ahí:
-- `web_image_path`. `image_url` se queda como de dónde salió («De la web», diseño 15).

alter table public.items add column web_image_path text;

comment on column public.items.web_image_path is
  'La copia en Storage de la foto de la página del enlace (image_url): lo que se enseña (QA H39).';

-- Otra foto de la web (otro enlace, o quitarla) deja vieja la copia: fuera, y la limpia
-- `orphan_photos`. Si llegan las dos a la vez (la copia de la nueva), se respeta.
create or replace function public.items_web_image_reset()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.image_url is distinct from old.image_url
     and new.web_image_path is not distinct from old.web_image_path then
    new.web_image_path := null;
  end if;
  return new;
end
$$;

create trigger items_web_image_reset
  before update of image_url on public.items
  for each row execute function public.items_web_image_reset();

-- Quién la ve: lo mismo que una foto propia (quien está en la lista).
create or replace function public.can_see_photo(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  with photo as (select regexp_replace(p_name, '-thumb(\.[a-z0-9]+)$', '\1', 'i') as path)
  select exists (
    select 1 from public.items i, photo
    where (i.image_path = photo.path or i.web_image_path = photo.path)
      and public.is_list_member(i.list_id)
  ) or exists (
    select 1 from public.item_images g join public.items i on i.id = g.item_id, photo
    where g.path = photo.path and public.is_list_member(i.list_id)
  )
$$;

-- Lo que ya no usa nadie, también las copias de la web.
create or replace function public.orphan_photos()
returns setof text language sql stable security definer set search_path = '' as $$
  with paths as (
    select i.image_path as path from public.items i where i.image_path is not null
    union
    select i.web_image_path from public.items i where i.web_image_path is not null
    union
    select g.path from public.item_images g
  ),
  used as (
    select path as name from paths
    union all
    select regexp_replace(path, '(\.[a-z0-9]+)$', '-thumb\1', 'i') from paths
  )
  select o.name
  from storage.objects o
  where o.bucket_id = 'item-images'
    and (storage.foldername(o.name))[1] = (select auth.uid())::text
    and o.created_at < now() - interval '10 minutes'
    and not exists (select 1 from used u where u.name = o.name)
  order by o.name
$$;

-- «Bajaron esta mañana» enseña la foto: también la copia.
drop function public.my_price_drops();
create function public.my_price_drops()
returns table (item_id uuid, list_id uuid, list_name text, title text, store text,
               image_url text, image_path text, web_image_path text, price_cents integer,
               previous_price_cents integer, currency text)
language sql stable set search_path = '' as $$
  with me as (
    select (select auth.uid()) as id,
           date_trunc('day', now() at time zone public.user_timezone((select auth.uid())))
             at time zone public.user_timezone((select auth.uid())) as day_start
  )
  select i.id, i.list_id, l.name, i.title,
         coalesce(i.price_store, public.link_store_name(i.url_site, i.url)),
         i.image_url, i.image_path, i.web_image_path, i.price_cents, i.previous_price_cents,
         i.currency
  from me
  join public.price_alerts a on a.user_id = me.id
  join public.items i on i.id = a.item_id
  join public.lists l on l.id = i.list_id
  where i.status = 'pending' and i.price_source = 'auto'
    and i.previous_price_cents > i.price_cents
    and not exists (select 1 from public.hidden_lists h
                    where h.list_id = l.id and h.user_id = me.id)
    and exists (select 1 from public.item_prices p
                where p.item_id = i.id and p.source = 'auto' and p.price_cents = i.price_cents
                  and p.recorded_at >= me.day_start)
  order by l.position, i.position
$$;
revoke execute on function public.my_price_drops() from public, anon;
grant execute on function public.my_price_drops() to authenticated;
