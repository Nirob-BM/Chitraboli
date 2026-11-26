# Checkout stock-error review

## Customer rule
Sold-out products must not appear purchasable. If stock changes or a saved cart contains unavailable quantities, checkout must explain the problem, preserve the cart, and offer a way to correct it. Stock protection must remain enforced.

## Places checked by reading code
| Place | Result |
| --- | --- |
| Homepage featured products (`src/pages/Index.tsx`) | Fixed missing quantity passed to product cards. |
| New arrivals (`src/components/NewArrivalsSection.tsx`) | Fixed missing quantity passed to product cards. |
| Special offers (`src/components/SpecialOffersSection.tsx`) | Fixed missing quantity passed to product cards. |
| Shop (`src/pages/Shop.tsx`) and shared `ProductCard.tsx` | Already disable zero-stock purchase buttons; unchanged. |
| Related products (`src/components/RelatedProducts.tsx`) | Now fetches quantities and respects unavailable flags. |
| Product detail (`src/pages/ProductDetail.tsx`) | Purchase button already guarded; handler and search-engine availability now also respect stock. |
| Wishlist (`src/hooks/useWishlist.ts`, `src/components/profile/ProfileWishlist.tsx`) | Fetches quantity; zero-stock items now show unavailable and cannot be added. |
| Chat products and gift finder (`src/components/ChatProductCards.tsx`, `src/lib/chatAssistant.ts`, `src/components/AIAssistantPanel.tsx`) | Shared buyability now excludes zero stock; add handler guarded. Assistant already consumes the live product hook. |
| AI catalogue (`supabase/functions/ai-chat/index.ts`) | Now uses quantity as well as availability flag; catalogue-load failure no longer invents purchasable stock. Deployed; live model replies not exercised. |
| Guest and signed-in cart (`src/contexts/CartContext.tsx`, `src/components/CartDrawer.tsx`) | Preserves saved quantities for review rather than silently removing products; both paths use the same secure checkout. Unchanged. |
| Checkout quote and submission (`src/components/CheckoutModal.tsx`, `src/lib/checkoutResponse.ts`) | Reads legacy HTTP errors and structured stock conflicts; displays inline message with Review Cart and Check Again. |
| Order creation (`supabase/functions/create-order/index.ts`, `_shared/checkout-validation.ts`) | Continues rejecting unavailable stock and excess quantities; expected stock rejection now returns success:false and a stable code without a transport error. Deployed. |
| Live `reserve_order_stock()` | Read live definition: locks products and rejects insufficient inventory atomically before order insertion. Unchanged. |
| Live `validate_cart_item()` and `merge_guest_cart()` | Read live definitions: quantities bounded, inventory-derived prices, serialized/idempotent guest merge. Carts can retain stale quantities; checkout validates availability. Unchanged. |
| Admin inventory (`src/components/admin/ProductManagement.tsx`) | Already marks zero stock unavailable when saving and displaying; unchanged. |
| Admin category placeholders (`src/components/admin/CategoryManagement.tsx`) | Creates unavailable placeholders; unchanged. |

Repository search for inventory references and order insertion found no separate background inventory-reservation path. Payment and outbound-message paths were not changed. No existing order, stock quantity, permission, setting, or example record was modified.

## Verification
- Live sold-out checkout: HTTP 200, success:false, item-specific stock message; Next disabled.
- Live quantity 10 against recorded stock 9: quantity-specific rejection; reducing to 9 produces a valid quote and enables Next.
- Review Cart returns to saved cart; removing an unavailable item produces the empty-cart state.
- Above flows passed at 1090×646 and 390×844, with no uncaught page errors.
- Homepage real zero-stock product shows Out of Stock and a disabled purchase button.
- Simulated final-submit stock race returns to inline recovery with the cart intact; no order was created.
- `bun run test`: 33 passed, 0 failed. Preview diagnostics: build OK.
- Wishlist, related products, admin controls and AI catalogue were code-reviewed, not separately exercised in a signed-in browser.

## Run locally
```sh
npm install
npm run dev
```
Open `http://localhost:8080`.
```sh
bun run test
```
The frontend is standard React/Vite. Deploy the changed functions to your configured Cloud-compatible backend for the server-side behaviour; starting the local frontend alone does not deploy functions.