// WonderLegacy Stripe webhook: keeps public.wl_subscriptions in sync.
// Deployed with verify_jwt = false (Stripe calls it). Verifies the Stripe-Signature header.
// Secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET.
// Events to enable in Stripe: checkout.session.completed, customer.subscription.created,
//   customer.subscription.updated, customer.subscription.deleted
import { createClient } from "jsr:@supabase/supabase-js@2";

const enc = new TextEncoder();
async function verify(payload: string, header: string, secret: string) {
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")).map(([k, ...v]) => [k, v.join("=")]));
  const t = Number(parts.t);
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(`${t}.${payload}`)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return sigs.some((s) => s.length === hex.length && [...s].reduce((a, c, i) => a | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0);
}
async function getSub(id: string, key: string) {
  const r = await fetch("https://api.stripe.com/v1/subscriptions/" + id, { headers: { Authorization: "Bearer " + key } });
  if (!r.ok) throw new Error("stripe " + r.status);
  return await r.json();
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET"), key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!secret || !key) return new Response("not configured", { status: 503 });
  const payload = await req.text();
  if (!(await verify(payload, req.headers.get("Stripe-Signature") || "", secret))) return new Response("bad signature", { status: 400 });

  const event = JSON.parse(payload);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const save = async (s: any, userIdHint?: string) => {
    const userId = s.metadata?.user_id || userIdHint;
    let uid = userId;
    if (!uid) {
      const { data } = await admin.from("wl_subscriptions").select("user_id").eq("stripe_customer_id", s.customer).maybeSingle();
      uid = data?.user_id;
    }
    if (!uid) return;
    const interval = s.items?.data?.[0]?.price?.recurring?.interval;
    const end = s.current_period_end ?? s.items?.data?.[0]?.current_period_end;
    await admin.from("wl_subscriptions").upsert({
      user_id: uid,
      status: s.status,
      plan: interval === "year" ? "yearly" : interval === "month" ? "monthly" : null,
      current_period_end: end ? new Date(end * 1000).toISOString() : null,
      // newer Stripe API versions schedule "cancel at period end" with cancel_at instead of cancel_at_period_end
      cancel_at_period_end: !!(s.cancel_at_period_end || (s.cancel_at && s.status !== "canceled")),
      stripe_customer_id: s.customer,
      stripe_subscription_id: s.id,
      updated_at: new Date().toISOString(),
    });
  };
  try {
    const o = event.data?.object;
    if (event.type === "checkout.session.completed" && o?.mode === "subscription" && o.subscription) {
      await save(await getSub(o.subscription, key), o.client_reference_id || o.metadata?.user_id);
    } else if (event.type?.startsWith("customer.subscription.")) {
      // always read the latest state from Stripe, so events arriving out of order can't overwrite newer data
      let fresh = o;
      try { fresh = await getSub(o.id, key); } catch { /* fall back to the event copy */ }
      await save(fresh);
    }
  } catch (e) {
    return new Response("error: " + String((e as Error).message || e), { status: 500 });
  }
  return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
});
