-- Read-only, run as owner after 006. No personal data, tokens or order contents.
begin transaction read only;
set local search_path = pg_catalog;
-- Expect true RLS and false for all three client access flags and backend_delete.
select relname, relrowsecurity,
  has_any_column_privilege('anon',oid,'SELECT,INSERT,UPDATE') as anon_access,
  has_any_column_privilege('authenticated',oid,'SELECT,INSERT,UPDATE') as authenticated_access,
  has_any_column_privilege('service_role',oid,'SELECT,INSERT,UPDATE') as service_access,
  has_table_privilege('origin_backend',oid,'DELETE,TRUNCATE') as backend_delete,
  has_any_column_privilege('origin_backend',oid,'INSERT,UPDATE') as writes_only_delivery
from pg_class where relnamespace='origin_store'::regnamespace
and relname in ('orders','order_items','order_history','delivery_settings');

-- Expect false for client roles. Only the legacy place_cod_order is false for backend.
select proname, has_function_privilege('origin_backend',oid,'EXECUTE') as backend,
  has_function_privilege('anon',oid,'EXECUTE') as anon,
  has_function_privilege('authenticated',oid,'EXECUTE') as authenticated,
  has_function_privilege('service_role',oid,'EXECUTE') as service_role
from pg_proc where pronamespace='origin_store'::regnamespace and proname in
  ('place_cod_order','checkout_quote','submit_checkout','tracked_order','transition_order');

-- All false. Repeat with the actual API login substituted for origin_backend.
select has_column_privilege('origin_backend','public.products','stock','UPDATE') as direct_stock_write,
  has_column_privilege('origin_backend','origin_store.orders','tracking_hash','SELECT') as reads_hash,
  has_column_privilege('origin_backend','origin_store.orders','checkout_key','SELECT') as reads_key;
-- Expect zero settings before configuration, one after. Missing history must be zero.
select (select count(*) from origin_store.delivery_settings) as settings_rows,
  (select count(*) from origin_store.orders o where not exists
    (select from origin_store.order_history h where h.order_id=o.id)) as missing_history;
rollback;
