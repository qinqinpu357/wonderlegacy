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

## V1.7 — real wealth, free trial, accounts (2026-12-07)
- **My real wealth** (home card): the family types in today's real balances by kind (cash, fixed deposits, retirement, stocks & funds, education, home, other, money owed). Shows the total, the change since the last update, and where the money is. Nothing is moved; no account numbers.
- **After saving & investing** (second card): the in-app records, goals and simulated investing, counted separately from real wealth.
- **Free trial**: every new user gets 3 months of everything from first use (or account sign-up, whichever is earlier). After that the app asks once whether to subscribe ($1.99/mo or $19.99/yr); without a subscription it becomes read-only (view and export only).
- **Payments only switch on with live Stripe keys**: `wl-billing` reports `live:false` for test keys, so real users never see a test checkout. Set `MONETIZE.testBilling = true` only for your own testing.
- **Accounts**: email + password sign-up, password reset, opt-in cloud backup, delete account (cancels the subscription and removes cloud data).
- `privacy.html` and `terms.html` (bilingual, includes refund policy), linked in the footer.

## V1.8 — try first, simulate, then plan (2026-12-07)
- Home opens with a concrete question ("Save $50 more a month — how much more in 15 years?"), a live example answer, and the main button **Try the family wealth simulator** (pre-filled example, no real money). "Record my family's real assets" is the second button.
- Second route on the home page: **From your first savings to planning five generations** — set an education goal, or keep family rules and stories (Family mode).
- **Family wealth simulator** (was "Money grows"): starting amount + Plan A vs Plan B monthly saving, side-by-side future amount / today's buying power / what you put in, the difference with an "Estimate" tag, quick chips (+$25/+$50/+$100, 10/15/20/30 years, use my numbers), and a link to set a goal. "Growth speed" renamed "Assumed yearly return". Available in every mode.
- Clear split between real and virtual: "My recorded real assets" vs "Simulation results"; "Try with $100 of virtual money"; "Monthly auto-entry" instead of "auto-save".

## V1.9 视觉美化（随 V1.10 一起上线）
1. 所有卡片标题加粗（800）并用深绿色，层次更清楚。
2. 顶部菜单：文字加粗，当前页按钮加阴影。
3. 主按钮（如「试算家庭财富」）加粗、加大、加阴影；所有按钮文字加粗。
4. 表单标签加粗、颜色加深，更容易看清要填什么。
5. 关键数字（总额、方块里的金额、方案对比、价格）加粗并等宽对齐。
6. 首页问题标题加大；示例里的三个金额用绿色粗体突出。
7. 「我记录的实际资产」标签加粗提亮。
8. 两条长期规划卡片：标题加粗，鼠标移上去有边框提示。
9. 模拟器：方案 A/B 标题加粗，方案 B 用金色；差额数字加大到 26px。
10. 价格字体与全站统一（原来是衬线体）。

## V1.10 — result first, plan → goal, five-generation example, promo link (2026-12-07)
- Simulator shows the difference first ("约多 $13,364"), then "多存 $25 / $50 / $100" and 10/15/20/30-year buttons, then the inputs.
- **Make this plan a goal**: carries Plan B's amount, years, starting amount and assumed return into the goal form; pick Education, Emergency fund, or your own name. The new goal shows on the home page.
- Simulator and goal form use the same math (yearly return ÷ 12, monthly compounding), so the numbers match.
- **Five-generation example** (Lin family, fictional): what each generation left — a rule, an education fund, a letter, a goal, a family tree. Buttons to start your own tree or an education goal.
- **Promo link**: https://wonderlegacy.netlify.app/try (also `?try=25|50|100`) opens the pre-filled $300 vs $350, 15-year example.
- **Anonymous counts** (Supabase table `wl_events`): only how many times a day people open the example, change simulator numbers, and create a goal, split by `src` = link / app. No amounts, balances, family info, user ids or IPs. Privacy policy updated.

## V1.11 — mode themes and layouts (2026-12-08)
- Each mode has its own color theme (Simple green, Invest blue, Family warm brown) and its own home layout and focus.
- Greeting by time of day plus a household note for each month (red envelopes, tax season, back to school, year-end report…).
- Simple: "Small everyday money can grow" — pick a habit (coffee, takeout, packed lunch, subscriptions, grocery list, carpool) and see it in 15 years.
- Invest: holdings overview and "If the market drops 30%" shortcut. Family: members, mission, rules split, letters.
- Softer cards (shadows instead of borders), icons on headings.

## V1.12 — no-return switch and share card (2026-12-08)
- Simulator: one tap between "With 5% return" and "If there's no return" ($9,000 vs about $13,364 in the example), plus a link to Hard times.
- "Share this example": a 1080×1920 image (fits short videos) and link built only from the public example ($300 vs $325/$350/$400, 15 years, 5%) — never the user's balances, goal names or family data. Uses the phone's share sheet when available, otherwise save image / copy link.

## 待部署：V1.13 — 算完以后的下一步（计划 2027-01-06 部署）
- 模拟页主按钮改成「🎓 设为孩子的教育目标」，金额、年数直接带过去；其他用途放在小链接里。
- 建好目标后，马上邀请「给孩子写一封信：家里为什么为这件事攒钱」。信和目标绑在一起，锁到目标达成那年。
- 首页最上面新增「我家正在努力的目标」：进度条、本月是否已存、连续几个月、「这个月存了 ✓」、「📅 加到我的日历」（生成每月提醒的日历文件，不发邮件、不收集数据）、信的状态，以及未登录时「注册账号，换手机也能看到」。
- 匿名每日访问计数（`wl_events` 里 action = `visit`，每台设备每天算一次），隐私政策已更新。

- 渠道标记（随 V1.13 上线）：链接后面加 `?c=渠道名`，例如 `/try?c=wechat`。可用的渠道名：wechat、xhs（小红书）、tiktok、ig、yt、fb、nextdoor、qr（海报二维码）、hub（总站）、book（书里的二维码）、email、other。第一次从某渠道进来，30 天内的访问和建目标都算这个渠道。在 Supabase 的 `wl_channel_summary` 视图里按渠道看访问、打开示例、改数字、建目标的人次。
