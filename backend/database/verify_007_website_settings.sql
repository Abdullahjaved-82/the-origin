begin read only;
select count(*) as singleton_rows from origin_store.website_settings where singleton;
select slug,published,updated_at is not null as dated from origin_store.business_policies
 where slug in ('shipping','returns','privacy','terms') order by slug;
select relname,relrowsecurity,
  has_table_privilege('origin_backend',oid,'SELECT') as backend_read,
  has_any_column_privilege('origin_backend',oid,'UPDATE') as backend_edit,
  exists(select from unnest(array['anon','authenticated','service_role']) as r(role_name)
    where has_any_column_privilege(role_name,oid,'SELECT,INSERT,UPDATE') or has_table_privilege(role_name,oid,'DELETE')) as client_access
 from pg_class where relnamespace='origin_store'::regnamespace
 and relname in ('website_settings','business_policies','website_uploads');
select count(*) as invalid_assets from origin_store.website_uploads
 where public_id <> 'the-origin/website/' || id::text or (state='attached') <> (cleanup_at is null);
rollback;
