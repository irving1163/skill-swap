import { NextResponse } from "next/server";
import Stripe from "stripe";
import { adminClient, userFromRequest } from "@/lib/server/supabase-admin";

/**
 * Creates a Stripe Checkout session for Premium (£5.99/month).
 * Returns 503 until STRIPE_SECRET_KEY and STRIPE_PREMIUM_PRICE_ID are set.
 * Test it with Stripe test mode before going live.
 */
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  const price = process.env.STRIPE_PREMIUM_PRICE_ID;
  if (!key || !price) return NextResponse.json({ error: "Payments are not enabled yet." }, { status: 503 });
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const stripe = new Stripe(key);
  // Reuse the member's Stripe customer if they've subscribed before (avoids duplicate customers).
  const existing = await adminClient()?.from("subscriptions").select("stripe_customer_id, status").eq("user_id", user.id).maybeSingle();
  if (existing?.data && ["active", "trialing"].includes(existing.data.status)) return NextResponse.json({ error: "You already have Premium." }, { status: 409 });
  const customer = existing?.data?.stripe_customer_id ?? undefined;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    ...(customer ? { customer } : { customer_email: user.email }),
    client_reference_id: user.id,
    metadata: { user_id: user.id },
    subscription_data: { metadata: { user_id: user.id } },
    success_url: `${site}/dashboard?upgraded=1`,
    cancel_url: `${site}/pricing`,
  });
  return NextResponse.json({ url: session.url });
}
