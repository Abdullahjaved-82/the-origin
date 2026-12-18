-- Run once as the 001 owner after 005. No delivery policy is seeded.
begin;
set local lock_timeout = '5s';
set local search_path = pg_catalog;

create table origin_store.delivery_settings (
  singleton boolean primary key default true check (singleton),
  standard numeric(14,2) not null check (standard >= 0 and standard < 1000000000000),
  free_shipping boolean not null,
  minimum numeric(16,2) check (minimum >= 0 and minimum < 100000000000000),
  cod boolean not null,
  check (not free_shipping or minimum is not null)
);
alter table origin_store.delivery_settings enable row level security;
create policy backend_delivery on origin_store.delivery_settings for all to origin_backend
  using (true) with check (true);
revoke all on origin_store.delivery_settings from public,anon,authenticated,service_role;
grant select, insert (standard,free_shipping,minimum,cod), update (standard,free_shipping,minimum,cod)
  on origin_store.delivery_settings to origin_backend;

-- Keep packed as a legacy state. Present it as processing and permit shipping/cancellation.
alter table origin_store.orders
  drop constraint orders_status_check,
  add check (status in ('pending','confirmed','processing','packed','shipped','delivered','cancelled','returned')),
  add column reference text not null default ('OR-' || upper(left(replace(gen_random_uuid()::text,'-',''),12))) unique,
  add column notes text check (length(notes)<=1000),
  add column tracking_hash bytea unique,
  add column request_hash bytea;
create table origin_store.order_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references origin_store.orders(id) on delete restrict,
  status text not null,
  payment_status text not null,
  actor_id uuid,
  occurred_at timestamptz not null default clock_timestamp(),
  event text not null
);
create index order_history_by_order on origin_store.order_history(order_id,id);
alter table origin_store.order_history enable row level security;
revoke all on origin_store.order_history from public,anon,authenticated,service_role;
insert into origin_store.order_history(order_id,status,payment_status,event)
  select id,status,payment_status,'Existing order at migration' from origin_store.orders;
create trigger immutable_history before update or delete or truncate on origin_store.order_history
  for each statement execute function origin_store.reject_history_change();
create trigger keep_orders before delete or truncate on origin_store.orders
  for each statement execute function origin_store.reject_history_change();

-- Shared by the read-only quote and the locked final check. Decimal strings
-- preserve paisa through JSON. The revision covers identity, price and shipping.
create function origin_store.checkout_quote(lines jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  settings origin_store.delivery_settings%rowtype;
  items jsonb;
  subtotal numeric;
  gross numeric;
  fee numeric;
  result jsonb;
begin
  select * into settings from origin_store.delivery_settings;
  if not found or not settings.cod then raise exception 'COD unavailable' using errcode='P6001'; end if;
  if jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) not between 1 and 100
    or exists (select from jsonb_array_elements(lines) l
               where (l->>'quantity' ~ '^([1-9]|10)$') is not true)
  then raise exception 'Invalid bag' using errcode='P6002'; end if;
  with requested as (
    select "productId",sum(quantity) qty from jsonb_to_recordset(lines) l("productId" text,quantity int)
    group by "productId"
  )
  select jsonb_agg(jsonb_build_object(
      'productId',p.id::text,'slug',p.slug,'name',p.name,'quantity',qty,
      'listPrice',p.price::numeric(14,2)::text,'unitPrice',p.storefront_price::text,
      'lineTotal',(p.storefront_price*qty)::text) order by p.slug),
    sum(p.storefront_price*qty),sum(p.price::numeric*qty)
  into items,subtotal,gross
  from requested join public.products p on p.id::text="productId"
  where p.publication_status='published' and p.is_available and p.stock>=qty and qty<=10;
  if items is null or jsonb_array_length(items)<>jsonb_array_length(lines) or subtotal>=100000000000000
  then raise exception 'Invalid bag' using errcode='P6002'; end if;
  fee := case when settings.free_shipping and subtotal>=settings.minimum then 0 else settings.standard end;
  result := jsonb_build_object('items',items,'subtotal',subtotal::text,'discount',(gross-subtotal)::text,
                               'delivery',fee::text,'total',(subtotal+fee)::text);
  return result || jsonb_build_object('revision',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
end
$$;

-- The legacy fee-taking function remains owner-only. A replay must work even
-- when the last unit has sold, a price changed or COD was subsequently disabled.
create function origin_store.submit_checkout(
  attempt uuid, customer jsonb, lines jsonb, revision text, token_hash bytea
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  fingerprint bytea := sha256(convert_to(jsonb_build_array(customer,lines,revision)::text,'UTF8'));
  previous origin_store.orders%rowtype;
  quote jsonb;
  order_lines jsonb;
  placed uuid;
begin
  if attempt is null or octet_length(token_hash) is distinct from 32 then
    raise exception 'Invalid attempt' using errcode='P6003';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(attempt::text,0));
  select * into previous from origin_store.orders where checkout_key=attempt;
  if found then
    if previous.request_hash is distinct from fingerprint or previous.tracking_hash is distinct from token_hash
    then raise exception 'Attempt mismatch' using errcode='P6003'; end if;
    return previous.id;
  end if;

  perform from origin_store.delivery_settings for share;
  perform from public.products where id::text in (select l->>'productId' from jsonb_array_elements(lines) l)
    order by slug for update;
  quote := origin_store.checkout_quote(lines);
  if revision is distinct from quote->>'revision'
  then raise exception 'Quote changed' using errcode='P6004'; end if;
  select jsonb_agg(jsonb_build_object('slug',l->>'slug','quantity',l->'quantity'))
    into order_lines from jsonb_array_elements(quote->'items') l;
  placed := origin_store.place_cod_order(attempt,customer,order_lines,(quote->>'delivery')::numeric);
  update origin_store.orders set notes=customer->>'notes',tracking_hash=token_hash,request_hash=fingerprint
    where id=placed and subtotal=(quote->>'subtotal')::numeric;
  if not found then raise exception 'Quote changed' using errcode='P6004'; end if;
  insert into origin_store.order_history(order_id,status,payment_status,event)
    values (placed,'pending','unpaid','Order placed');
  return placed;
end
$$;

create function origin_store.tracked_order(token_hash bytea) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from origin_store.orders where tracking_hash=token_hash
$$;

create function origin_store.transition_order(
  target uuid, next_state text, received boolean, actor uuid
) returns void language plpgsql security definer set search_path = '' as $$
declare
  current_order origin_store.orders%rowtype;
  line record;
  saved integer;
  description text;
begin
  select * into current_order from origin_store.orders where id=target for update;
  if not found then raise exception 'Unknown order' using errcode='P6005'; end if;
  if actor is null or (
    (current_order.status='pending' and next_state='confirmed') or
    (current_order.status='confirmed' and next_state='processing') or
    (current_order.status in ('processing','packed') and next_state='shipped') or
    (current_order.status='shipped' and next_state='delivered') or
    (current_order.status in ('pending','confirmed','processing','packed') and next_state='cancelled') or
    (current_order.status in ('shipped','delivered') and next_state='returned' and received) or
    (current_order.status='returned' and current_order.payment_status='collected' and next_state='refunded')
  ) is not true then raise exception 'Invalid transition' using errcode='P6006'; end if;

  if next_state in ('cancelled','returned') then
    -- Lock by current slug, restore by immutable product ID even after a rename.
    for line in
      select p.id,p.stock,i.quantity from origin_store.order_items i
      join public.products p on p.id=i.product_id where i.order_id=target
      order by p.slug for update of p
    loop
      update public.products set stock=stock+line.quantity where id=line.id returning stock into strict saved;
      if line.stock is null or saved is distinct from line.stock+line.quantity then raise exception 'Stock mismatch'; end if;
      insert into origin_store.inventory_movements
        (product_id,kind,stock_before,delta,stock_after,order_id,actor_id,reason)
      values (line.id,'restock',line.stock,line.quantity,saved,target,actor,'COD order '||next_state);
    end loop;
  end if;
  description := case next_state when 'returned' then 'Return received and restocked'
    when 'cancelled' then 'Cancelled and restocked' when 'delivered' then 'Delivered and cash collected'
    when 'refunded' then 'Refund confirmed' else initcap(next_state) end;
  update origin_store.orders set status=case when next_state='refunded' then status else next_state end,
    payment_status=case next_state when 'delivered' then 'collected' when 'refunded' then 'refunded' else payment_status end
    where id=target returning * into current_order;
  insert into origin_store.order_history(order_id,status,payment_status,actor_id,event)
    values (target,current_order.status,current_order.payment_status,actor,description);
end
$$;

create policy backend_orders on origin_store.orders for select to origin_backend using (true);
create policy backend_lines on origin_store.order_items for select to origin_backend using (true);
create policy backend_events on origin_store.order_history for select to origin_backend using (true);
grant select (id,reference,created_at,customer_name,phone,email,address_line1,address_line2,city,
              province_or_territory,postal_code,notes,status,payment_status,subtotal,delivery_charge,total)
  on origin_store.orders to origin_backend;
grant select (order_id,product_name,product_slug,quantity,list_price,unit_price,line_total)
  on origin_store.order_items to origin_backend;
grant select (id,order_id,event,status,payment_status,occurred_at)
  on origin_store.order_history to origin_backend;
revoke all on function origin_store.checkout_quote(jsonb),origin_store.submit_checkout(uuid,jsonb,jsonb,text,bytea),
  origin_store.tracked_order(bytea),origin_store.transition_order(uuid,text,boolean,uuid)
  from public,anon,authenticated,service_role;
grant execute on function origin_store.checkout_quote(jsonb),origin_store.submit_checkout(uuid,jsonb,jsonb,text,bytea),
  origin_store.tracked_order(bytea),origin_store.transition_order(uuid,text,boolean,uuid) to origin_backend;

do $verify$
declare client text;
begin
  foreach client in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(client,'origin_store','USAGE')
      or exists(select from pg_proc where pronamespace='origin_store'::regnamespace
                and has_function_privilege(client,oid,'EXECUTE'))
    then raise exception 'Unexpected private access for %',client; end if;
  end loop;
  if has_function_privilege('origin_backend','origin_store.place_cod_order(uuid,jsonb,jsonb,numeric)','EXECUTE')
    or has_column_privilege('origin_backend','origin_store.orders','tracking_hash','SELECT')
    or has_column_privilege('origin_backend','public.products','stock','UPDATE')
    or exists(select from pg_class where relnamespace='origin_store'::regnamespace
      and relname in ('orders','order_items','order_history') and
      (not relrowsecurity or has_any_column_privilege('origin_backend',oid,'INSERT,UPDATE')
       or has_table_privilege('origin_backend',oid,'DELETE,TRUNCATE')))
  then raise exception 'Unexpected backend privileges'; end if;
end
$verify$;
commit;
