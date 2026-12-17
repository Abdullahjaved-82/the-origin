-- Apply once after 001 and 003, before deploying the new API.
-- Stored columns are maintained atomically by PostgreSQL on every change.
-- The existing publication, availability and stricter site RLS rules still apply.
begin;
set local lock_timeout = '5s';

alter table public.products
  add column storefront_price numeric(14,2) generated always as (
    case when discount_price >= 0 and discount_price < price
         then discount_price else price end
  ) stored,
  add column can_purchase boolean generated always as (
    is_available and coalesce(stock > 0, false)
  ) stored;

-- Zero and uncounted stock are indistinguishable. Never grant raw inventory.
grant select (storefront_price, can_purchase) on public.products to anon, authenticated;

-- Preserve 001's owner, execution grants, key handling and deterministic locks.
create or replace function origin_store.place_cod_order(
  p_checkout_key uuid, p_customer jsonb, p_items jsonb, p_delivery_charge numeric
) returns uuid language plpgsql security definer set search_path = '' as $body$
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
       or e->>'quantity' !~ '^([1-9]|10)$'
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
    select slug, sum(quantity) as qty
    from jsonb_to_recordset(p_items) as lines(slug text, quantity integer)
    group by slug order by slug
  loop
    if requested.qty > 10 then raise exception 'Invalid order lines'; end if;
    select * into item from public.products where slug=requested.slug for update;
    if not found or item.publication_status <> 'published' or not item.is_available
       or item.stock is null or item.stock < requested.qty
    then raise exception 'Insufficient stock.'; end if;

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
$body$;

revoke execute on function origin_store.place_cod_order(uuid,jsonb,jsonb,numeric)
  from public, anon, authenticated, service_role;

do $verify$
declare
  client text;
begin
  if not (select relrowsecurity from pg_class where oid = 'public.products'::regclass)
     or not exists (select from pg_policy where polrelid = 'public.products'::regclass
                    and polname = 'origin_visibility' and not polpermissive)
  then raise exception 'Expected storefront RLS from 001'; end if;

  foreach client in array array['anon','authenticated'] loop
    if has_column_privilege(client,'public.products','stock','SELECT')
       or has_column_privilege(client,'public.products','discount_price','SELECT')
       or has_any_column_privilege(client,'public.products','INSERT,UPDATE')
       or has_schema_privilege(client,'origin_store','USAGE')
    then raise exception 'Unexpected private access for %', client; end if;
  end loop;
end
$verify$;

notify pgrst, 'reload schema';
commit;
