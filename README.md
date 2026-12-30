# FBI Collections: storefront + API

This repo has two apps, each deployed as its own Vercel project. The layout follows the `client-a` / `seveer` reference projects.

```
fbi-collections/
├── client/   Next.js 15 (App Router) storefront + admin  → Vercel project #1
└── server/   Express 5 API on Vercel functions + Supabase → Vercel project #2
```

## Stack

| Concern | Tool | Where |
|---|---|---|
| Database | Supabase Postgres (service-role key, server only) | `server/src/config/database.ts`, `server/supabase/` |
| Sessions | express-session + connect-pg-simple (stored in Supabase) | `server/src/config/session.ts` |
| Cache | Memcachier (memjs) with namespace versioning | `server/src/lib/cache.ts`, `middlewares/cache.middleware.ts` |
| Images | Cloudinary (product photos cropped to 4:5) | `server/src/services/cloudinary.service.ts` |
| Email | Brevo REST API + retry queue table + cron | `server/src/email/send-email.ts`, `services/email.service.ts`, `jobs/emailCron.ts` |
| Payments | Paystack (card + bank transfer), Inline popup, webhook | `server/src/services/paystack.service.ts`, `client/src/features/orders/paystack.ts` |
| Validation | Zod on both sides | `server/src/lib/schemaValidation.ts`, client form schemas |
| Client data | TanStack Query, axios envelope unwrapping | `client/src/lib/api.ts`, `client/src/features/*` |
| UI | Tailwind v4 tokens from the Figma design system | `client/src/app/globals.css`, `client/src/components/ui/*` |

### Server layout (same shape as `seveer`)
```
server/
├── api/index.ts             Vercel entry → src/index.ts
├── supabase/migrations/     schema, catalog view, stock functions, RLS
├── supabase/seed.sql        categories, 37 delivery zones, 12 products
└── src/
    ├── config/              keys (env check), logger (pino), database (supabase + pg pool), session
    ├── controllers/         auth, product, order, payment (webhook), user, admin, cron
    ├── routes/              one router per area, mounted in src/index.ts
    ├── middlewares/         auth, cache, error, rateLimit, schema (zod), upload (multer)
    ├── models/              Supabase queries + snake_case → camelCase mapping
    ├── services/            paystack, cloudinary, email, google-auth, order (checkout/payment logic)
    ├── jobs/                email retry queue, stale pending-order sweep
    ├── email/               Brevo sender
    └── lib/                 responseHandler, tryCatchWrapper, cache, cronAuth, emailTemplates, utils
```

### Client layout (same shape as `client-a`, adapted to the App Router)
```
client/src/
├── app/
│   ├── (main)/              store: home, shop, search, products/[slug], cart, checkout(+callback),
│   │                        track-order, wishlist, account/{orders,addresses}, help/[topic]
│   │   └── **/_sections/    page sections (like client-a routes/*/sections)
│   ├── (auth)/auth/         login, register, verify-email, forgot-password, reset-password
│   └── admin/               overview, products (+ form, photos), orders (+ fulfilment), reviews
├── features/<area>/         api.ts + use-<area>.ts (+ types.ts), same as client-a
├── components/ui/           button, field, badge, skeleton, sheet, commerce atoms, feedback states, otp
├── components/              header, bottom nav, footer, bag drawer, product card, order parts…
├── lib/                     api (axios), server-api, utils (₦ formatting), constants, image loader
├── hooks/                   use-online-status, use-debounced-value
└── providers/               QueryClient, Google OAuth, cart store, toasts
```

## Changes from the reference projects

1. **The client and API share a domain.** `client/next.config.ts` rewrites `/api/v1/*` to the API project. The session cookie is first-party with `SameSite=Lax`. The reference used cross-site `SameSite=None` cookies, which Safari/iOS block, so users got logged out there.
2. **Memcachier invalidation uses namespace versions.** In the reference, `clearCache` deleted single keys and missed every filter combination. Here, `bumpNamespace('products')` invalidates all of them in one write.
3. **Stock is decremented atomically in Postgres.** `confirm_order_payment()` locks the order and decrements every line or none. Two shoppers can never both buy the last unit. If that race does happen, the late payer is refunded automatically.

## Local setup

```bash
# 1. Supabase: create a project, then SQL Editor → run each file in this order:
#    server/supabase/migrations/0001_init.sql
#    server/supabase/seed.sql
#    server/supabase/migrations/0002_admin_and_women_catalogue.sql
#    server/supabase/seed_0002.sql
#    server/supabase/migrations/0003_admin_views.sql
#    server/supabase/updates/2026-12-03_store_details.sql
#    server/supabase/updates/2026-12-06_company_details.sql   (real FBI details)
#    server/supabase/migrations/0004_delivery_areas.sql
#    server/supabase/migrations/0005_bulk_sale.sql
#    server/supabase/updates/2026-12-09_fbi_delivery_fees.sql  (FBI's area fees, no free delivery)
#    server/supabase/migrations/0006_park_delivery.sql
#    server/supabase/updates/2026-12-09_park_delivery_and_sale_promo.sql  (50% promo, WELCOME10 off, promo box off)
#    server/supabase/migrations/0007_area_aliases.sql
#    server/supabase/updates/2026-12-09_region_rates.sql       (final delivery prices: Lagos areas + ₦4,000, SW ₦4,000, North ₦5,000)
#    server/supabase/migrations/0008_archived_products.sql    (Archived tab for products)
#    server/supabase/migrations/0009_replace_areas_fn.sql     (delivery areas save in one step)
#    server/supabase/migrations/0010_marketing_integrations.sql (ad pixels + Conversions API)
#    server/supabase/migrations/0011_free_size_fit.sql          (free size + "fits UK x–y")
#    server/supabase/migrations/0012_promo_switch.sql            (normal + promo price, one ON/OFF switch)
#    server/supabase/migrations/0013_email_marketing.sql         (Brevo email marketing: switches start OFF)
#    server/supabase/updates/2026-12-09_uk_number_sizes.sql    (optional: letters → UK sizes)
#    Already set up? Only run the files you haven't run yet; updates/ files are safe to re-run.

# 2. API
cd server
cp .env.example .env        # fill in Supabase, Paystack test keys, Cloudinary, Brevo, CRON_SECRET
npm install
npm run dev                 # http://localhost:4000/health

# 3. Storefront
cd ../client
cp .env.example .env.local  # API_URL=http://localhost:4000, NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=pk_test_…
npm install
npm run dev                 # http://localhost:3000

# 4. Make yourself admin: register in the app, then in Supabase SQL:
#    update users set role = 'admin' where email = 'you@example.com';
#    sign out and back in → /admin
```

Paystack webhooks can't reach localhost, but the order still confirms. The callback page polls the order, and each poll re-verifies the payment with Paystack. To test the real webhook path locally, expose port 4000 with a tunnel such as ngrok.

## Deploying to Vercel

1. **API project.** Root directory `server`, framework preset "Other". Add every key from `.env.example` with `NODE_ENV=production`, `CLIENT_URL=https://<your-store-domain>` and `API_URL=https://<api-project>.vercel.app`.
2. **Store project.** Root directory `client`, framework Next.js. Set `API_URL=https://<api-project>.vercel.app` and the `NEXT_PUBLIC_*` keys.
3. **Paystack dashboard.** Go to Settings → API Keys & Webhooks and set the webhook URL to `https://<api-project>.vercel.app/api/v1/payments/paystack/webhook`.
4. **Crons.** `server/vercel.json` runs both jobs once a day, because the Hobby plan only allows daily crons. On Pro, change `cron-email-queue` to `*/15 * * * *` and `cron-expire-pending-orders` to `0 * * * *`. Vercel signs these calls with `CRON_SECRET` automatically.
5. **Brevo.** Verify the sender domain for `EMAIL_OWNER`, or emails will land in spam. Don't send *from* a Gmail address. Set `EMAIL_REPLY_TO` and `ORDER_ALERT_EMAIL` to fbicollectionsltd@gmail.com so replies and new-order alerts reach the store.

## Notes for developers

- **Image ratios:** product 4:5 (≥1200×1500, Cloudinary crops on upload), category 3:4, homepage lookbook 8:9. `lib/image.ts` serves Cloudinary images through Cloudinary's own CDN (`f_auto,q_auto,w_*`), not Vercel's optimiser.
- **Logo:** `client/public/logo.png` is a **placeholder**. Replace it with the real FBI logo file (square PNG, ≥512px; it's shown circle-cropped).
- **Prices:** whole naira integers everywhere. They're converted to kobo only inside the Paystack calls (`toKobo`). Display format is `₦38,500` (`formatNaira`).
- **Animations:** sheets slide in over 240ms, the scrim fades over 200ms, toasts are bottom-centre (success auto-dismisses after 5s, errors persist), and skeletons shimmer on a 1.2s loop. All of it is disabled under `prefers-reduced-motion`.
- **Order states:** `pending → paid → processing → shipped → delivered`. Side paths: `cancelled` (restock + refund), `failed`, `refund_pending → refunded`. Allowed admin moves are listed in `TRANSITIONS` (server) and `NEXT` (admin order page).
- **Bank transfer:** handled by the Paystack checkout's `bank_transfer` channel, which shows a one-time account per payment. To use Paystack *Dedicated Virtual Accounts* instead (the same account number per customer), Paystack must approve the feature first.
- **Not yet built:** courier API tracking (tracking numbers are entered manually by admin), push notifications, and native iOS/Android apps. The web app is mobile-first, but it is not a native store app.
