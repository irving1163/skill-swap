import { NextResponse } from "next/server";
import Stripe from "stripe";
import { adminClient, userFromRequest } from "@/lib/server/supabase-admin";

/** Opens Stripe's hosted billing portal so members can update cards, see invoices or cancel. */
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  const admin = adminClient();
  if (!key || !admin) return NextResponse.json({ error: "Payments are not enabled yet." }, { status: 503 });
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const { data } = await admin.from("subscriptions").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
  if (!data?.stripe_customer_id) return NextResponse.json({ error: "No subscription found for this account." }, { status: 404 });
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const portal = await new Stripe(key).billingPortal.sessions.create({ customer: data.stripe_customer_id, return_url: `${site}/settings?tab=account` });
  return NextResponse.json({ url: portal.url });
}
