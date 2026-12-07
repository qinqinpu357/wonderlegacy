// WonderLegacy billing: creates Stripe Checkout / Customer Portal sessions for the signed-in user.
// Deployed with verify_jwt = true. Secrets (Supabase → Edge Functions → Secrets):
//   STRIPE_SECRET_KEY, STRIPE_PRICE_MONTHLY, STRIPE_PRICE_YEARLY
// SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = ["https://wonderlegacy.netlify.app"];
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Vary": "Origin",
});
const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

async function stripe(path: string, params: Record<string, string>, key: string) {
  const r = await fetch("https://api.stripe.com/v1/" + path, {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.message || "stripe " + r.status);
  return j;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "POST only" }, 405, origin);

  const key = Deno.env.get("STRIPE_SECRET_KEY");
  const prices: Record<string, string | undefined> = { monthly: Deno.env.get("STRIPE_PRICE_MONTHLY"), yearly: Deno.env.get("STRIPE_PRICE_YEARLY") };
  let body: any = {};
  try { body = await req.json(); } catch { /* empty */ }
  // live = real Stripe keys (sk_live / rk_live). The app only starts asking for payment when live is true.
  if (body.action === "config") return json({ configured: !!(key && prices.monthly && prices.yearly), live: /^(sk|rk)_live_/.test(key || "") }, 200, origin);
  if (!key && body.action !== "delete_account") return json({ error: "billing_not_configured" }, 503, origin);

  const auth = req.headers.get("Authorization") || "";
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "not_signed_in" }, 401, origin);
  if (user.is_anonymous || !user.email) return json({ error: "email_account_required" }, 403, origin);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: sub } = await admin.from("wl_subscriptions").select("*").eq("user_id", user.id).maybeSingle();
  const back = ALLOWED_ORIGINS.includes(origin || "") ? origin! : ALLOWED_ORIGINS[0];

  // Delete account: cancel any Stripe subscription right away, remove our rows, then remove the login.
  if (body.action === "delete_account") {
    try {
      if (key && sub?.stripe_subscription_id && ["active", "trialing", "past_due", "unpaid", "incomplete"].includes(sub.status)) {
        const r = await fetch("https://api.stripe.com/v1/subscriptions/" + sub.stripe_subscription_id, { method: "DELETE", headers: { Authorization: "Bearer " + key } });
        if (!r.ok && r.status !== 404) throw new Error("stripe cancel " + r.status);
      }
      await admin.from("wl_family_data").delete().eq("user_id", user.id);
      await admin.from("wl_subscriptions").delete().eq("user_id", user.id);
      const { error } = await admin.auth.admin.deleteUser(user.id);
      if (error) throw error;
      return json({ deleted: true }, 200, origin);
    } catch (e) { return json({ error: String((e as Error).message || e) }, 502, origin); }
  }

  try {
    let customer = sub?.stripe_customer_id as string | undefined;
    if (!customer) {
      const c = await stripe("customers", { email: user.email, "metadata[user_id]": user.id }, key!);
      customer = c.id;
      await admin.from("wl_subscriptions").upsert({ user_id: user.id, stripe_customer_id: customer, status: sub?.status || "none", updated_at: new Date().toISOString() });
    }
    if (body.action === "portal") {
      const s = await stripe("billing_portal/sessions", { customer: customer!, return_url: back + "/#me" }, key!);
      return json({ url: s.url }, 200, origin);
    }
    if (body.action === "checkout") {
      const plan = body.plan === "yearly" ? "yearly" : "monthly";
      const price = prices[plan];
      if (!price) return json({ error: "billing_not_configured" }, 503, origin);
      if (sub && ["active", "trialing", "past_due"].includes(sub.status)) return json({ error: "already_subscribed" }, 409, origin);
      const s = await stripe("checkout/sessions", {
        mode: "subscription",
        customer: customer!,
        client_reference_id: user.id,
        "line_items[0][price]": price,
        "line_items[0][quantity]": "1",
        "subscription_data[metadata][user_id]": user.id,
        "metadata[user_id]": user.id,
        allow_promotion_codes: "true",
        success_url: back + "/?billing=success#me",
        cancel_url: back + "/?billing=cancel#me",
      }, key!);
      return json({ url: s.url }, 200, origin);
    }
    return json({ error: "unknown_action" }, 400, origin);
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 502, origin);
  }
});
