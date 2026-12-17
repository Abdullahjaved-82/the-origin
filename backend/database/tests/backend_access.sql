-- psql only. Run against a NEW EMPTY local database named origin_foundation_test
-- with plain test roles anon, authenticated, service_role. Never run in Supabase.
\set ON_ERROR_STOP on
do $guard$
begin
  if current_database() <> 'origin_foundation_test'
     or inet_server_addr() is distinct from '127.0.0.1'::inet
     or to_regnamespace('auth') is not null or to_regclass('public.products') is not null
  then raise exception 'Requires a fresh disposable loopback database'; end if;
end
$guard$;

-- Synthetic fixture, unrelated to real prices, IDs or counts.
create table public.products (
  id uuid primary key default gen_random_uuid(), name text, slug text unique,
  description text, price numeric(12,2), category text, image_url text,
  is_available boolean, created_at timestamptz default now()
);
insert into public.products (name,slug,price,category,is_available) values
  ('Fixture A','daily-hydration-moisturizer',20,'skincare',true),
  ('Fixture B','natural-glow-bb-cream',15,'skincare',true),
  ('Hidden','hidden',10,'makeup',false);
alter table public.products enable row level security;
create policy existing_read on public.products for select to anon using (is_available);
grant all on public.products to anon, authenticated;
grant update(price) on public.products to authenticated;
create temp table original as select * from public.products;
\ir ../000_inspect.sql
\ir ../001_foundation.sql

-- 003 grants the backend group role its own least-privilege access. It runs after
-- 001 commits, exactly as it would in Supabase.
-- The login is cluster-wide, so a previous run may have left it behind.
do $login$
begin
  if not exists (select from pg_roles where rolname='origin_api') then
    create role origin_api login password 'fixture-password-not-a-secret';
  end if;
end
$login$;
\ir ../003_backend_access.sql
grant origin_backend to origin_api;
\ir ../004_storefront.sql

begin;
do $test$
declare
  a constant text := 'daily-hydration-moisturizer';
  b constant text := 'natural-glow-bb-cream';
  actor uuid := gen_random_uuid();
  key_id uuid := gen_random_uuid();
  customer jsonb := jsonb_build_object('name','Test','phone','+923000000000',
    'city','Test City','province_or_territory','Test Region','address_line1','Test Address');
  lines jsonb := jsonb_build_array(jsonb_build_object('slug',a,'quantity',1),
    jsonb_build_object('slug',a,'quantity',1),jsonb_build_object('slug',b,'quantity',1));
  placed uuid;
  client text;
begin
  if (select count(*) from public.products)<>3 or exists (
    select * from original except select id,name,slug,description,price,category,image_url,
    is_available,created_at from public.products
  ) or exists(select from public.products where stock is not null or sku is not null)
  then raise exception 'Legacy data changed'; end if;

  foreach client in array array['anon','authenticated'] loop
    if has_schema_privilege(client,'origin_store','USAGE')
      or has_any_column_privilege(client,'public.products','UPDATE,INSERT')
      or exists (select from pg_class where relnamespace='origin_store'::regnamespace
        and relkind='r' and (not relrowsecurity or has_table_privilege(client,oid,'SELECT,UPDATE,DELETE,INSERT')))
      or exists (select from pg_proc where pronamespace='origin_store'::regnamespace
        and has_function_privilege(client,oid,'EXECUTE'))
    then raise exception 'Unexpected client access'; end if;
  end loop;

  if exists(select from public.products where can_purchase is distinct from false)
  then raise exception 'Missing stock must leave availability unconfirmed'; end if;
  perform origin_store.adjust_stock(a,3,'Fixture opening',actor,true);
  begin
    perform origin_store.place_cod_order(key_id,customer,lines,5);
    raise exception 'Unexpected success';
  exception when raise_exception then
    if sqlerrm <> 'Insufficient stock.' then raise; end if;
  end;
  if exists(select from origin_store.orders) or exists(select from origin_store.order_items)
    or (select stock from public.products where slug=a)<>3
    or (select count(*) from origin_store.inventory_movements)<>1
  then raise exception 'Incomplete rollback'; end if;

  perform origin_store.adjust_stock(b,0,'Fixture opening',actor,true);
  perform origin_store.adjust_stock(b,1,'Fixture adjustment',actor);
  update public.products set discount_price=12.50 where slug=a;
  placed := origin_store.place_cod_order(key_id,customer,lines,5);
  if not exists(select from public.products where slug=a and storefront_price=12.50 and can_purchase)
    or not exists(select from public.products where slug=b and storefront_price=price and not can_purchase)
  then raise exception 'Public prices or limits do not match checkout'; end if;
  begin
    perform origin_store.place_cod_order(key_id,customer,lines,5);
    raise exception 'Duplicate checkout accepted';
  exception when unique_violation then null;
  end;
  update public.products set name='Updated',discount_price=null where slug=a;
  if (select total from origin_store.orders where id=placed) is distinct from 45
    or (select count(*) from origin_store.order_items)<>2
    or not exists(select from origin_store.order_items where product_slug=a
                  and product_name='Fixture A' and unit_price=12.50 and quantity=2)
    or (select stock from public.products where slug=a)<>1
    or (select stock from public.products where slug=b)<>0
    or (select count(*) from origin_store.inventory_movements where kind='sale')<>2
  then raise exception 'Bad snapshot, totals, stock or history'; end if;
  begin
    update origin_store.order_items set unit_price=0;
    raise exception 'Snapshot mutation allowed';
  exception when sqlstate '55000' then null;
  end;
  begin
    delete from origin_store.inventory_movements;
    raise exception 'Ledger mutation allowed';
  exception when sqlstate '55000' then null;
  end;
  update public.products set publication_status='draft' where slug=b;
end
$test$;

-- Both API roles may read the nine base fields and two derived fields only.
do $grants$
declare
  client text;
  public_column text;
  private_column text;
begin
  foreach client in array array['anon','authenticated'] loop
    foreach public_column in array array['id','name','slug','description','price',
                                        'category','image_url','is_available','created_at',
                                        'storefront_price','can_purchase'] loop
      if not has_column_privilege(client,'public.products',public_column,'SELECT') then
        raise exception 'Missing read of products.% for %',public_column,client;
      end if;
    end loop;
    foreach private_column in array array['stock','sku','discount_price','benefits',
                                        'ingredients','usage_instructions','publication_status'] loop
      if has_column_privilege(client,'public.products',private_column,'SELECT') then
        raise exception 'Private column products.% readable by %',private_column,client;
      end if;
    end loop;
    if has_any_column_privilege(client,'public.products','INSERT,UPDATE')
       or has_table_privilege(client,'public.products','DELETE,TRUNCATE')
    then raise exception 'Unexpected product write for %',client; end if;
  end loop;
end
$grants$;

set local role anon;
do $anon$
begin
  if (select count(id) from public.products)<>1 then raise exception 'Draft or hidden product leaked'; end if;
  perform id,name,slug,description,price,category,image_url,is_available,created_at,
          storefront_price,can_purchase
    from public.products;
  begin
    perform stock from public.products;
    raise exception 'Stock leaked';
  exception when insufficient_privilege then null;
  end;
end
$anon$;
reset role;
set local role authenticated;
do $untrusted$
begin
  -- The fixture grants only anon a permissive policy, so this must stay empty.
  if exists (select from public.products) then raise exception 'Draft or hidden product leaked'; end if;
  perform id,name,slug,description,price,category,image_url,is_available,created_at
    from public.products;
  begin
    perform stock from public.products;
    raise exception 'Stock leaked';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from origin_store.orders;
    raise exception 'Order data leaked';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.products set price=0;
    raise exception 'Unauthorized update';
  exception when insufficient_privilege then null;
  end;
end
$untrusted$;
reset role;

-- With a permissive policy present the granted columns serve authenticated, and
-- the restrictive policy still narrows every row.
create policy fixture_authenticated_read on public.products for select to authenticated
  using (is_available and publication_status='published');
set local role authenticated;
do $authenticated_rows$
begin
  if (select count(*) from public.products)<>1 then
    raise exception 'Authenticated storefront read ignores the public projection'; end if;
  perform id,name,slug,description,price,category,image_url,is_available,created_at
    from public.products where is_available order by created_at limit 1;
  if exists (select from public.products where not is_available)
  then raise exception 'Restrictive visibility policy bypassed for authenticated'; end if;
end
$authenticated_rows$;
reset role;
drop policy fixture_authenticated_read on public.products;

-- ── 003_backend_access.sql assertions ──
-- Exercise the privileges exactly as the Express login will hold them.
set local role origin_api;
do $backend$
declare
  a constant text := 'daily-hydration-moisturizer';
  new_id uuid;
  saved integer;
begin
  -- Catalogue read, including columns the storefront cannot see.
  if (select count(*) from public.products)<>3 then
    raise exception 'Backend must see every product'; end if;
  perform stock,sku,publication_status from public.products;
  if (select count(*) from origin_store.categories)<>4 then
    raise exception 'Backend needs all four categories'; end if;
  if not exists (select from origin_store.inventory_movements) then
    raise exception 'Backend cannot read inventory history'; end if;

  -- Create a draft product with every managed field.
  insert into public.products (name,slug,description,price,category,is_available,
      sku,discount_price,benefits,ingredients,usage_instructions,publication_status)
  values ('Fixture C','fixture-c','Synthetic',30,'makeup',true,'FIX-C',25.50,
          array['One','Two'],'Water','Apply','draft')
  returning id into new_id;

  -- Edit, publish, unpublish, archive.
  update public.products set price=31, discount_price=28, name='Fixture C edited',
    benefits=array['Three'], ingredients='Aloe', usage_instructions='Rub in',
    publication_status='published' where id=new_id;
  update public.products set publication_status='draft' where id=new_id;
  update public.products set publication_status='archived' where id=new_id;

  -- Stock may only move through the function, and that writes history.
  begin
    update public.products set stock=99 where id=new_id;
    raise exception 'Direct stock write allowed';
  exception when insufficient_privilege then null;
  end;
  saved := origin_store.adjust_stock('fixture-c',0,'Opening count',gen_random_uuid(),true);
  if saved<>0 then raise exception 'Opening count not recorded'; end if;
  saved := origin_store.adjust_stock('fixture-c',4,'Restock',gen_random_uuid());
  if saved<>4 then raise exception 'Adjustment not applied'; end if;
  if (select count(*) from origin_store.inventory_movements
      where product_id=new_id)<>2 then
    raise exception 'History not recorded'; end if;

  begin
    delete from public.products where id=new_id;
    raise exception 'Backend deletion allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    update origin_store.inventory_movements set reason='Tampered';
    raise exception 'History rewrite allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from origin_store.orders;
    raise exception 'Backend reached order data';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from origin_store.order_items;
    raise exception 'Backend reached order items';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from origin_store.product_images;
    raise exception 'Backend reached product images';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from origin_store.website_settings;
    raise exception 'Backend reached settings';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from origin_store.business_policies;
    raise exception 'Backend reached policies';
  exception when insufficient_privilege then null;
  end;
  begin
    perform origin_store.place_cod_order(gen_random_uuid(),
      '{"name":"x"}'::jsonb,'[]'::jsonb,0);
    raise exception 'Backend reached checkout';
  exception when insufficient_privilege then null;
  end;
end
$backend$;
reset role;

do $backend_grants$
declare
  client text;
begin
  if exists (select from pg_roles where rolname='origin_api'
             and (rolsuper or rolbypassrls or rolreplication or rolcreatedb or rolcreaterole))
  then raise exception 'Backend login is over-privileged'; end if;
  if has_table_privilege('origin_api','public.products','DELETE,TRUNCATE')
     or has_column_privilege('origin_api','public.products','stock','UPDATE')
  then raise exception 'Backend can delete products or write stock directly'; end if;
  foreach client in array array['anon','authenticated','service_role'] loop
    if pg_has_role(client,'origin_backend','MEMBER') then
      raise exception 'Client role % inherits the backend group',client; end if;
  end loop;
end
$backend_grants$;

-- The storefront is unaffected: both launch products still read through RLS once
-- product B is published again (the earlier assertion unpublished it on purpose).
update public.products set publication_status='published' where slug='natural-glow-bb-cream';
set local role anon;
do $storefront$
begin
  if (select count(*) from public.products where is_available
      and slug in ('daily-hydration-moisturizer','natural-glow-bb-cream')) <> 2
  then raise exception 'Storefront read regressed'; end if;
end
$storefront$;
reset role;
rollback;

-- Re-running 003 must be idempotent.
\ir ../003_backend_access.sql

-- 005 intentionally expands the original image permissions after the 003 assertions.
\ir ../005_product_images.sql
