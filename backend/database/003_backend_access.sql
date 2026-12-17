-- One transaction, safe to rerun AFTER 001_foundation.sql has committed successfully.
-- Grants the Express backend its own least-privilege access to the product catalogue
-- and inventory history. 001_foundation.sql is already applied and is not modified.
--
-- What this file does NOT do:
--   * It creates no login. Create the login separately, by hand, with a password you
--     generate and keep only in the host's secret store (see "Manual steps" below).
--   * It grants nothing to anon, authenticated, service_role or PUBLIC. The storefront
--     keeps reading through the existing nine-column grant and RLS policies.
--   * It grants no DELETE or TRUNCATE anywhere, and no INSERT or UPDATE of products.stock.
--     Stock can only move through origin_store.adjust_stock, which writes history.
begin;
set local lock_timeout = '5s';
set local search_path = pg_catalog;

do $preflight$
begin
  if to_regnamespace('origin_store') is null then
    raise exception 'Run 001_foundation.sql first';
  end if;
  if not exists (select from pg_proc
                 where oid='origin_store.adjust_stock(text,integer,text,uuid,boolean)'::regprocedure)
  then raise exception 'Missing origin_store.adjust_stock'; end if;
  -- Only CREATEROLE is needed to create this group. PostgreSQL defaults the
  -- privileged attributes off. Never ALTER an existing cluster-wide role.
  if not exists (select from pg_roles where rolname='origin_backend') then
    create role origin_backend nologin noinherit;
  end if;
  if not exists (
    select from pg_roles where rolname='origin_backend'
      and not (rolcanlogin or rolinherit or rolsuper or rolcreatedb
               or rolcreaterole or rolreplication or rolbypassrls)
  ) then raise exception 'Unsafe origin_backend attributes: require NOLOGIN, NOINHERIT and no elevated privileges';
  end if;

  -- MEMBER includes indirect membership even across NOINHERIT edges.
  -- PUBLIC is a grant target, not a role. Some local fixtures lack authenticator.
  if exists (
    select from pg_roles r
    where r.rolname in ('authenticator','anon','authenticated','service_role')
      and (pg_has_role(r.oid,'origin_backend','MEMBER')
           or pg_has_role('origin_backend',r.oid,'MEMBER'))
  ) then raise exception 'Unsafe membership between origin_backend and a Supabase API role'; end if;
end
$preflight$;

-- The four categories are read-only reference data for the admin screens.
grant usage on schema public, origin_store to origin_backend;
grant select on origin_store.categories to origin_backend;
-- Remove the old DDL privilege on upgrades. FK validation needs no such grant.
revoke references on origin_store.categories from origin_backend;

grant select on public.products to origin_backend;
-- Column lists, not table privileges: stock is deliberately absent from both, so the
-- only way to change stock is origin_store.adjust_stock (which records history).
grant insert (name,slug,description,price,category,image_url,is_available,sku,
              discount_price,benefits,ingredients,usage_instructions,publication_status)
  on public.products to origin_backend;
grant update (name,slug,description,price,category,image_url,is_available,sku,
              discount_price,benefits,ingredients,usage_instructions,publication_status)
  on public.products to origin_backend;

-- Inventory history is read-only for the backend; writes go through the definer function.
grant select on origin_store.inventory_movements to origin_backend;
grant execute on function origin_store.adjust_stock(text,integer,text,uuid,boolean)
  to origin_backend;

-- RLS is enabled on these tables with no permissive policy, which denies every
-- non-owner. These policies allow only the backend group role; the storefront's
-- restrictive policy is scoped to anon/authenticated, so it does not apply here.
-- Re-runs replace them rather than failing.
drop policy if exists origin_backend_read on public.products;
drop policy if exists origin_backend_insert on public.products;
drop policy if exists origin_backend_update on public.products;
drop policy if exists origin_backend_categories on origin_store.categories;
drop policy if exists origin_backend_history on origin_store.inventory_movements;
create policy origin_backend_read on public.products for select to origin_backend
  using (true);
create policy origin_backend_insert on public.products for insert to origin_backend
  with check (true);
create policy origin_backend_update on public.products for update to origin_backend
  using (true) with check (true);
create policy origin_backend_categories on origin_store.categories for select to origin_backend
  using (true);
create policy origin_backend_history on origin_store.inventory_movements for select to origin_backend
  using (true);

-- Fail closed if this migration granted more than intended.
do $verify$
declare
  table_name text;
begin
  if has_any_column_privilege('origin_backend','origin_store.categories','REFERENCES')
  then raise exception 'Backend must not have category REFERENCES privileges'; end if;

  foreach table_name in array array['orders','order_items','product_images',
                                    'website_settings','business_policies'] loop
    if has_table_privilege('origin_backend','origin_store.'||table_name,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
       or exists (select from pg_class where oid=('origin_store.'||table_name)::regclass
                  and has_any_column_privilege('origin_backend',oid,
                      'SELECT,INSERT,UPDATE,REFERENCES'))
    then raise exception 'origin_backend must not reach origin_store.%',table_name; end if;
  end loop;

  if has_column_privilege('origin_backend','public.products','stock','INSERT')
     or has_column_privilege('origin_backend','public.products','stock','UPDATE')
     or has_table_privilege('origin_backend','public.products','DELETE,TRUNCATE')
  then raise exception 'Stock or row deletion must stay unavailable to origin_backend'; end if;

  if has_function_privilege('origin_backend','origin_store.place_cod_order(uuid,jsonb,jsonb,numeric)','EXECUTE')
  then raise exception 'Checkout must stay unavailable until orders are implemented'; end if;

  if has_schema_privilege('anon','origin_store','USAGE')
     or has_schema_privilege('authenticated','origin_store','USAGE')
  then raise exception 'Client schema access changed'; end if;
end
$verify$;
commit;

-- Manual steps: provision a dedicated low-privilege LOGIN separately, with
-- inherited membership in origin_backend. Keep credentials in the backend
-- secret store and use verified TLS. Connect as that login for these checks.
--
-- Expect true for the first two columns and false for the remaining columns:
-- select pg_has_role(current_user,'origin_backend','USAGE') as inherits_backend,
--        has_table_privilege('public.products','SELECT') as reads_catalogue,
--        has_any_column_privilege('origin_store.orders','SELECT') as reads_orders,
--        has_column_privilege('public.products','stock','INSERT') as inserts_stock,
--        has_column_privilege('public.products','stock','UPDATE') as updates_stock,
--        has_any_column_privilege('origin_store.categories','REFERENCES') as references_categories;
