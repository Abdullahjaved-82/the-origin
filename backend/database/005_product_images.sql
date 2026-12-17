-- Run once after 004, before deploying the image endpoints.
begin;
set local lock_timeout = '5s';

-- Only assets issued by this application enter this registry. Existing external
-- URLs and legacy product_images rows never acquire deletion rights.
create table origin_store.image_uploads (
  id uuid primary key,
  cloud_name text not null check (cloud_name ~ '^[a-zA-Z0-9_-]+$'),
  public_id text unique not null check (public_id = 'the-origin/products/' || id::text),
  secure_url text check (secure_url like 'https://res.cloudinary.com/' || cloud_name || '/image/upload/%'),
  state text not null default 'pending' check (state in ('pending','attached','retired')),
  cleanup_at timestamptz default (now() + interval '24 hours'),
  check ((state = 'attached') = (cleanup_at is null)),
  check (state <> 'attached' or secure_url is not null)
);
create index image_cleanup_due on origin_store.image_uploads(cleanup_at) where cleanup_at is not null;
alter table origin_store.image_uploads enable row level security;
revoke all on origin_store.image_uploads from public, anon, authenticated, service_role;
grant select, delete on origin_store.image_uploads to origin_backend;
grant insert (id, cloud_name, public_id), update (secure_url, state, cleanup_at)
  on origin_store.image_uploads to origin_backend;
create policy backend_image_uploads on origin_store.image_uploads
  for all to origin_backend using (true) with check (true);

-- No changes to the products visibility policy or the private schema's exposure.
grant select, delete on origin_store.product_images to origin_backend;
grant insert (id, product_id, cloudinary_public_id, secure_url, alt_text, display_order),
      update (alt_text, display_order) on origin_store.product_images to origin_backend;
create policy backend_product_images on origin_store.product_images
  for all to origin_backend using (true) with check (true);

do $verify$
declare
  client text;
begin
  foreach client in array array['anon','authenticated','service_role'] loop
    if has_any_column_privilege(client,'origin_store.product_images','SELECT,INSERT,UPDATE')
       or has_any_column_privilege(client,'origin_store.image_uploads','SELECT,INSERT,UPDATE')
       or has_table_privilege(client,'origin_store.image_uploads','DELETE')
       or has_table_privilege(client,'origin_store.product_images','DELETE')
    then raise exception 'Unexpected image access for %', client; end if;
  end loop;
  if not (select relrowsecurity from pg_class where oid='origin_store.product_images'::regclass)
     or has_column_privilege('origin_backend','origin_store.product_images','secure_url','UPDATE')
     or has_column_privilege('origin_backend','public.products','stock','UPDATE')
  then raise exception 'Check image RLS and backend privileges'; end if;
end
$verify$;
commit;
