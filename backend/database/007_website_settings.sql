-- Run as the migration owner after 006. Product ownership constraints stay intact.
begin;
set local lock_timeout = '5s';
alter table origin_store.website_settings
  add column announcement_label text,
  add column revisions jsonb not null default '{}' check (jsonb_typeof(revisions)='object');
alter table origin_store.business_policies
  drop constraint business_policies_slug_check,
  add constraint business_policies_slug_check check (slug in ('shipping','returns','privacy','faq','terms')),
  add column updated_at timestamptz not null default now();
insert into origin_store.business_policies(slug,title) values ('terms','Terms and Conditions');

revoke all on origin_store.website_settings, origin_store.business_policies from public,anon,authenticated,service_role;
grant select, update (announcement_enabled,announcement_text,announcement_url,announcement_label,
  homepage,contact_details,social_links,footer,revisions) on origin_store.website_settings to origin_backend;
grant select, update (title,body,published,updated_at) on origin_store.business_policies to origin_backend;
create policy backend_website_read on origin_store.website_settings for select to origin_backend using (singleton);
create policy backend_website_edit on origin_store.website_settings for update to origin_backend
  using (singleton) with check (singleton);
create policy backend_policy_read on origin_store.business_policies for select to origin_backend
  using (slug in ('shipping','returns','privacy','terms'));
create policy backend_policy_edit on origin_store.business_policies for update to origin_backend
  using (slug in ('shipping','returns','privacy','terms')) with check (slug in ('shipping','returns','privacy','terms'));

-- Disjoint namespaces also protect website uploads during rolling deployments.
create table origin_store.website_uploads (
  id uuid primary key,
  cloud_name text not null check (cloud_name ~ '^[a-zA-Z0-9_-]+$'),
  public_id text unique not null check (public_id = 'the-origin/website/' || id::text),
  secure_url text check (secure_url like 'https://res.cloudinary.com/' || cloud_name || '/image/upload/%'),
  state text not null default 'pending' check (state in ('pending','attached','retired')),
  cleanup_at timestamptz default (now() + interval '24 hours'),
  check ((state = 'attached') = (cleanup_at is null)),
  check (state <> 'attached' or secure_url is not null)
);
create index website_cleanup_due on origin_store.website_uploads(cleanup_at) where cleanup_at is not null;
alter table origin_store.website_uploads enable row level security;
revoke all on origin_store.website_uploads from public, anon, authenticated, service_role;
grant select, delete on origin_store.website_uploads to origin_backend;
grant insert (id, cloud_name, public_id), update (secure_url, state, cleanup_at)
  on origin_store.website_uploads to origin_backend;
create policy backend_website_uploads on origin_store.website_uploads
  for all to origin_backend using (true) with check (true);


commit;
