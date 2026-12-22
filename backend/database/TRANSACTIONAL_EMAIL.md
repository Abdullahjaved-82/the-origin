# Transactional order email

## Rollout

1. Confirm migrations 001–007 are installed and back up the database. Keep `origin_store` private. There is no Vercel change, new package, cron job or separate worker to install.
2. In Resend, open Domains → updates.theorigincare.com → Configure. Verify sending and DNS, then turn **both click tracking and open tracking off** before enabling sends. [Link rewriting and tracking pixels](https://resend.com/blog/open-and-click-tracking) are inappropriate for these private messages. Restrict access to provider message history and review retention. The provider and the recipient necessarily receive the email contents, including the private receipt link.
3. Check the existing Railway backend settings without printing their values. Use a sending-only `RESEND_API_KEY` restricted to the verified domain, `EMAIL_FROM` on that domain (bare mailbox or named sender), and single bare mailboxes for `EMAIL_REPLY_TO` and `ADMIN_NOTIFICATION_EMAIL`. Confirm `NODE_ENV=production`, the existing database configuration, outbound HTTPS to api.resend.com and an awake Railway backend. One instance suffices. Keep secrets out of Next.js and logs.
4. Deploy the Express release from `backend/` with `npm ci`, `npm run build`, then `npm start`. Wait for old instances to drain. Checkout works before 008. A temporary queue-unavailable warning is expected until installation. Orders placed before the trigger is installed receive no retroactive receipt. Deploying the SQL first could leave new receipts without a private link.
5. As the same owner used for 006, run [008_transactional_email.sql](008_transactional_email.sql) once in Supabase during a quiet period. The migration is transactional with a five-second lock timeout. Roll back an aborted transaction and retry later. Do not rerun older migrations.
6. Run [verify_008_transactional_email.sql](verify_008_transactional_email.sql) as that owner. Expect RLS, worker reads and leases true, unsafe worker access and client access false, one enabled trigger and zero terminal payloads. The last query returns aggregate counts only, initially empty unless a new history event has occurred. The Express loop retries database availability within a minute.

## What gets sent

| New history event | Mail |
| --- | --- |
| Order placed, pending | Admin notification and customer receipt |
| Confirmed | Customer confirmation |
| Shipped | Customer dispatch notice |
| Delivered | Customer thank-you and shopping link |
| Cancelled | Customer cancellation notice |

Processing, legacy packed, returns and refunds have no mail. There is no history scan. A future eligible transition on an older order can still send a status update. Checkout keeps its existing optional address validation. No customer address means admin notification only. Invalid legacy addresses are skipped. Missing admin configuration affects only admin mail. The schema has no selected variants, courier tracking or customer-visible cancellation reason. Customer emails exclude notes. Amounts use order-line snapshots and the saved delivery charge. Support uses the public CMS email with the reply mailbox as fallback.

The receipt uses the same private `/track#…` fragment as checkout. Only the token digest remains on the order. The backend passes a temporary AES-GCM envelope through a transaction-local setting. Only the first receipt can use it. Later updates direct customers to their saved link without reconstructing the token. Without a usable key at checkout, the receipt will refer to the original link. Never log or forward receipt links. Admin links require the existing authenticated session.

## Delivery, monitoring and recovery

- The owner-only trigger writes one outbox row per order and notification kind in the order transaction. Only committed rows are visible. The backend can read and update worker fields under RLS. It cannot insert or delete jobs. An enqueue error emits a sanitized PostgreSQL warning and lets the commerce transaction proceed. Investigate such warnings promptly since the affected notification may be missing.
- A single paced loop per backend claims jobs using a 90-second lease and row locking. No database transaction spans HTTPS. Customer messages for the same order run in sequence, independently of admin mail. Each attempt has an eight-second HTTP timeout. A crash releases work through lease expiry. The exact encrypted request and stable hashed idempotency key survive retries. Terminal jobs discard ciphertext and image references while retaining the deduplication record.
- Transient failures get up to six attempts, with 30, 120, 480, 1,920 and 7,680 seconds between attempts or a longer provider delay. Work expires after 23 hours, inside [Resend’s 24-hour idempotency window](https://resend.com/changelog/idempotency-keys). Permanent errors end the job. Missing sender, reply address or API key pauses sending. Expiration cleanup still runs while the backend is awake.
- The [free plan](https://resend.com/features/email-api) allows 100 emails per UTC day and 3,000 per month across the account. A fully delivered order with email uses five sends. Check usage regularly. [Quota errors](https://resend.com/docs/api-reference/rate-limit) pause the local loop until the next UTC day for daily exhaustion or for a day on monthly exhaustion. Pending jobs may expire. Upgrade before capacity runs out.
- Monitor Railway `[mail]` warnings, PostgreSQL enqueue warnings, the verification counts and provider delivery/bounce results. A sent row means API acceptance only. Verify the provider outcome before contacting a customer manually. Do not reset completed jobs or replay expired messages.
- Drain all pending jobs before planned key rotation. A purpose-specific encryption key is derived from the API key. Losing or changing that secret makes existing encrypted payloads unreadable. Revoke a compromised key immediately regardless of pending work. Investigate affected messages privately.
- For rollback, pause the sender and have the owner disable the `queue_order_email` trigger on `origin_store.order_history` before reverting Express. Keep the table and its deduplication history. Resolve pending work before resuming. Re-enable the trigger only with a compatible release. Events during the pause are not backfilled.

## Verification

From the repository root run `npm --prefix backend run preview:emails`. Open `backend/email-previews/{received,admin,confirmed,shipped,delivered,cancelled}.html` individually. They contain synthetic data, embedded local images and inert actions. Plain-text companions are generated too. The directory is ignored and excluded from compiled output.

Run `npm --prefix backend test` for the regular tests and mocked provider cases. For the separate outbox integration test use a fresh, disposable TLS PostgreSQL fixture on loopback only. Apply `database/tests/backend_access.sql` as documented for the foundation fixture, then migrations 006, 007 and 008. From `backend/` set the existing local-only `TEST_DATABASE_URL` and `SUPABASE_DB_CA_CERT` for the fixture and run `node --import tsx --test test/email-outbox.test.ts` before other tests create orders. This test writes synthetic orders and uses an injected mock for every send. Never point it at a shared store.

For an authorized live-provider smoke test, use an isolated staging database and Redis, a restricted sending key, and two inboxes you control. Never clone customer records. Use one synthetic delivered path and one cancelled path. Confirm one message per applicable event, matching totals, replies, blocked images, mobile layout, no tracking pixels or redirects, and no duplicate on checkout replay. Staging emails still target the production storefront, so inspect link structure without opening staging tokens there. After rollout, verify the genuine receipt link only with a consenting recipient on their own legitimate order. Never publish inbox screenshots with identifiers or links.
