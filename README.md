# EditProKit

Sell Claude skills, Premiere Pro / After Effects packs and Lightroom LUTs, with an influencer
affiliate system (tracking links, coupons, commissions and manual payouts) and Razorpay checkout.

```
client/   React 19 + Vite + Tailwind v4   (store, admin dashboard, influencer dashboard)
server/   Express 5 + Prisma + SQLite     (API, Razorpay, tracking, commissions)
```

## Run locally

```bash
npm run install:all      # installs root, server and client
npm run setup            # creates the tables + admin + demo data (needs DATABASE_URL / DATABASE_URL_UNPOOLED, see below)
npm run dev              # API on :5000, app on http://localhost:5173
```

Copy `server/.env.example` to `server/.env` and fill in the Neon Postgres URLs (a free Neon branch works well for development). Edit it to change the admin login.

| Login | Email | Password |
|---|---|---|
| Admin → `/admin` | admin@example.com | admin12345 |
| Demo influencer → `/dashboard` | influencer@example.com | influencer123 |

Without Razorpay keys, checkout runs in **test mode**, which simulates the payment so you can test the
whole flow. Try `http://localhost:5173/?ref=DEMO10` (or the coupon `DEMO10`), buy something, then check both dashboards.

## Checkout

**Buy now** opens Razorpay right away. Your site has no form. The buyer types their phone and email into
Razorpay's popup, and after payment the server reads them from Razorpay and saves them on the order.
Buyers can enter a coupon in the optional "Have a coupon code?" box on the product page.

## Download emails

After payment the buyer gets an email with a link to their order page, where the download button is.
The email never contains the raw file URL, and the link stops working if the order is refunded.

- Sent once per order, whether the browser or the Razorpay webhook confirms the payment first.
- Buyers who lose the email can get all their links again at **My downloads** (`/downloads`).
- In **Admin → Orders**, a ✓ mail icon shows the email went out. **Email** resends it, to a corrected address if needed.

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` in `server/.env`. `.env.example` has
the settings for Gmail, Brevo and Resend. Without `SMTP_HOST`, emails are printed in the server console instead.

## Buyers never pay twice

- **Same device:** after a purchase the browser remembers it, so "Buy now" becomes "Open download"
  (works whichever influencer link or coupon they come through).
- **Any device:** checkout asks for the email first. If that email already bought the pack, nothing is
  charged and the download link is emailed to that address (never shown on screen, so typing someone
  else's email reveals nothing). No new order, so no second commission.
- **How-to video:** each product can have a private "How to use" YouTube link. Only buyers see it, on
  their download page and in the receipt email.

## Money records

Nothing about money is ever deleted, so the history between the store, buyers and influencers is always complete.

| Where | What it shows |
|---|---|
| Admin → **Transactions** | Every sale, refund, payout and voided payout. Shows money in, money out, commission, store earnings and net cash flow for any date range. Exports to CSV |
| Admin → Influencer → **History** | That influencer's statement, orders, daily performance and payouts |
| Influencer → **Earnings statement** | Like a bank statement: commission earned, reversals for refunds, payouts, and a running balance |
| Influencer → **Daily performance** | Clicks, unique visitors, sales, conversion and commission, day by day |
| Influencer → **Sales / Payouts** | Each sale (refunds shown with their date), and each payment with its UTR |

- **Refunds** record when and why. The influencer's statement shows a reversal on the refund date. The original commission entry stays.
- **Payouts can't be deleted.** A payout recorded by mistake is **voided** with a reason. It stays visible, crossed out, and the amount is added back to the balance.
- **Influencers with sales or payouts can't be deleted.** Suspend them instead.
- Store earnings = sales − refunds − influencer commission. Razorpay fees and tax aren't included.

## How tracking works

| What | Format | Notes |
|---|---|---|
| Tracking link (whole store) | `/?ref=CODE` | One per influencer |
| Selling link (one product) | `/p/product-slug?ref=CODE` | One per influencer per product |
| Coupon | e.g. `RAHUL` | The same code as the tracking link. With **any** active influencer's coupon the buyer pays the product's **offer price**. Without one they pay the actual price |

**Pricing:** each product has an **actual price** and an optional **offer price with coupon**, both set by the admin.
Each influencer has only a **commission %** and a **coupon code**, and that code is also their link code. Commission is
calculated on what the buyer actually paid, so a coupon sale earns commission on the offer price.

- Each click is recorded with an anonymous visitor ID. Refreshing the page doesn't count it twice.
- **Attribution:** a coupon always wins. Otherwise the sale goes to the last influencer link the buyer
  clicked in the past 30 days (`REFERRAL_WINDOW_DAYS`). The server checks for a real recorded click,
  so nobody can fake a `ref`.
- **Commission** = the influencer's % (or a per-product override) × the amount the buyer actually paid.
  It is saved on each order, so a later rate change never rewrites past earnings.
- **Pending** = commission on paid orders − payouts you recorded. Marking an order refunded reverses its commission.
- Price changes, commission and coupon changes, payouts and refunds all go into the **Activity log**.

## Going live with Razorpay

1. In the Razorpay Dashboard, open **API Keys** and generate keys (use Test mode first).
2. Put them in `server/.env` as `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
3. Go to **Webhooks**, then add `https://YOUR-DOMAIN/api/webhooks/razorpay` with the events
   `payment.captured` and `payment.failed`, and set a secret. Copy that secret into `RAZORPAY_WEBHOOK_SECRET`.
   The webhook marks orders paid even if a buyer closes the tab right after paying.
4. Test with Razorpay test cards or UPI, then switch to live keys.

## Deploying to Vercel

The website and the API deploy as one Vercel project with two services (`vercel.json`): `client` (the Vite site, public at `/`)
and `server` (the Express API in `server/src/app.js`, public at `/api/*`). They share one domain, so no extra URLs are needed.
Data lives in **Neon Postgres** and uploaded preview videos in **Vercel Blob**, because Vercel has no permanent disk.

1. **Database (Neon, free):** create a project at neon.tech (or Vercel → Storage → Neon). Copy the
   *pooled* connection string into `DATABASE_URL` and the *direct* one into `DATABASE_URL_UNPOOLED` in `server/.env`.
2. **Create the tables and the admin** (from your computer, once):
   `npm run db:setup:live --prefix server`. This creates only the admin (no demo products).
   Use `npm run setup` instead if you want the demo data.
3. **Import the project in Vercel:** Add New → Project → pick the GitHub repo. Keep the root folder;
   `vercel.json` sets up both services and their build settings.
4. **Environment variables** (Project → Settings → Environment Variables):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | the two Neon connection strings |
   | `JWT_SECRET` | a long random string (not `change-me…`) |
   | `CLIENT_URL` | your site address, e.g. `https://www.editprokit.com` |
   | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | live keys |
   | `SMTP_*`, `MAIL_FROM`, `STORE_NAME`, `SUPPORT_EMAIL` | as in `server/.env` |
   | `ALLOW_TEST_PAYMENTS=true` | *only* for a trial without Razorpay keys; remove before going live |

5. **Uploads (Cloudflare R2, recommended):** no charge when buyers watch the videos.
   - Cloudflare → R2 → Create bucket (e.g. `editprokit-media`).
   - Bucket → Settings → Public access: connect a custom domain (e.g. `media.editprokit.com`)
     or enable the `r2.dev` address. This is `R2_PUBLIC_URL`.
   - Bucket → Settings → CORS policy, so the admin's browser can upload:
     `[{"AllowedOrigins":["https://www.editprokit.com"],"AllowedMethods":["PUT","GET"],"AllowedHeaders":["*"],"MaxAgeSeconds":3600}]`
   - R2 → Manage API tokens → Create token with *Object Read & Write* on that bucket.
   - In Vercel add `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL`.
   The Upload button then sends files straight to R2 (up to 200 MB; keep previews small, 2–5 MB).
   *Alternative:* Vercel Blob (Project → Storage → Blob adds `BLOB_READ_WRITE_TOKEN`); R2 wins when both are set.
6. Redeploy. Check `https://your-site/api/health`: it should say `"uploads":"r2"` (or `"blob"`).
7. Razorpay webhook URL: `https://your-site/api/webhooks/razorpay`.

**Other hosts (VPS, Render):** `npm run build`, then `npm start`. The Express server serves `client/dist`
itself, so it runs as a single Node app; uploads go to `server/uploads` there.

## Project map

```
client/src
  App.jsx                 routes only
  pages/store             Home, ProductPage, OrderSuccess
  pages/auth              Login (influencer accounts are created by the admin only)
  pages/admin             Overview, Products, Influencers, InfluencerDetail, Tracking, Orders, Payouts, Activity
  pages/influencer        Overview, Links, Sales, Payouts, Profile
  components/ui           Button, Field, Modal, Table, Card, Badge, CopyField, DateRange, Toast
  components/layout       StoreLayout, AdminLayout, InfluencerLayout, DashboardShell, ProtectedRoute
  components/store        ProductCard, VideoPreview
  hooks/useBuyNow.js      Buy now → straight to Razorpay (no form)
  components/admin        ProductFormModal, InfluencerFormModal, PayoutFormModal, SalesChart
server/src
  routes/                 auth, store (products/click/coupon), checkout (Razorpay), influencer, admin/*
  services/               pricing (price + attribution), stats (tracking report), order, activity
```
