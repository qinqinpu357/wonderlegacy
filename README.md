# WonderLegacy V1.4

Single-file web app: `index.html` (deploy as-is, same as V1.1/V1.2).

## New in V1.4 — simple on the surface, powerful underneath
- Three modes: Simple (default) · Invest · Family. Same data, different amount of UI. Existing V1.2/V1.3 users start in Family mode.
- Alipay-style home: family wealth card (hide/show), app grid, Today card (daily tip, "saved today", today's simulated change), goals, "where my money is", weekly summary
- Plain-language UI; professional terms only as small grey labels on detail pages
- Goals in three questions (how much / in how many years / already saved) → monthly & daily amount, coffee equivalent
- Monthly auto-save, monthly auto-invest (DCA), dividend reinvestment (from real dividend history)
- Family reports: week / month / year ("Our family wealth story"), printable
- Family memories: mission & values, letters to future children, wish list, stories (family / giving / elders' wisdom)
- No leaderboards, no forced check-ins, no trading rewards
- Future-dated entries are "scheduled": they don't change balances until their date; spending can't rely on money that hasn't arrived yet
- Letters stay sealed until Jan 1 of the opening year; opening early needs confirmation and is recorded (a family promise, not encryption)
- Live languages: Chinese and English (complete). Other languages return after full translation and native-speaker review

## V1.3
- Family tree (parents / spouse links, auto generations, connector lines, member wishes)
- Family DNA: allocation shares, balance check, allocate a deposit into mission funds, long-term family rules
- Family mission, values and family stories
- 100-year multi-generation simulation (500 Monte Carlo paths, 5 generations, rules-driven cash flows)
- Family financial stress test (presets, custom scenarios, cash runway, insights)
- Real market quotes + paper trading (US / HK / A-shares / ETFs), via the `wl-quotes` Supabase Edge Function
- "Start with $100" quick start; About & compliance boundaries section

## Quote service
`https://slmmwohdqpgxlrwbxpry.supabase.co/functions/v1/wl-quotes`
- `?symbols=AAPL,0700.HK` → price, currency, 6-month daily closes, dividends
- `?action=search&q=apple` → symbol search
Read-only public market data; receives only ticker symbols, stores no user data. Source in `supabase/functions/wl-quotes/index.ts`.

## Data
Stored only in the browser (localStorage key `wonderlegacy-v2`, schema version 3). V1.1 and V1.2 data upgrade automatically. Export/Import JSON in Settings.


## Membership & sponsors (V1.5 scaffolding)
- Settings live in `MONETIZE` at the top of the script in `index.html`: free until 2027-06-07, then $1.99/month or $19.99/year.
- Simple mode is free forever; Invest and Family modes are the full version after the free period.
- `billingEnabled` is `false`: nothing is locked until real subscriptions exist (needs user accounts, V1.7, plus Stripe).
- Sponsor cards come from `/sponsors.json` (same site, no third-party scripts, no tracking). Allowed categories: education, books, family, travel, community, house. No financial-product ads. Cards are labelled and can be hidden by the user.


## Accounts, cloud backup & subscriptions (V1.6)
- Sign-in: Supabase Auth email magic link (optional; the app works fully without an account).
- Cloud backup is opt-in: `public.wl_family_data` (one row per user, RLS: owner only).
- Subscriptions: `public.wl_subscriptions` (RLS: owner can read; only the webhook writes).
- Edge functions: `wl-billing` (Checkout + Customer Portal, JWT required), `wl-stripe-webhook` (signature-verified).
- Stripe secrets to add in Supabase → Edge Functions → Secrets: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`.
- Stripe webhook endpoint: `https://slmmwohdqpgxlrwbxpry.supabase.co/functions/v1/wl-stripe-webhook` with events `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`.
- Billing turns on by itself once those secrets exist (`wl-billing` reports `configured: true`).
