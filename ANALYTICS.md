# Storefront analytics

Set `NEXT_PUBLIC_GA_ID` to the GA4 web stream measurement ID at **production build time**. Leave it unset to disable collection. Only a production build running at `https://www.theorigincare.com` can initialize the tag. There is no GTM container, server secret or backend endpoint.

## Before enabling the stream

1. In GA4 Admin, open **Data streams → Web → Enhanced measurement**. Turn off Enhanced Measurement for this stream, including history-based page views, outbound clicks, site search and form interactions. The app sends page views and contact events itself. [Google's page view settings](https://developers.google.com/analytics/devguides/collection/ga4/views) explain why disabling the initial page view alone is insufficient.
2. Under **Configure tag settings**, turn off automatic event detection and user-provided data collection. Keep Google signals and advertising personalization off. Check that there are no other tags or destinations collecting the same events. See [Google tag settings](https://support.google.com/analytics/answer/12131703).
3. Set the reporting currency to PKR and time zone to Pakistan. Check that `purchase` is a key event. Register `placement` as an event-scoped custom dimension to distinguish footer and floating `whatsapp_click` events if needed.
4. Review and publish the **Privacy Policy** in Website Settings before rollout. The banner links to `/policies/privacy` only when the CMS lists a published policy. Describe Google Analytics, the data and cookies used, purposes, recipients, configured retention, transfers, how to withdraw, and how to contact the business about privacy requests. Verify these details against the actual property settings and applicable requirements. This feature does not publish legal text.

## Analytics consent

The storefront starts with analytics off. No analytics frame, Google script, consent ping or event queue is created until **Accept analytics**. Acceptance records one current page view. Earlier actions are discarded, including recovered orders created before permission. **Decline** leaves shopping fully functional. Cart and checkout show the choices in the page flow away from order controls.

The first-party local storage key `origin.analytics.consent.v1` holds a choice and timestamp for 180 days from the decision. Visits do not extend it. Missing, invalid or expired consent cannot enable tracking. If storage fails, an explicit decision applies in memory to the current document and may need to be repeated on reload. Browser Do Not Track, Global Privacy Control and `window["ga-disable-" + measurementId]` override acceptance. Advertising storage, ad user data and ad personalization stay denied.

Use **Cookie preferences** in the footer or below checkout to change the choice. Withdrawal stops the tag, drops queued events, removes the local analytics order history and expires accessible first-party GA cookies. Other tabs sync through storage events. This cannot recall previously transmitted requests, erase data held by Google or delete cookies inaccessible to this origin. Essential bag, checkout and tracking storage are independent.

## What is measured

The direct Google tag runs asynchronously in a hidden same-origin document at `/analytics/frame.html`. Its document has no referrer, checkout fields, links or history changes. This separates automatic document listeners from the shop. It is not a security sandbox. The app supplies public paths and the preceding tracked path only. Query strings, hashes, external referrers, search terms and campaign parameters are intentionally omitted. This limits attribution. Google can still receive standard device and network information and set analytics cookies.

- `page_view` counts a visit to a public pathname, including cart and checkout. Filters, sorting and pagination update list impressions without counting a separate page. Admin, authentication and tracking are excluded.
- `view_item_list`, `select_item` and `view_item` use catalogue data. List impressions describe the rendered set, not scroll visibility.
- `add_to_cart` and `remove_from_cart` use quantity changes after successful bag writes. Automatic cleanup is excluded. `view_cart` uses the hydrated bag and `begin_checkout` uses the first confirmed quote.
- `purchase` means **COD order placed**. It does not measure payment collection or reverse cancellations. Merchandise value excludes shipping. Item prices are selling prices and discounts are per unit. The public order reference is the transaction ID. The browser remembers the last 50 references in local storage. A recovered receipt uses its saved slug if the product has left the public catalogue, and omits unknown category data.
- The order already exists when the purchase event is queued. The redirect waits at most 400 ms for tag processing. Blockers, offline visits and slow loads can lose events. Use backend orders for reconciliation.
- `whatsapp_click` reports only the placement, never the phone number, destination or message.

After rollout, verify a consented public visit in Realtime or DebugView. Check for one page view per navigation and no automatic form, search or outbound-link events. Use an isolated stream and synthetic checkout service for purchase tests.
