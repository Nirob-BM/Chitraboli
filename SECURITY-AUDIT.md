# Security audit — 26 November 2026

## Rules
Customers can read only their own private records; only administrators can edit inventory. Checkout totals come from inventory, never browser prices. Outbound messages use stored order identities. Browser payment hints cannot settle or cancel payments. Settled records were not changed.

## Checked paths and results
- **Shop/product detail:** read product display and structured-data rendering; text is React-escaped and structured data escapes HTML delimiters. Live ordinary-user and guest product edits were blocked.
- **Cart and guest merge:** read CartContext and the merge function; customer cart ownership is enforced. New cart-write validation derives prices, names and cover images from inventory, including the merge function's inserts/updates. A live customer cart with forged price/name read back real inventory values; the temporary item was deleted.
- **Checkout/confirmation:** read CheckoutModal and create-order. Closed direct order-insert permissions, which bypassed totals validation and stock checks. Added bounded payload validation and minor-unit totals. Live direct forged inserts were blocked for customers and guests. Inventory quoting rejects unavailable products rather than trusting submitted prices. No real order was placed during this audit.
- **Payment initiation, return page and callback:** read initiation and callback plus existing payment-state tests. Browser cancellation hints now leave both records unchanged; failures require provider verification. A regression test executes the actual callback with a database double and confirms zero writes for cancel/failure/aborted. No unsettled transactions were available for a live cancellation test. Live gateway settlement was not exercised.
- **Tracking:** read tracking function and endpoint. Disabled unused browser RPC execution; current endpoint still supports guest order-number/phone verification and rate limiting. Browser RPC was blocked; endpoint not-found remained safe for customer and guest requests.
- **Admin orders/notifications:** read Admin status updates, delivery notification hook, SMS and status-email functions. Names, recipients, item totals, order status and rider identity now derive from saved records. Delivery SMS requires a shipped order and an assigned rider. No customer SMS or email was sent during testing.
- **Contact:** read page and contact function. Bounded schema checks now run on both sides; direct inserts cannot bypass the protected endpoint. Browser short-message submission showed an error and made no submission. Malformed phone payloads were rejected server-side.
- **Reviews:** read ReviewForm and review policies. Author ownership and text limits now apply server-side and client-side. A forged author insert was blocked. Public review display excludes private ownership fields.
- **My Account:** read profile hook, overview, addresses, security, settings and wishlist paths. Existing ownership policies protect addresses/wishlist/profiles. Added bounded profile/address validation and protected initial wallet/verification values. Oversized address insert was blocked. Signed-in password changes now send the entered current password. Password changes were not executed.
- **Admin inventory/collections/categories/menus/content/settings:** read write paths and live access policies. Existing product writes are admin-only. Added future product field validation and menu-script URL rejection. CMS text uses normal React rendering; no user-supplied raw HTML was found in the searched frontend paths. Existing content/settings and example products were not altered.
- **AI/voice/TTS:** existing shared session checks and role sanitization remain in place. Existing tests cover privileged roles and fabricated assistant history; paid provider calls were not exercised.
- **Secrets:** frontend credential-pattern review found no private API keys. Public connection, map and publisher identifiers are not private credentials. This is not a guarantee against every possible secret format.
- **Dependencies:** updated routing, auth client, validation and map packages; refreshed obsolete lockfile entries from removed visualization features. Pinned patched transitive runtime packages. Image tooling now matches the existing local Vite setup.

## HttpOnly cookies — not implemented
This app uses browser-managed bearer sessions and direct Cloud data calls. JavaScript cannot create HttpOnly cookies. A real implementation requires a same-origin server/proxy to own login, token refresh, logout, OAuth callbacks and authenticated data calls, with Secure/SameSite cookies and CSRF protection. No supported same-origin server was configured here; cross-site function cookies would not safely replace existing sessions. Browser-readable cookies were not added or presented as HttpOnly. Existing authentication remains intact.

## Remaining limitations
- Legitimate guest/COD checkout still reserves stock before payment by design. Closing direct database inserts removes the price/stock bypass, but determined automated fake orders need persistent abuse protection and reservation expiry as a separate change; this audit does not claim that abuse is impossible.
- Six informational public catalogue/content/image-listing findings remain unchanged; none were ignored.
- The critical unpaid-stock-reservation finding remains active: the direct insert exploit is blocked, but guest/COD pre-payment reservation remains supported and its broader abuse risk is not claimed fixed.
- Final production dependency scan: no known vulnerabilities across 54 production dependencies. Development-tool advisories are outside that scanner's coverage.
- This review combines live access checks, source review and regression tests, not penetration testing of every screen or third-party service. Full successful checkout, payment settlement, outbound messages and password-change flows were not run.

## Changed source files
`src/lib/formValidation.ts`, `src/components/CheckoutModal.tsx`, `src/components/ReviewForm.tsx`, `src/pages/Contact.tsx`, `src/pages/Admin.tsx`, `src/hooks/useUserProfile.ts`, `src/hooks/useDeliveryNotifications.ts`, `src/components/profile/ProfileAddresses.tsx`, `src/components/profile/ProfileSecurity.tsx`, `src/components/admin/MenuEditor.tsx`, `supabase/functions/_shared/checkout-validation.ts`, `supabase/functions/_shared/security-rules.ts`, `supabase/functions/create-order/index.ts`, `supabase/functions/payment-callback/index.ts`, `supabase/functions/send-order-sms/index.ts`, `supabase/functions/send-order-status-email/index.ts`, `supabase/functions/submit-contact-message/index.ts`, migrations `0007` and `0008`, security tests, package/lockfiles, `AGENTS.md`, and `roadmap.md`. Complete source is kept in the project, not partial chat snippets.

## Run locally
```bash
npm install
npm run dev
```
Open `http://localhost:8080`. Run regression tests with Bun:
```bash
bun run test
```
Cloud functions and data require the project's configured environment values; private provider keys belong in server secret storage, not committed environment files. No custom Lovable-only runtime was added.