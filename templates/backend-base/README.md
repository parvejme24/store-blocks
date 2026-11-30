# Storefront API

The generated backend mounts modules from `store.config.json`. Set `NEXT_PUBLIC_API_URL` in the frontend to the public backend URL, and set `FRONTEND_URL` in the backend to the frontend origin. Requests include cookies; serve both apps on the same site in production.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create a customer account and session |
| POST | `/api/auth/login` | Sign in; sets HttpOnly access and refresh cookies |
| POST | `/api/auth/refresh` | Renew the access cookie |
| POST | `/api/auth/logout` | Clear the session cookies |
| GET | `/api/auth/me` | Signed-in customer summary |
| POST | `/api/auth/forgot-password` | Request an emailed code using `{ email }` |
| POST | `/api/auth/verify-otp` | Verify `{ email, code }`; returns a one-use reset token |
| POST | `/api/auth/reset-password` | Submit `{ email, resetToken, password }` |
| POST | `/api/storefront/contact` | Save `{ name, email, subject, message }` |
| POST | `/api/storefront/newsletter` | Subscribe `{ email }`; repeated subscriptions are idempotent |
| GET | `/api/products` | Catalogue search, category, price, stock and sorting filters |
| GET | `/api/products?dealsOnly=true` | In-stock active products whose compare-at price exceeds their current price |
| GET | `/api/products/slug/:slug` | Product detail |
| GET | `/api/cart/products` | Guest or signed-in cart with product details |
| POST | `/api/cart/items` | Add `{ productId, quantity }` |
| PATCH | `/api/cart/items` | Set `{ productId, quantity }`; zero removes an item |
| DELETE | `/api/cart` | Empty the cart |
| POST | `/api/cart/merge-guest` | Merge the guest cookie's cart into the signed-in customer's cart |
| GET | `/api/wishlist/products` | Signed-in wishlist product details |
| POST | `/api/wishlist/toggle` | Toggle `{ productId }` for the signed-in customer |
| GET | `/api/shipping/zones` | Available delivery zones |
| POST | `/api/shipping/calculate` | Delivery quote using `{ city, subtotalMinor }` |
| POST | `/api/coupons/apply` | Preview `{ code, subtotalMinor }` |
| POST | `/api/orders/checkout` | Create an order; stock, prices, shipping and coupon are checked on the server |
| GET | `/api/orders/track?reference=...` | Guest lookup by order ID or number; returns name, product subtotal, currency and status |
| GET | `/api/orders/mine` | Only the signed-in customer's orders |
| POST | `/api/payments/initiate` | Start an enabled payment gateway for an order |

Contact subjects are `order`, `product`, `returns`, `wholesale`, or `other`. Contact messages are stored in `contact_messages` (PostgreSQL) or `contactmessages` (MongoDB); newsletter addresses are stored separately. No support email is sent by the contact endpoint.

## Email and password recovery

Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, and optionally `SMTP_USER` / `SMTP_PASS`. Password recovery returns HTTP 503 when delivery is unavailable. Never use test credentials in production.

Codes expire after 30 seconds, cannot be resent within that interval, and stop working after five incorrect attempts. Codes are stored as keyed hashes. Verification consumes the code and creates a reset token valid for ten minutes. Reset tokens are hashed in storage and consumed atomically with the password update. Existing refresh tokens stop working after a password reset; existing access tokens expire within fifteen minutes.

## Database setup

MongoDB creates collections through Mongoose. MongoDB must support transactions (a replica set) for checkout and password reset.

For PostgreSQL, apply the Drizzle schema before starting the API. From the generated backend directory:

```sh
npx drizzle-kit generate --config src/db/postgresql/drizzle.config.ts
npx drizzle-kit migrate --config src/db/postgresql/drizzle.config.ts
```

Existing installations need the new `password_recoveries`, `contact_messages`, and `newsletter_subscribers` tables and the `users.credentials_changed_at` column. The module templates support both database variants.

## Validation

```sh
npm run typecheck
npm test
```

API tests use injected repositories and a local HTTP server; they do not connect to a real database or send email. The theme preview cart and sample checkout remain local demo data. The main storefront uses the backend catalogue, cart and checkout.

## Landing-page content management

Store owners can use **Admin → Landing content** to edit branding, colours, hero images, labels, story sections, product selection, FAQs, and text/video reviews. Lists support adding, removing and reordering items. Prices and stock in live stores remain catalogue data. Selected catalogue products can be edited with the separate **Save product** button, which updates those products immediately; page text still uses draft/preview/publish. Theme demos allow editing sample products in the content editor.

- **Save draft** stores private changes.
- **Preview** opens the saved draft; live-store previews require an authenticated admin.
- **Publish changes** makes the saved content public.
- Concurrent edits use a revision check; stale saves return HTTP 409.

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `/api/storefront/landing/:id` | Public, published content only |
| GET | `/api/storefront/landing/:id/draft` | Admin |
| PATCH | `/api/storefront/landing/:id` | Admin; `{ content, revision }` |
| POST | `/api/storefront/landing/:id/publish` | Admin; `{ revision }` |

Supported IDs are `honey-landing`, `gur-bundle`, `fashion-landing`, `grocery-landing`, `cosmetics-landing`, `medicine-landing`, `organic-landing`, `dry-fruits-landing`, `electronics-landing` and `general-landing`. PostgreSQL needs the new `landing_pages` table through the Drizzle migration workflow above. MongoDB creates the collection automatically. Theme preview editors save to this browser's local storage; the live storefront stores content in the database and server-renders published branding and metadata.

Video reviews accept YouTube links or hosted MP4/WebM/OGV URLs, optional caption files, and transcripts. Video and text review lists scroll horizontally when they exceed the available width, with touch, keyboard and previous/next controls.
