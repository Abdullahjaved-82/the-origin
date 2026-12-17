-- Run first in the Supabase SQL Editor as the database owner.
-- Read-only. No auth records, customer details, secrets or product prices.
begin transaction read only;
set local search_path = pg_catalog;

select current_database(), current_user, version(),
       to_regclass('public.products') as products,
       to_regnamespace('origin_store') as existing_store_schema;

select n.nspname, c.relname, c.relkind, c.relrowsecurity, c.relforcerowsecurity,
       pg_get_userbyid(c.relowner) as owner
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname in ('public','origin_store') and c.relkind in ('r','p','v','m')
order by 1,2;

select attname, format_type(atttypid,atttypmod) as sql_type, attnotnull,
       atthasdef, attidentity, attgenerated
from pg_attribute where attrelid = to_regclass('public.products')
and attnum > 0 and not attisdropped order by attnum;

select conrelid::regclass, conname, pg_get_constraintdef(oid), convalidated
from pg_constraint where to_regclass('public.products') in (conrelid,confrelid);
select indexname, indexdef from pg_indexes where schemaname='public' and tablename='products';
select tgname, pg_get_triggerdef(oid) from pg_trigger
where tgrelid=to_regclass('public.products') and not tgisinternal;

select * from pg_policies where schemaname in ('public','origin_store');
select grantee, table_name, privilege_type from information_schema.table_privileges
where table_schema in ('public','origin_store') and grantee in ('PUBLIC','anon','authenticated','service_role');
select grantee, column_name, privilege_type from information_schema.column_privileges
where table_schema='public' and table_name='products' and grantee in ('PUBLIC','anon','authenticated');
select n.nspname, p.oid::regprocedure as definer_function
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('public','origin_store') and p.prosecdef;
select * from information_schema.view_table_usage
where table_schema='public' and table_name='products';
select pubname, schemaname, tablename from pg_publication_tables
where schemaname in ('public','origin_store');

-- Only run this last query if public.products exists. JSON lookup tolerates missing columns.
select count(*) as total_rows,
       count(distinct row_data->>'id') as distinct_ids,
       count(distinct row_data->>'slug') as distinct_slugs,
       array_agg(distinct row_data->>'category') as categories,
       count(*) filter (where row_data->>'slug'='daily-hydration-moisturizer') as moisturizer,
       count(*) filter (where row_data->>'slug'='natural-glow-bb-cream') as bb_cream
from (select to_jsonb(p) as row_data from public.products p) s;
rollback;
