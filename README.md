# Asset Store

Sell Claude skills, Premiere Pro / After Effects packs and Lightroom LUTs, with an influencer
affiliate system (tracking links, coupons, commissions and manual payouts) and Razorpay checkout.

```
client/   React 19 + Vite + Tailwind v4   (store, admin dashboard, influencer dashboard)
server/   Express 5 + Prisma + SQLite     (API, Razorpay, tracking, commissions)
```

## Run locally

```bash
npm run install:all      # installs root, server and client
npm run setup            # creates the database + admin + demo data
npm run dev              # API on :5000, app on http://localhost:5173
```

`server/.env` is created from `server/.env.example`. Edit it to change the admin login.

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

## Deploying

1. `npm run build`. The Express server then serves `client/dist` itself, so you deploy a single Node app.
2. Set `NODE_ENV=production`, a long random `JWT_SECRET`, `CLIENT_URL=https://your-domain` and the Razorpay keys.
3. For production data, use Postgres: in `server/prisma/schema.prisma` set `provider = "postgresql"`,
   point `DATABASE_URL` at it, then run `npm run db:setup --prefix server`.
4. Uploaded videos are saved in `server/uploads`. If your host's disk isn't persistent (Render, Railway),
   paste YouTube/Vimeo/Drive links instead, or move uploads to S3 or Cloudinary (`server/src/routes/admin/upload.routes.js`).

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
