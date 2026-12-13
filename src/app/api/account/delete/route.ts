import { NextResponse } from "next/server";
import { adminClient, userFromRequest } from "@/lib/server/supabase-admin";

export async function POST(req: Request) {
  const admin = adminClient();
  if (!admin) return NextResponse.json({ error: "Account deletion requires the server to be configured with SUPABASE_SERVICE_ROLE_KEY." }, { status: 503 });
  const user = await userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { error } = await admin.auth.admin.deleteUser(user.id); // cascades to profile and related rows
  if (error) return NextResponse.json({ error: "Could not delete account." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
