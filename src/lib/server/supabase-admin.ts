import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Service-role client — server only. Never import this from a client component. */
export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

/** Resolve the calling user from a Bearer access token. */
export async function userFromRequest(req: Request) {
  const admin = adminClient();
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!admin || !token) return null;
  const { data } = await admin.auth.getUser(token);
  return data.user ?? null;
}
