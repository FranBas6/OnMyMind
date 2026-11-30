-- QA H43 (testeo del 2026-11-20), decisión de Fran del 2026-11-30: Amazon no se repasa cada mañana.
-- Sus términos prohíben leer la tienda con robots; se sigue leyendo cuando alguien pega o actualiza
-- su enlace (como la vista previa de un chat), pero no entra en `refresh-prices`. Así, un enlace de
-- Amazon no se pone nunca en seguimiento (`price_followed`), y los que lo estaban dejan de estarlo.
-- La app hace lo mismo al pintar (`items/shopping/dailyCheck.ts`).

create or replace function public.is_amazon_url(p_url text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_url ~* '^https?://([a-z0-9-]+\.)*(amazon\.[a-z]{2,3}(\.[a-z]{2})?|amzn\.(to|eu|com)|a\.co)(:[0-9]+)?(/|$)', false)
$$;

create or replace function public.price_follow_before()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.url is distinct from old.url then
    new.price_followed := false;
    new.price_failures := 0;
    new.price_failed_at := null;
  end if;
  if new.price_cents is not null and new.price_source in ('web', 'auto')
     and (tg_op = 'INSERT'
          or new.price_cents is distinct from old.price_cents
          or new.price_source is distinct from old.price_source
          or new.price_checked_at > coalesce(old.price_checked_at, '-infinity')) then
    new.price_followed := true;
    new.price_failures := 0;
    new.price_failed_at := null;
  end if;
  -- Amazon, nunca (H43).
  if public.is_amazon_url(new.url) then
    new.price_followed := false;
  end if;
  return new;
end $$;

update public.items set price_followed = false
where price_followed and public.is_amazon_url(url);
update public.item_links set price_followed = false
where price_followed and public.is_amazon_url(url);
