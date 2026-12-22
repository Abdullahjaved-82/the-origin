# Website settings rollout

## Install

1. Back up the database. Confirm migrations 001 through 006 are installed in order. Use the schema owner in the Supabase SQL editor. Keep the private schema out of the Data API.
2. Run `backend/database/007_website_settings.sql` once. The five-second lock timeout aborts the transaction if other work blocks it. Roll back an aborted transaction and retry during a quiet period. Never replay earlier migrations over an existing store.
3. Run `backend/database/verify_007_website_settings.sql` as the same owner. Expect one singleton, four dated policy rows (new Terms is unpublished), three rows with RLS, backend read and backend edit true, client access false, and zero invalid assets. Existing FAQ, publication states and ownership are preserved. Stop if any result differs.
4. Release the Express backend on Railway from `backend/` using `npm ci`, `npm run build`, then `npm start`. Confirm `GET /api/website` returns 200, anonymous `GET /api/admin/website` returns 401 and unpublished policies return 404.
5. Release the Next.js root project on Vercel with its existing API URL and build command `npm run build`. No new environment variables are needed. Check `/admin/settings/website`, the storefront and the bag. Review genuine policy text and explicitly publish each approved policy. No sample policy or offer is installed.

## Operations and recovery

- Section updates use separate revision tokens and one database transaction. On conflict, copy edits, reload the latest version and merge manually. A timeout may follow a successful commit. Reload before retrying if the next attempt reports a conflict.
- Public responses use versioned Redis keys with a five-minute TTL. PostgreSQL gates every policy read and supplies the active revision. Catalogue keys are independent. Keep the existing Supabase, Upstash and Cloudinary credentials on the backend.
- Website uploads use `the-origin/website/`. Unattached uploads expire after 24 hours. Replacement starts a 15-minute grace period only after the last reference is removed. The existing five-minute worker retries provider failures. Clearing an override restores the original local photograph where available.
- If a release fails, roll back the frontend first and the API second. Leave migration 007 installed. Do not drop tables or revert product/order data. Before restoring damaged CMS data, pause editing and cleanup, reconcile registry IDs with Cloudinary, and restore the settings, policies and website registry together from the same backup. Rotate the restored site and affected section revisions to avoid previously cached values. Re-upload missing assets through the editor.

## Isolated regression testing

Use a disposable loopback TLS PostgreSQL database named `origin_foundation_test` only. Bootstrap roles and run `tests/backend_access.sql` (includes migrations through 005), then 006, 007 and the verification script. Set `TEST_DATABASE_URL` to its `origin_api` login and `SUPABASE_DB_CA_CERT` to the fixture certificate. Run `npm test` in `backend/`. The database tests change synthetic content. Auth, Redis REST and Cloudinary use test doubles. Without the fixture URL the database cases are skipped.
