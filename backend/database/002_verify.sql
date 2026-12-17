-- Read-only, after 001. Compare counts with 000. No customer data.
begin transaction read only;
set local search_path = pg_catalog;
select count(*) as total_rows,
       count(*) filter (where stock is null) as awaiting_opening_count,
       count(*) filter (where sku is null) as without_sku
from public.products;
select c.slug, count(p.id) as product_count
from origin_store.categories c left join public.products p on p.category=c.slug
group by c.slug, c.display_order order by c.display_order;

-- Expect RLS enabled everywhere. Both API roles must have no private access.
select relname, relrowsecurity, relforcerowsecurity from pg_class
where relkind='r' and (relnamespace='origin_store'::regnamespace or oid='public.products'::regclass);
select client, has_schema_privilege(client,'origin_store','USAGE') as private_access,
       has_any_column_privilege(client,'public.products','INSERT,UPDATE') as can_write,
       has_table_privilege(client,'public.products','DELETE,TRUNCATE') as can_remove,
       has_column_privilege(client,'public.products','stock','SELECT') as can_read_stock,
       has_column_privilege(client,'public.products','publication_status','SELECT') as can_read_status,
       has_column_privilege(client,'public.products','sku','SELECT') as can_read_sku,
       has_column_privilege(client,'public.products','discount_price','SELECT') as can_read_discount,
       has_any_column_privilege(client,'public.products','SELECT') as can_read_public,
       exists (select from pg_proc where pronamespace='origin_store'::regnamespace
               and has_function_privilege(client,oid,'EXECUTE')) as can_execute
from (values ('anon'),('authenticated')) roles(client);

-- Nine public columns must be readable by both API roles; all other columns must not.
select client, column_name, has_column_privilege(client,'public.products',column_name,'SELECT') as can_read
from (values ('anon'),('authenticated')) roles(client)
cross join (values ('id'),('name'),('slug'),('description'),('price'),('category'),
                   ('image_url'),('is_available'),('created_at')) public_columns(column_name)
order by client, column_name;

-- This last result should include both launch products for each API role.
-- Test Express separately.
set local role anon;
select 'anon' as client, slug, category from public.products where is_available order by created_at;
reset role;
set local role authenticated;
select 'authenticated' as client, slug, category from public.products where is_available order by created_at;
reset role;
rollback;
