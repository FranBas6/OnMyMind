-- QA H43 · Amazon no se repasa cada mañana: un enlace de Amazon no entra nunca en seguimiento
-- (`price_followed`), aunque llegue su precio de la web; las demás tiendas, como siempre. En una
-- transacción que se deshace al final. `pnpm db:test`.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

\set ana '''00000000-0000-4000-a430-00000000000a'''
\set lista '''00000000-0000-4000-a430-0000000000c1'''
\set tele '''00000000-0000-4000-a430-0000000000e1'''
\set silla '''00000000-0000-4000-a430-0000000000e2'''
\set lampara '''00000000-0000-4000-a430-0000000000e3'''
\set tienda '''00000000-0000-4000-a430-0000000000f1'''

select ok(public.is_amazon_url('https://www.amazon.es/dp/B0'), 'amazon.es es Amazon');
select ok(public.is_amazon_url('https://amzn.eu/d/abc'), 'amzn.eu también');
select ok(public.is_amazon_url('https://www.amazon.co.uk/dp/B0'), 'y amazon.co.uk');
select ok(not public.is_amazon_url('https://www.ikea.com/es/es/p/x'), 'IKEA no');
select ok(not public.is_amazon_url('https://notamazon.es/x'), 'un dominio que solo lo contiene, no');
select ok(not public.is_amazon_url(null), 'sin enlace, no');

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data,
                        created_at, updated_at)
values (:ana::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'ana-h43@example.com', '{}', '{"full_name":"Ana"}', now(), now());

insert into public.lists (id, owner_id, name, color, kind, position)
values (:lista, :ana, 'Compras H43', 'blue', 'shopping', 9000);

insert into public.items (id, list_id, kind, title, status, created_by, url, price_cents,
                          price_source)
values (:tele, :lista, 'shopping', 'Tele', 'pending', :ana, 'https://www.amazon.es/dp/T', 39900,
        'web'),
       (:silla, :lista, 'shopping', 'Silla', 'pending', :ana, 'https://www.ikea.com/s', 4900, 'web'),
       (:lampara, :lista, 'shopping', 'Lámpara', 'pending', :ana, null, null, null);

select is((select price_followed from public.items where id = :tele), false,
          'la tele de Amazon, con precio de la web, no se sigue');
select is((select price_followed from public.items where id = :silla), true,
          'la silla de IKEA sí');

-- Un precio nuevo de la web tampoco la pone en seguimiento.
update public.items set price_cents = 37900, price_checked_at = now() + interval '1 minute'
where id = :tele;
select is((select price_followed from public.items where id = :tele), false,
          'ni al llegar otro precio');

-- Con varias tiendas, la de Amazon no se sigue; la otra, sí.
insert into public.item_links (id, item_id, url, url_site, price_cents, price_source, position)
values (:tienda, :lampara, 'https://amzn.eu/d/l', 'Amazon', 2900, 'web', 1);
select is((select price_followed from public.item_links where id = :tienda), false,
          'una tienda de Amazon, tampoco');

-- Mirados hace dos días: los dos tocarían esta mañana, si se pudieran seguir.
update public.items set price_checked_at = now() - interval '2 days' where id in (:tele, :silla);
update public.item_links set price_checked_at = now() - interval '2 days' where id = :tienda;

select ok(not exists (select 1 from public.price_checks_due(1000) d where d.id in (:tele, :tienda)),
          'Amazon no sale en el repaso de la mañana');
select ok(exists (select 1 from public.price_checks_due(1000) d where d.id = :silla),
          'IKEA sí');

select * from finish();
rollback;
