# Requested review fixes

## Checkout stock error
- [x] Read inventory validation and reproduce sold-out checkout against real inventory.
- [x] Align homepage, related products, wishlist, gift suggestions, AI catalogue and product details with finite stock.
- [x] Keep stock protection and provide inline checkout rejection with cart review and retry actions.
- [x] Verify live rejection and cart recovery at desktop and phone sizes; 33 regression tests pass. Final-submit stock conflict tested with a simulated response, without creating an order.

- [x] Payment results: verify saved status, clear once, reuse orders and provide recovery actions (1–3, 21).
- [x] Cart: reliable merge, serialized quantity changes and visible persistence failures (4–5, 7–8).
- [x] Checkout: stock/price validation, payment availability, phone validation and private progress (9–15).
- [x] Privacy/settings/loading: redact logs, correct WhatsApp setting, defer checkout, loading errors and warnings (16–20).
- [x] Accessibility and presentation: labels, line totals, delivery clarity, tokens and mobile controls (22–33).
- Excluded by request: leave the Test product and Demo category unchanged (6).
- Reported root-file error: neither the named file nor instruction-like property exists in this React project; validate actual diagnostics.
## Verification limitations
- Live gateway settlement could not be exercised: bKash gateway reports not configured.
- Real inventory has zero stock quantities; no quantities were invented or increased. A temporary QA item/order verified checkout and tracking, then was removed.
- Browser checks passed for signed-in cart merge, three-unit addition, phone rejection, COD confirmation, CHB tracking and mobile fit; six regression tests passed.

# Admin dashboard review fixes (all 30 requested)
- [x] Customer data erasure and saved notes (1–2).
- [x] Product form: sizes/colors/stock/SKU, photo handling, upload failures, refresh, validation, errors (3–12, 27).
- [x] Orders/customers/charts: load errors, paging, paid-only sales, forward-only statuses, per-order spinners, verified success (13–20, 30).
- [x] Menu, phones and access: collapsed menu, phone slide-over, retry on access check, section in address, unsaved warning, labels, keyboard cards (21–26, 28–29).

# Selected security scan findings
- [x] Protect paid AI endpoints with verified user sessions and restrict caller-supplied chat roles.
- [x] Bind delivery SMS to the customer phone saved on its order and approved notification types.
- [x] Restrict media-library records to administrators and expose only approved public review fields.
- [x] Test, deploy, and verify the selected security protections; 13 regression tests pass.

# Full security audit
- [x] Audit live access rules and prevent direct checkout/price validation bypasses.
- [x] Harden payment returns, delivery messages, and customer form validation.
- [x] Check frontend secrets and verify protections with 24 tests and customer/guest browser requests.
- [x] Assess HttpOnly sessions without breaking login or guest checkout; implementation needs an unavailable same-origin server/proxy.
- [ ] HttpOnly session implementation — blocked by missing same-origin server/proxy hosting; existing browser auth preserved.
- Unverified: live payment settlement, outbound SMS/email, password changes, and a full successful checkout; no settled records changed.
- Remaining abuse risk: valid guest/COD orders reserve inventory before payment; direct database bypass is closed but persistent anti-abuse/expiry is not provided here.

# Selected security findings (November 26, 2026)
- [x] Verify order creation restrictions, tighten public content and storage listings, preserve the public product catalogue, validate live policies, and update only the eight requested findings.

## Selected security findings (November 26, 2026, follow-up)
- [x] Restrict role checks to the signed-in caller; live tests allowed an admin to check their own role and returned false for anonymous and cross-account checks.
- [x] Derive new profile email verification from trusted confirmation state; no existing unconfirmed profiles were marked verified.
- [x] Review signup, profile, role-gated screens, policy calls, and database triggers; 41 project tests pass.

## Selected security findings (December 1, 2026)
- [x] Prevent administrators from updating their own orders or changing their own wallet/store credit.
- [x] Enforce active-account status across private account data, signed-in features, and protected pages.
- [x] Verify the three selected controls in the live database, signed-in preview, and 44 regression tests; leave all other findings untouched.
