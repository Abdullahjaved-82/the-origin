-- One transaction, run once AFTER 000_inspect.sql and staging verification.
-- Existing product values are never rewritten. A name collision aborts the transaction.
begin;
set local lock_timeout = '5s';
set local search_path = pg_catalog;
lock table public.products in access exclusive mode;

do $preflight$
declare
  product_table constant regclass := 'public.products';
  id_column smallint;
  col record;
begin
  if not exists (select from pg_class where oid=product_table and relkind='r'
                 and not relispartition and not relforcerowsecurity
                 and relowner=current_user::regrole)
     or exists (select from pg_inherits where inhparent=product_table or inhrelid=product_table)
  then
    raise exception 'Review product ownership, inheritance, partitions or forced RLS before continuing';
  end if;
  for col in select * from (values
    ('id', array['uuid','text','varchar','int4','int8']),
    ('name', array['text','varchar']),
    ('slug', array['text','varchar']),
    ('description', array['text','varchar']),
    ('category', array['text','varchar']),
    ('price', array['numeric','int4','int8']),
    ('image_url', array['text','varchar']),
    ('is_available', array['bool']),
    ('created_at', array['timestamp','timestamptz'])
  ) as expected(column_name, types)
  loop
    if not exists (
      select from pg_attribute a join pg_type t on t.oid=a.atttypid
      where a.attrelid=product_table and a.attname=col.column_name
        and not a.attisdropped and t.typnamespace='pg_catalog'::regnamespace
        and t.typname=any(col.types)
    ) then
      raise exception 'Check missing or incompatible products.% against 000_inspect.sql', col.column_name;
    end if;
  end loop;

  select attnum into id_column from pg_attribute
    where attrelid=product_table and attname='id' and attnotnull;
  if not exists (select from pg_constraint where conrelid=product_table
                 and contype in ('p','u') and conkey=array[id_column] and not condeferrable)
  then raise exception 'Need an existing non-null, unique products.id'; end if;

  if (select count(distinct slug) from public.products where category='skincare'
      and is_available and slug in ('daily-hydration-moisturizer','natural-glow-bb-cream')) <> 2
  then raise exception 'Launch catalogue differs. Inspect and reconcile manually.'; end if;
  if exists (select from pg_class c join pg_namespace n on c.relnamespace=n.oid
    where n.nspname='public' and c.relname in
      ('categories','product_images','inventory_movements','orders','order_items','website_settings','business_policies'))
  then raise exception 'Review existing commerce tables before creating a parallel schema'; end if;
end
$preflight$;

-- Keep the existing public products contract. Everything else stays outside the Data API.
create schema origin_store;
revoke all on schema origin_store from public, anon, authenticated, service_role;

create table origin_store.categories (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (btrim(name)<>''),
  display_order integer not null unique check (display_order>=0)
);
insert into origin_store.categories (slug,name,display_order) values
  ('skincare','Skincare',1), ('haircare','Haircare',2),
  ('makeup','Makeup',3), ('accessories','Accessories',4);

-- NULL stock means uncounted. Existing rows keep their original availability gate.
-- New rows start as drafts even if is_available defaults to true.
alter table public.products
  add column stock integer check (stock >= 0),
  add column sku text check (sku=btrim(sku) and length(sku) between 1 and 100),
  add column discount_price numeric(14,2) check (discount_price >= 0 and discount_price < price),
  add column benefits text[] not null default '{}',
  add column ingredients text,
  add column usage_instructions text,
  add column publication_status text not null default 'published' check (publication_status in ('draft','published','archived')),
  add constraint origin_category_fk foreign key (category) references origin_store.categories(slug),
  add constraint origin_catalogue_fields check (
    category is not null and name is not null and btrim(name)<>''
    and slug is not null and slug ~ '^[a-z0-9-]{1,200}$'
    and price is not null and price >= 0 and price < 1000000000000
    and price=round(price::numeric,2) and is_available is not null
  );
alter table public.products alter column publication_status set default 'draft';
create unique index origin_product_sku on public.products (lower(sku)) where sku is not null;
create index origin_product_category on public.products (category);
create index origin_catalogue_order on public.products (created_at) where is_available;
do $slug$
begin
  if not exists (select from pg_index i join pg_attribute a on a.attrelid=i.indrelid
    where i.indrelid='public.products'::regclass and a.attname='slug'
      and i.indisunique and i.indisvalid and i.indnkeyatts=1 and i.indkey[0]=a.attnum
      and i.indpred is null)
  then create unique index origin_product_slug on public.products(slug); end if;
end
$slug$;

create table origin_store.product_images (
  id uuid primary key default gen_random_uuid(),
  cloudinary_public_id text not null check (btrim(cloudinary_public_id)<>''),
  secure_url text not null check (secure_url ~ '^https://res[.]cloudinary[.]com/[^/[:space:]]+/image/upload/[^[:space:]]+$'),
  alt_text text not null check (btrim(alt_text)<>''),
  display_order integer not null check (display_order>=0),
  created_at timestamptz not null default now()
);

create table origin_store.orders (
  id uuid primary key default gen_random_uuid(),
  checkout_key uuid not null unique,
  created_at timestamptz not null default now(),
  customer_name text not null check (length(btrim(customer_name)) between 1 and 160),
  phone text not null check (phone ~ '^[+]92[1-9][0-9]{8,9}$'),
  email text check (length(email)<=254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+$'),
  address_line1 text not null check (length(btrim(address_line1)) between 1 and 300),
  address_line2 text check (length(address_line2)<=300),
  city text not null check (length(btrim(city)) between 1 and 100),
  province_or_territory text not null check (length(btrim(province_or_territory)) between 1 and 100),
  postal_code text check (postal_code ~ '^[0-9]{5}$'),
  country_code text not null default 'PK' check (country_code='PK'),
  payment_method text not null default 'cod' check (payment_method='cod'),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','collected','refunded')),
  status text not null default 'pending' check (status in
    ('pending','confirmed','packed','shipped','delivered','cancelled','returned')),
  currency text not null default 'PKR' check (currency='PKR'),
  subtotal numeric(16,2) not null check (subtotal>=0 and subtotal< 'Infinity'::numeric),
  delivery_charge numeric(14,2) not null check (delivery_charge>=0 and delivery_charge< 'Infinity'::numeric),
  total numeric(17,2) generated always as (subtotal+delivery_charge) stored
);
create index orders_queue on origin_store.orders(status,created_at desc);
create index orders_recent on origin_store.orders(created_at desc);

create table origin_store.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references origin_store.orders(id) on delete restrict,
  product_name text not null,
  product_slug text not null,
  sku text,
  quantity integer not null check (quantity>0),
  list_price numeric(14,2) not null check (list_price>=0 and list_price<'Infinity'::numeric),
  unit_price numeric(14,2) not null check (unit_price>=0 and unit_price<=list_price),
  line_total numeric(16,2) generated always as (quantity*unit_price) stored
);

create table origin_store.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default clock_timestamp(),
  kind text not null check (kind in ('opening','adjustment','sale','restock')),
  stock_before integer check (stock_before>=0),
  delta integer not null,
  stock_after integer not null check (stock_after>=0),
  order_id uuid references origin_store.orders(id) on delete restrict,
  actor_id uuid,
  reason text not null check (length(btrim(reason)) between 1 and 500),
  check (stock_after=coalesce(stock_before,0)+delta),
  check ((stock_before is null)=(kind='opening')),
  check ((order_id is not null)=(kind in ('sale','restock'))),
  check (kind='sale' or actor_id is not null),
  check (case kind when 'sale' then delta<0 when 'restock' then delta>0
                   when 'adjustment' then delta<>0 else delta>=0 end)
);

-- Mirror the inspected ID type and length, without casting existing IDs or
-- introducing a second product identity.
do $foreign_keys$
declare
  id_type text;
  relation text;
begin
  select format_type(atttypid,atttypmod) into strict id_type from pg_attribute
    where attrelid='public.products'::regclass and attname='id';
  foreach relation in array array['product_images','order_items','inventory_movements'] loop
    execute format('alter table origin_store.%I add column product_id %s not null
                    references public.products(id) on delete restrict',relation,id_type);
  end loop;
end
$foreign_keys$;
alter table origin_store.product_images
  add unique (product_id,display_order) deferrable initially immediate,
  add unique (product_id,cloudinary_public_id);
alter table origin_store.order_items add unique (order_id,product_id);
create index items_by_product on origin_store.order_items(product_id);
create index movement_history on origin_store.inventory_movements(product_id,created_at desc);
create unique index one_opening on origin_store.inventory_movements(product_id) where kind='opening';
create unique index movement_per_order on origin_store.inventory_movements(order_id,product_id,kind)
  where order_id is not null;

create table origin_store.website_settings (
  singleton boolean primary key default true check (singleton),
  announcement_enabled boolean not null default false,
  announcement_text text,
  announcement_url text,
  homepage jsonb not null default '{}' check (jsonb_typeof(homepage)='object'),
  contact_details jsonb not null default '{}' check (jsonb_typeof(contact_details)='object'),
  social_links jsonb not null default '{}' check (jsonb_typeof(social_links)='object'),
  footer jsonb not null default '{}' check (jsonb_typeof(footer)='object'),
  check (not announcement_enabled or nullif(btrim(announcement_text),'') is not null)
);
insert into origin_store.website_settings default values;

create table origin_store.business_policies (
  slug text primary key check (slug in ('shipping','returns','privacy','faq')),
  title text not null check (btrim(title)<>''),
  body text,
  published boolean not null default false,
  check (not published or nullif(btrim(body),'') is not null)
);
insert into origin_store.business_policies(slug,title) values
  ('shipping','Shipping'),('returns','Returns'),('privacy','Privacy'),('faq','FAQ');

-- No browser grants, no customer SELECT policies, no role derived from JWT metadata.
-- RLS with zero policies denies access to non-owners by default.
alter table origin_store.categories enable row level security;
alter table origin_store.product_images enable row level security;
alter table origin_store.orders enable row level security;
alter table origin_store.order_items enable row level security;
alter table origin_store.inventory_movements enable row level security;
alter table origin_store.website_settings enable row level security;
alter table origin_store.business_policies enable row level security;
revoke all on all tables in schema origin_store from public, anon, authenticated, service_role;

-- Preserve any existing stricter visibility rules. A permissive policy is only
-- needed when the previous table had RLS disabled.
do $access$
declare
  columns text;
begin
  if not (select relrowsecurity from pg_class where oid='public.products'::regclass) then
    create policy origin_catalogue_read on public.products for select to anon, authenticated
      using (is_available and publication_status='published');
  end if;
  -- Table-level REVOKE alone does not remove column grants.
  select string_agg(quote_ident(attname),',') into columns from pg_attribute
    where attrelid='public.products'::regclass and attnum>0 and not attisdropped;
  execute format('revoke all (%s) on public.products from public, anon, authenticated',columns);
end
$access$;
alter table public.products enable row level security;
create policy origin_visibility on public.products as restrictive for select to anon, authenticated
  using (is_available and publication_status='published');
revoke all on public.products from public, anon, authenticated;
grant select (id,name,slug,description,price,category,image_url,is_available,created_at)
  on public.products to anon, authenticated;

-- Block rewriting history even through ordinary privileged UPDATE/DELETE statements.
create function origin_store.reject_history_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'History is append-only' using errcode='55000';
end
$$;
create trigger immutable_order_items before update or delete or truncate on origin_store.order_items
  for each statement execute function origin_store.reject_history_change();
create trigger immutable_movements before update or delete or truncate on origin_store.inventory_movements
  for each statement execute function origin_store.reject_history_change();

-- Owner-only until a dedicated backend login is explicitly granted EXECUTE.
-- The actor comes from requireAdmin's verified Supabase identity, never request JSON.
create function origin_store.adjust_stock(
  p_slug text, p_delta integer, p_reason text, p_actor uuid, p_opening boolean default false
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  item public.products%rowtype;
  resulting integer;
  saved_stock integer;
begin
  select * into strict item from public.products where slug=p_slug for update;
  if p_opening is distinct from (item.stock is null) then
    raise exception 'Opening count required exactly once';
  end if;
  resulting := coalesce(item.stock,0) + p_delta;
  if resulting is null or resulting < 0 then raise exception 'Invalid stock adjustment'; end if;
  update public.products set stock=resulting where id=item.id returning stock into strict saved_stock;
  if saved_stock is distinct from resulting then raise exception 'Stock write mismatch'; end if;
  insert into origin_store.inventory_movements
    (product_id,kind,stock_before,delta,stock_after,actor_id,reason)
  values (item.id,case when p_opening then 'opening' else 'adjustment' end,
          item.stock,p_delta,resulting,p_actor,p_reason);
  return resulting;
end
$$;

-- Express passes normalized customer fields, [{slug,quantity}], a server-calculated
-- delivery charge, and one UUID per checkout attempt. Never accept a client fee.
create function origin_store.place_cod_order(
  p_checkout_key uuid, p_customer jsonb, p_items jsonb, p_delivery_charge numeric
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  item public.products%rowtype;
  requested record;
  new_order uuid;
  saved_stock integer;
  amount numeric := 0;
begin
  if jsonb_typeof(p_customer) is distinct from 'object'
     or jsonb_typeof(p_items) is distinct from 'array'
     or p_checkout_key is null or p_delivery_charge is null
     or p_delivery_charge < 0 or p_delivery_charge >= 1000000000000
     or p_delivery_charge <> round(p_delivery_charge,2)
  then raise exception 'Invalid checkout'; end if;
  if exists (select from jsonb_each(p_customer) field
             where jsonb_typeof(field.value) not in ('string','null'))
  then raise exception 'Invalid customer fields'; end if;
  if jsonb_array_length(p_items)=0 or exists (
    select from jsonb_array_elements(p_items) e
    where jsonb_typeof(e->'slug') is distinct from 'string'
       or jsonb_typeof(e->'quantity') is distinct from 'number'
       or e->>'quantity' !~ '^[1-9][0-9]{0,9}$'
       or (e - 'slug' - 'quantity') <> '{}'::jsonb
  ) then raise exception 'Invalid order lines'; end if;

  -- Claim the key before any stock change. Concurrent duplicates fail with 23505.
  -- The provisional subtotal is never visible outside the transaction.
  insert into origin_store.orders
    (checkout_key,customer_name,phone,email,address_line1,address_line2,city,
     province_or_territory,postal_code,delivery_charge,subtotal)
  values (p_checkout_key,p_customer->>'name',p_customer->>'phone',p_customer->>'email',
          p_customer->>'address_line1',p_customer->>'address_line2',p_customer->>'city',
          p_customer->>'province_or_territory',p_customer->>'postal_code',p_delivery_charge,0)
  returning id into new_order;

  -- Merge repeated slugs before availability checks. All buyers lock in the same order.
  for requested in
    select slug, sum(quantity)::integer as qty
    from jsonb_to_recordset(p_items) as lines(slug text, quantity integer)
    group by slug order by slug
  loop
    select * into item from public.products where slug=requested.slug for update;
    if not found or item.publication_status <> 'published' or not item.is_available
       or item.stock is null or item.stock < requested.qty
    then raise exception 'Item unavailable'; end if;

    insert into origin_store.order_items
      (order_id,product_id,product_name,product_slug,sku,quantity,list_price,unit_price)
    values (new_order,item.id,item.name,item.slug,item.sku,requested.qty,
            item.price,coalesce(item.discount_price,item.price));
    amount := amount + requested.qty * coalesce(item.discount_price,item.price);
    update public.products set stock=stock-requested.qty where id=item.id
      returning stock into strict saved_stock;
    if saved_stock is distinct from item.stock-requested.qty then
      raise exception 'Stock write mismatch';
    end if;
    insert into origin_store.inventory_movements
      (product_id,kind,stock_before,delta,stock_after,order_id,reason)
    values (item.id,'sale',item.stock,-requested.qty,item.stock-requested.qty,new_order,'COD order');
  end loop;
  update origin_store.orders set subtotal=amount where id=new_order;
  return new_order;
end
$$;

revoke all on all functions in schema origin_store from public, anon, authenticated, service_role;

-- Fail closed if inherited privileges or old policies undermine isolation/visibility.
-- Both API roles keep read access to exactly the nine public product columns and
-- nothing else; the RLS policies above still decide which rows they may see.
do $verify$
declare
  client text;
  public_column text;
  private_column text;
begin
  foreach client in array array['anon','authenticated'] loop
    if has_schema_privilege(client,'origin_store','USAGE')
       or has_any_column_privilege(client,'public.products','INSERT,UPDATE')
       or has_table_privilege(client,'public.products','DELETE,TRUNCATE')
       or exists (select from pg_roles where rolname=client and (rolbypassrls or rolsuper))
    then raise exception 'Review inherited privileges for %',client; end if;
    foreach public_column in array array['id','name','slug','description','price',
                                        'category','image_url','is_available','created_at'] loop
      if not has_column_privilege(client,'public.products',public_column,'SELECT') then
        raise exception 'Lost public product read of %.% for %',
          'public.products',public_column,client;
      end if;
    end loop;
    foreach private_column in array array['stock','sku','discount_price','benefits',
                                        'ingredients','usage_instructions','publication_status'] loop
      if has_column_privilege(client,'public.products',private_column,'SELECT') then
        raise exception 'Private column %.% readable by %',
          'public.products',private_column,client;
      end if;
    end loop;
  end loop;
end
$verify$;
-- Both API roles must be able to read the nine-column storefront projection.
-- Row visibility is asserted only for roles a permissive SELECT policy actually
-- covers: this migration preserves existing policies and must not invent reads
-- for a role that the previous schema deliberately did not expose.
do $storefront_roles$
declare
  client text;
  covered boolean;
begin
  foreach client in array array['anon','authenticated'] loop
    select exists (
      select from pg_policies
      where schemaname='public' and tablename='products' and permissive='PERMISSIVE'
        and cmd in ('SELECT','ALL')
        and (roles='{public}' or roles::text[] @> array[client])
    ) into covered;
    continue when not covered;
    execute format('set local role %I',client);
    begin
      if (select count(*) from public.products where is_available
          and slug in ('daily-hydration-moisturizer','natural-glow-bb-cream')) <> 2
      then raise exception 'Existing RLS prevents storefront reads for %',client; end if;
      perform id,name,slug,description,price,category,image_url,is_available,created_at
        from public.products where is_available order by created_at limit 1;
      -- Only public columns may appear here; publication_status is intentionally
      -- unreadable and the policy filters on it without a column grant.
      if exists (select from public.products where not is_available)
      then raise exception 'Restrictive visibility policy bypassed by %',client; end if;
    exception when others then
      reset role;
      raise;
    end;
    reset role;
  end loop;
end
$storefront_roles$;
commit;
