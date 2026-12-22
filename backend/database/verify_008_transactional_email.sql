begin read only;
select relrowsecurity as rls_enabled,
  has_table_privilege('origin_backend',oid,'SELECT') as worker_reads,
  has_column_privilege('origin_backend',oid,'lease','UPDATE') as worker_leases,
  has_table_privilege('origin_backend',oid,'INSERT,DELETE,TRUNCATE') as unsafe_worker_access,
  exists(select from unnest(array['anon','authenticated','service_role']) as r(role_name)
    where has_any_column_privilege(role_name,oid,'SELECT,INSERT,UPDATE')
    or has_table_privilege(role_name,oid,'DELETE,TRUNCATE')) as client_access
from pg_class where oid='origin_store.email_outbox'::regclass;
select count(*) as active_triggers from pg_trigger where tgrelid='origin_store.order_history'::regclass
  and tgname='queue_order_email' and tgenabled='O';
select count(*) as terminal_payloads from origin_store.email_outbox
  where due_at is null and (sealed is not null or images is not null);
select kind,coalesce(result,'waiting') as outcome,due_at is not null as pending,count(*)
  from origin_store.email_outbox group by 1,2,3;
rollback;
