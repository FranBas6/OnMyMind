-- Plan 09 · Notas de audio, paso 3.1: dónde se guardan.
--
-- Una cosa puede llevar hasta 5 audios de 5 minutos, como los documentos de la 6.1:
--   · `item_audios`, con la duración y las ondas (`peaks`) para pintar la fila sin bajar el audio.
--   · RLS por la lista. Quién lo grabó (`created_by`) es siempre el dueño de la carpeta del archivo,
--     para poder decir «Lo grabó Marta» y que sea verdad.
--   · El bucket `item-audios`, privado, solo de audio y de 10 MB como mucho (cinco minutos ocupan
--     ~1,3 MB, pero algún móvil graba con más calidad de la que se le pide).
--   · 50 MB por persona (unas tres horas): el giga del plan gratuito es de todos, y lo comparten las
--     fotos y los documentos. Se mira al subir, con lo que hay de verdad en Storage.
--   · Una nota protegida no lleva audios (no se cifran), y una nota con audios no se protege.
--   · Los huérfanos, borrar la cuenta y duplicar, como con los documentos.
-- Referencia: docs/plans/09-notas-de-audio.md y docs/concept/03-modelo-de-datos.md §item_audios.

-- ─── La tabla ─────────────────────────────────────────────────────────────────────────────────
-- Sin los `codecs=` del navegador: la app guarda el tipo a secas.
create function public.item_audio_types()
returns text[] language sql immutable set search_path = '' as $$
  select array['audio/mp4', 'audio/webm', 'audio/ogg']
$$;

create table public.item_audios (
  id           uuid primary key default gen_random_uuid(),
  item_id      uuid not null references public.items (id) on delete cascade,
  -- Al borrar la cuenta se borran sus archivos: la fila se va con ellos.
  created_by   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  path         text not null check (char_length(path) <= 500),
  mime         text not null check (mime = any (public.item_audio_types())),
  size_bytes   integer not null check (size_bytes between 1 and 10485760),
  -- Cinco minutos, con un margen: se para por reloj.
  duration_ms  integer not null check (duration_ms between 1 and 310000),
  -- La altura de cada onda, de 0 a 100.
  peaks        smallint[] not null default '{}'
    check (cardinality(peaks) <= 64 and 0 <= all (peaks) and 100 >= all (peaks)),
  -- Cuándo se grabó, que sin conexión puede ser bastante antes de subirse.
  recorded_at  timestamptz not null default now(),
  position     integer not null default 1000,
  created_at   timestamptz not null default now(),
  constraint item_audios_own_folder check (split_part(path, '/', 1) = created_by::text)
);

comment on table public.item_audios is
  'Los audios de una cosa (plan 09): hasta 5, de 5 minutos, en el bucket item-audios.';

create index item_audios_item_idx on public.item_audios (item_id, position);
create index item_audios_path_idx on public.item_audios (path);
create index item_audios_created_by_idx on public.item_audios (created_by);

alter table public.item_audios enable row level security;

-- Si otra persona está en la lista: para deshacer al quitar un audio suyo, que vuelve a su nombre.
create function public.audio_author_in_list(p_list_id uuid, p_author uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_list_member(p_list_id) and (
    exists (select 1 from public.lists l where l.id = p_list_id and l.owner_id = p_author)
    or exists (select 1 from public.list_members m
               where m.list_id = p_list_id and m.user_id = p_author
                 and m.accepted_at is not null))
$$;

revoke execute on function public.audio_author_in_list(uuid, uuid) from public, anon;
grant execute on function public.audio_author_in_list(uuid, uuid) to authenticated;

-- Sin política de `update`: un audio se añade o se quita, no se cambia.
create policy item_audios_select on public.item_audios for select to authenticated
  using (exists (select 1 from public.items i
                 where i.id = item_audios.item_id and public.is_list_member(i.list_id)));
create policy item_audios_insert on public.item_audios for insert to authenticated
  with check (exists (select 1 from public.items i
                      where i.id = item_audios.item_id
                        and public.audio_author_in_list(i.list_id, item_audios.created_by)));
create policy item_audios_delete on public.item_audios for delete to authenticated
  using (exists (select 1 from public.items i
                 where i.id = item_audios.item_id and public.is_list_member(i.list_id)));

-- ─── Como mucho 5, y no en una nota protegida ─────────────────────────────────────────────────
-- El que ya está no cuenta: sin conexión, la misma subida puede llegar dos veces.
create function public.item_audios_limit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.item_audios
      where item_id = new.item_id and id <> new.id) >= 5 then
    raise exception 'Como mucho 5 audios por cosa' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger item_audios_limit before insert on public.item_audios
  for each row execute function public.item_audios_limit();

create trigger item_audios_not_protected before insert on public.item_audios
  for each row execute function public.item_parts_not_protected();

-- Y al revés, como con los documentos (6.1).
create or replace function public.items_protected_without_files()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.item_files f where f.item_id = new.id) then
    raise exception 'Una nota con documentos no se protege' using errcode = '23514';
  end if;
  if exists (select 1 from public.item_audios a where a.item_id = new.id) then
    raise exception 'Una nota con audios no se protege' using errcode = '23514';
  end if;
  return new;
end $$;

-- El directo: uno nuevo o quitado toca su cosa, con la función de los documentos.
create trigger item_audios_touch after insert or delete on public.item_audios
  for each row execute function public.item_files_touch();

-- ─── El bucket ────────────────────────────────────────────────────────────────────────────────
-- Ruta `{user_id}/{item_id}/{audio_id}.{ext}`.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-audios', 'item-audios', false, 10485760, public.item_audio_types())
on conflict (id) do nothing;

create function public.can_see_audio(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.item_audios a join public.items i on i.id = a.item_id
    where a.path = p_name and public.is_list_member(i.list_id)
  )
$$;

-- Lo que ocupan tus audios y el tope, para la política del bucket y para decirlo en la app.
create function public.audio_space()
returns table (used_bytes bigint, max_bytes bigint)
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint, 52428800::bigint
  from storage.objects o
  where o.bucket_id = 'item-audios'
    and (storage.foldername(o.name))[1] = (select auth.uid())::text
$$;

revoke execute on function public.can_see_audio(text) from public, anon;
revoke execute on function public.audio_space() from public, anon;
grant execute on function public.can_see_audio(text) to authenticated;
grant execute on function public.audio_space() to authenticated;

create policy item_audios_select on storage.objects for select to authenticated
  using (
    bucket_id = 'item-audios'
    and ((storage.foldername(name))[1] = (select auth.uid())::text
         or public.can_see_audio(name))
  );
-- Con el espacio lleno no se sube otro. El último puede pasarse un poco.
create policy item_audios_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'item-audios'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select s.used_bytes < s.max_bytes from public.audio_space() s)
  );
create policy item_audios_delete on storage.objects for delete to authenticated
  using (bucket_id = 'item-audios' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ─── Huérfanos y borrar la cuenta ─────────────────────────────────────────────────────────────
create function public.orphan_audios()
returns setof text language sql stable security definer set search_path = '' as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'item-audios'
    and (storage.foldername(o.name))[1] = (select auth.uid())::text
    and o.created_at < now() - interval '10 minutes'
    and not exists (select 1 from public.item_audios a where a.path = o.name)
  order by o.name
$$;

create function public.own_audios()
returns setof text language sql stable set search_path = '' as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'item-audios'
    and (storage.foldername(o.name))[1] = (select auth.uid())::text
  order by o.name
$$;

revoke execute on function public.orphan_audios() from public, anon;
revoke execute on function public.own_audios() from public, anon;
grant execute on function public.orphan_audios() to authenticated;
grant execute on function public.own_audios() to authenticated;

-- Como en la 6.1, ahora también con los audios.
create or replace function public.delete_own_account()
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Hace falta una sesión.' using errcode = '42501';
  end if;
  if exists (
    select 1 from storage.objects o
    where o.bucket_id in ('item-images', 'item-files', 'item-audios')
      and (storage.foldername(o.name))[1] = uid::text
  ) then
    raise exception 'Aún quedan fotos, documentos o audios por borrar.' using errcode = '55000';
  end if;
  delete from auth.users u where u.id = uid;
end
$$;

-- ─── Duplicar: también los audios ─────────────────────────────────────────────────────────────
-- Igual que en la 6.1, y `audios` lleva los de cada cosa para copiarlos.
create or replace function public.duplicate_list(p_list_id uuid, p_name text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  source public.lists;
  copy_id uuid := gen_random_uuid();
  v_name text := btrim(p_name);
  ids jsonb;
  next_position integer;
  copied integer;
  photos jsonb;
  files jsonb;
  audios jsonb;
begin
  if uid is null then
    raise exception 'Sin sesión' using errcode = '42501';
  end if;
  select * into source from public.lists where id = p_list_id;
  if source.id is null then
    raise exception 'Lista % no encontrada', p_list_id using errcode = 'P0002';
  end if;
  if source.kind = 'inbox' then
    raise exception 'En mente no se duplica' using errcode = '22023';
  end if;

  select coalesce(greatest(
           (select max(l.position) from public.lists l
            where l.owner_id = uid and l.archived_at is null),
           (select max(m.position) from public.list_members m where m.user_id = uid)
         ), 0) + 1000
    into next_position;

  insert into public.lists (id, owner_id, name, color, icon, kind, view, field_schema, position)
  values (copy_id, uid, v_name, source.color, source.icon, source.kind, source.view,
          source.field_schema, next_position);

  if public.is_hidden_list(p_list_id) then
    insert into public.hidden_lists (user_id, list_id) values (uid, copy_id);
  end if;

  select coalesce(jsonb_object_agg(i.id, gen_random_uuid()), '{}') into ids
  from public.items i where i.list_id = p_list_id;

  insert into public.items (
    id, list_id, created_by, kind, parent_id, title, notes, status, fields, position, recurrence,
    url, url_title, url_site, image_url, price_cents, currency, price_source, price_checked_at,
    price_followed, choose_one, protected, sealed_notes, sealed_iv, sealed_key_id)
  select (ids ->> i.id::text)::uuid, copy_id, uid, i.kind, null, i.title, i.notes,
         (public.item_statuses(i.kind))[1], i.fields, i.position, i.recurrence,
         i.url, i.url_title, i.url_site, i.image_url,
         case when has_links then null else i.price_cents end, i.currency,
         case when has_links then null else i.price_source end,
         case when has_links then null else i.price_checked_at end,
         i.price_followed, i.choose_one, i.protected, i.sealed_notes, i.sealed_iv, i.sealed_key_id
  from public.items i
  cross join lateral (select exists (select 1 from public.item_links k where k.item_id = i.id)
                      as has_links) l
  where i.list_id = p_list_id and i.parent_id is null
  order by i.position;

  insert into public.items (
    id, list_id, created_by, kind, parent_id, title, notes, status, fields, position, recurrence,
    url, url_title, url_site, image_url, price_cents, currency, price_source, price_checked_at,
    price_followed, protected, sealed_notes, sealed_iv, sealed_key_id)
  select (ids ->> i.id::text)::uuid, copy_id, uid, i.kind, (ids ->> i.parent_id::text)::uuid,
         i.title, i.notes, (public.item_statuses(i.kind))[1], i.fields, i.position, i.recurrence,
         i.url, i.url_title, i.url_site, i.image_url,
         case when has_links then null else i.price_cents end, i.currency,
         case when has_links then null else i.price_source end,
         case when has_links then null else i.price_checked_at end,
         i.price_followed, i.protected, i.sealed_notes, i.sealed_iv, i.sealed_key_id
  from public.items i
  cross join lateral (select exists (select 1 from public.item_links k where k.item_id = i.id)
                      as has_links) l
  where i.list_id = p_list_id and i.parent_id is not null
  order by i.position;

  insert into public.item_links (item_id, url, url_title, url_site, price_cents, currency,
                                 price_source, price_checked_at, price_followed, position)
  select (ids ->> k.item_id::text)::uuid, k.url, k.url_title, k.url_site, k.price_cents,
         k.currency, k.price_source, k.price_checked_at, k.price_followed, k.position
  from public.item_links k
  join public.items i on i.id = k.item_id
  where i.list_id = p_list_id;

  select count(*) into copied
  from public.items i where i.list_id = copy_id and i.kind <> 'sublist';

  select coalesce(jsonb_agg(jsonb_build_object('item_id', (ids ->> i.id::text)::uuid,
                                               'path', g.path, 'position', g.position)
                            order by i.position, g.position), '[]')
    into photos
  from public.item_images g join public.items i on i.id = g.item_id
  where i.list_id = p_list_id;

  select coalesce(jsonb_agg(jsonb_build_object('item_id', (ids ->> i.id::text)::uuid,
                                               'path', f.path, 'name', f.name, 'mime', f.mime,
                                               'size_bytes', f.size_bytes,
                                               'position', f.position)
                            order by i.position, f.position), '[]')
    into files
  from public.item_files f join public.items i on i.id = f.item_id
  where i.list_id = p_list_id;

  select coalesce(jsonb_agg(jsonb_build_object('item_id', (ids ->> i.id::text)::uuid,
                                               'path', a.path, 'mime', a.mime,
                                               'size_bytes', a.size_bytes,
                                               'duration_ms', a.duration_ms,
                                               'peaks', a.peaks, 'recorded_at', a.recorded_at,
                                               'position', a.position)
                            order by i.position, a.position), '[]')
    into audios
  from public.item_audios a join public.items i on i.id = a.item_id
  where i.list_id = p_list_id;

  return jsonb_build_object('list_id', copy_id, 'items', copied, 'photos', photos,
                            'files', files, 'audios', audios);
end $$;
