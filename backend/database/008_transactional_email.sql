-- Run once after 007 as the owner of order_history. No backfill.
begin;
set local lock_timeout = '5s';
set local search_path = pg_catalog;

create table origin_store.email_outbox (
  id bigint generated always as identity primary key,
  order_id uuid not null references origin_store.orders(id),
  kind text not null check (kind in ('received','admin','confirmed','shipped','delivered','cancelled')),
  created_at timestamptz not null default clock_timestamp(),
  due_at timestamptz default clock_timestamp(),
  lease uuid,
  attempts integer not null default 0 check (attempts between 0 and 6),
  result text check (result in ('sent','skipped','invalid','expired','failed','retry','quota','configuration')),
  sealed text,
  images jsonb,
  unique (order_id,kind),
  check (due_at is not null or (sealed is null and lease is null and images is null))
);
create index email_due on origin_store.email_outbox(due_at,id) where due_at is not null;
alter table origin_store.email_outbox enable row level security;
revoke all on origin_store.email_outbox from public,anon,authenticated,service_role;
grant select, update (due_at,lease,attempts,result,sealed,images) on origin_store.email_outbox to origin_backend;
create policy backend_mail_read on origin_store.email_outbox for select to origin_backend using (true);
create policy backend_mail_work on origin_store.email_outbox for update to origin_backend using (true) with check (true);

-- History is immutable and written only by the checked checkout/transition
-- functions. Jobs become visible at the same commit as the stock movement.
create function origin_store.queue_order_email() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  recipient text;
  envelope text;
begin
  select email into recipient from origin_store.orders where id=new.order_id;
  if new.status='pending' and new.event='Order placed' then
    insert into origin_store.email_outbox(order_id,kind) values(new.order_id,'admin')
      on conflict (order_id,kind) do nothing;
    if recipient is not null then
      envelope := nullif(current_setting('origin.receipt_envelope',true),'');
      insert into origin_store.email_outbox(order_id,kind,sealed,images)
        select new.order_id,'received',envelope,jsonb_object_agg(i.product_slug,p.image_url)
        from origin_store.order_items i join public.products p on p.id=i.product_id
        where i.order_id=new.order_id
        on conflict (order_id,kind) do nothing;
    end if;
  elsif recipient is not null and new.status in ('confirmed','shipped','delivered','cancelled') then
    insert into origin_store.email_outbox(order_id,kind) values(new.order_id,new.status)
      on conflict (order_id,kind) do nothing;
  end if;
  return new;
exception when others then
  -- A queue fault must not roll back an otherwise valid COD operation.
  raise warning 'Order email enqueue failed (%)',sqlstate;
  return new;
end
$$;
revoke all on function origin_store.queue_order_email() from public,anon,authenticated,service_role,origin_backend;
create trigger queue_order_email after insert on origin_store.order_history
  for each row execute function origin_store.queue_order_email();
commit;
