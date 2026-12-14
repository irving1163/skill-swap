import { NextResponse } from "next/server";
import Stripe from "stripe";
import { adminClient } from "@/lib/server/supabase-admin";

/**
 * Stripe webhook: keeps `subscriptions` and `profiles.plan` in sync.
 * Signature is verified with STRIPE_WEBHOOK_SECRET; only this server route
 * (service role) can change a member's plan.
 */
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const admin = adminClient();
  if (!key || !secret || !admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const stripe = new Stripe(key);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }
  if (event.type.startsWith("customer.subscription.")) {
    const sub = event.data.object as Stripe.Subscription;
    const userId = sub.metadata?.user_id;
    if (userId) {
      const active = sub.status === "active" || sub.status === "trialing";
      const periodEnd = (sub as unknown as { current_period_end?: number }).current_period_end;
      await admin.from("subscriptions").upsert({
        user_id: userId, stripe_customer_id: String(sub.customer), stripe_subscription_id: sub.id, status: sub.status,
        current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null, updated_at: new Date().toISOString(),
      });
      await admin.from("profiles").update({ plan: active ? "premium" : "free" }).eq("id", userId);
      if (active) await admin.rpc("grant_premium_bonuses"); // idempotent: at most one bonus per member per month
    }
  }
  return NextResponse.json({ received: true });
}
