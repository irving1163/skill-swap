// Runs the migration in an embedded Postgres (PGlite) and checks the security rules.
// Usage: npm run test:db
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
process.on("unhandledRejection", (e) => { console.log("UNHANDLED:", e.message); process.exit(1); });
const db = new PGlite();
const q = (s, p) => db.query(s, p);
await db.exec(`
create role anon; create role authenticated;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;
create role service_role;
-- New Supabase projects (since 30 May 2026) grant nothing automatically:
alter default privileges in schema public revoke execute on functions from public;
`);
try { for (const f of process.argv.slice(2)) await db.exec(fs.readFileSync(f, "utf8")); } catch (e) { console.log("SQL ERROR:", e.message, e.position); process.exit(1); }
console.log("migration OK");
const A = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222", ADM = "33333333-3333-3333-3333-333333333333";
for (const [id, n] of [[A, "Amira"], [B, "Leo"], [ADM, "Mod"]]) await q(`insert into auth.users values ($1, $2, jsonb_build_object('name',$3::text))`, [id, n + "@x", n]);
await q(`update profiles set teaches='[{"skill":"Arabic","level":"expert"}]', onboarded=true where id=$1`, [A]);
await q(`update profiles set teaches='[{"skill":"Graphic Design","level":"expert"}]', onboarded=true where id=$1`, [B]);
await q(`update profiles set role='admin' where id=$1`, [ADM]);
if (process.argv.some((f) => f.includes("0004"))) await q(`update profiles set gender='male' where id in ($1,$2,$3)`, [A, B, ADM]);
const as = async (uid) => { await db.exec(`reset role; set role authenticated;`); await q(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]); };
const expectFail = async (label, fn) => { try { await fn(); console.log("❌ SHOULD HAVE FAILED:", label); } catch (e) { console.log("✅ blocked:", label, "→", e.message.slice(0, 70)); } };
const bal = async (u) => (await (async () => { await db.exec("reset role"); return q(`select balance_of($1) b`, [u]); })()).rows[0].b;

console.log("welcome balances", await bal(A), await bal(B));
await as(B);
await expectFail("client inserts credits", () => q(`insert into credit_transactions (user_id,type,amount) values ($1,'earn',9999)`, [B]));
await expectFail("client updates own role", () => q(`update profiles set role='admin' where id=$1`, [B]));
await expectFail("client updates plan", () => q(`update profiles set plan='premium' where id=$1`, [B]));
await expectFail("client calls ledger()", () => q(`select ledger($1, null, 'earn', 500, 'x')`, [B]));
await expectFail("client reads other balance", () => q(`select balance_of($1)`, [A]));
await q(`update profiles set bio='hello' where id=$1`, [B]); console.log("✅ client can update own bio");
const r = await q(`update profiles set bio='hacked' where id=$1`, [A]); console.log(r.affectedRows === 0 ? "✅ cannot update others' profile" : "❌ updated other profile");
await expectFail("book skill not taught", () => q(`select request_booking($1,'Python', now()+interval '3 days', 60, 'online')`, [A]));
await expectFail("book with no notice", () => q(`select request_booking($1,'Arabic', now()+interval '1 hour', 60, 'online')`, [A]));
await expectFail("invalid duration", () => q(`select request_booking($1,'Arabic', now()+interval '3 days', 45, 'online')`, [A]));
const bk = (await q(`select (request_booking($1,'Arabic', now()+interval '3 days', 60, 'online')).id`, [A])).rows[0].id;
console.log("booking created", bk.slice(0, 8));
await expectFail("over-budget second request (40 credits, 20 pending, ask 40)", () => q(`select request_booking($1,'Arabic', now()+interval '4 days', 120, 'online')`, [A]));
await expectFail("learner accepts own request", () => q(`select respond_booking($1, true)`, [bk]));
await as(A); await q(`select respond_booking($1, true)`, [bk]);
console.log("after accept: B", await bal(B), "(expect 20), A", await bal(A), "(expect 40)");
await as(A); await expectFail("confirm before session starts", () => q(`select confirm_completion($1)`, [bk]));
// move session to the past (as superuser) to simulate time passing
await db.exec("reset role"); await q(`update bookings set starts_at = now() - interval '2 hours' where id=$1`, [bk]);
await as(A); await q(`select confirm_completion($1)`, [bk]);
console.log("one side confirmed: A", await bal(A), "(expect 40)");
await as(B); await q(`select confirm_completion($1)`, [bk]);
console.log("both confirmed: A", await bal(A), "(expect 60), B", await bal(B), "(expect 20)");
await db.exec("reset role"); console.log("stats A", (await q(`select exchanges_completed, hours_taught from profiles where id=$1`, [A])).rows[0]);
await as(B); await q(`select leave_review($1, 5, 'great')`, [bk]);
await expectFail("double review", () => q(`select leave_review($1, 5, 'again')`, [bk]));
await db.exec("reset role"); console.log("rating A", (await q(`select rating_avg, rating_count from profiles where id=$1`, [A])).rows[0]);

// late cancellation by learner
await as(B);
const bk2 = (await q(`select (request_booking($1,'Arabic', now()+interval '3 days', 60, 'online')).id`, [A])).rows[0].id;
await as(A); await q(`select respond_booking($1, true)`, [bk2]);
await db.exec("reset role"); await q(`update bookings set starts_at = now() + interval '5 hours' where id=$1`, [bk2]);
await as(B); await q(`select cancel_booking($1, 'sick')`, [bk2]);
console.log("late cancel: B", await bal(B), "(expect 15), A", await bal(A), "(expect 65)");

// messaging + RLS on reading
await as(B); await q(`select send_message($1, 'hi')`, [A]);
await as(ADM); const seen = await q(`select count(*)::int n from messages`); console.log(seen.rows[0].n === 0 ? "✅ non-member can't read messages" : "❌ admin/outsider sees messages");
await as(A); console.log("A sees msgs:", (await q(`select count(*)::int n from messages`)).rows[0].n);
// blocks
await as(A); await q(`insert into blocks values ($1,$2)`, [A, B]);
await as(B); await expectFail("message after block", () => q(`select send_message($1, 'hi')`, [A]));
const vis = await q(`select count(*)::int n from profiles_public where id=$1`, [A]); console.log(vis.rows[0].n === 0 ? "✅ blocker hidden from blocked user" : "❌ visible");
// admin
await as(B); await expectFail("non-admin stats", () => q(`select admin_stats()`));
await as(ADM); console.log("admin stats", (await q(`select admin_stats() s`)).rows[0].s);
await q(`select admin_set_flags($1, true, null)`, [B]);
await as(B); await expectFail("suspended user books", () => q(`select request_booking($1,'Arabic', now()+interval '3 days', 30, 'online')`, [A]));
// circles
await as(A); const c = (await q(`insert into circles (name, category, skill, format, max_members, owner_id) values ('Arabic club','languages','Arabic','online',3,$1) returning id`, [A])).rows[0].id;
await as(ADM); await q(`select join_circle($1)`, [c]);
console.log("circle members", (await q(`select count(*)::int n from circle_members where circle_id=$1`, [c])).rows[0].n, "(expect 2)");
await expectFail("insert circle member directly", () => q(`insert into circle_members values ($1,$2)`, [c, B]));
// auto complete
await db.exec("reset role"); console.log("auto-complete ran:", (await q(`select auto_complete_bookings() n`)).rows[0].n);
await as(ADM); console.log("passport entries for A:", (await q(`select count(*)::int n from passport_entries($1)`, [A])).rows[0].n);
await as(ADM); console.log("admin sees bookings:", (await q(`select count(*)::int n from bookings`)).rows[0].n);
await db.exec("reset role; set role anon"); await q(`select set_config('request.jwt.claim.sub', '', false)`);
try { const n = (await q(`select count(*)::int n from bookings`)).rows[0].n; console.log(n === 0 ? "✅ anon sees no bookings" : "❌ anon sees bookings"); } catch { console.log("✅ anon has no access to bookings"); }
console.log("anon sees profiles_public:", (await q(`select count(*)::int n from profiles_public`)).rows[0].n);

// ---------- Premium (0002) ----------
if (process.argv.length > 3) {
  await db.exec("reset role");
  await q(`update profiles set suspended=false where id=$1`, [B]);
  await as(A); await q(`update profiles set headline='Hacker', cover_theme='sunset' where id=$1`, [A]);
  await db.exec("reset role");
  let r = (await q(`select headline, cover_theme from profiles where id=$1`, [A])).rows[0];
  console.log(r.headline === "" && r.cover_theme === "navy" ? "✅ free member can't set premium customisation" : "❌ free customisation saved");
  await q(`update profiles set plan='premium' where id=$1`, [A]);
  await q(`insert into subscriptions (user_id, status) values ($1, 'active')`, [A]);
  await as(A); await q(`update profiles set headline='Arabic tutor', cover_theme='sunset' where id=$1`, [A]);
  await db.exec("reset role");
  r = (await q(`select headline, cover_theme from profiles where id=$1`, [A])).rows[0];
  console.log(r.headline === "Arabic tutor" ? "✅ premium member can customise" : "❌ premium customisation blocked");
  await as(A); await expectFail("non-http link", () => q(`update profiles set links='[{"label":"x","url":"javascript:alert(1)"}]' where id=$1`, [A]));
  await expectFail("client grants own bonus", () => q(`select grant_premium_bonuses()`));
  await expectFail("client sets own plan", () => q(`update profiles set plan='premium' where id=$1`, [B]));
  await db.exec("reset role");
  const before = await bal(A);
  const g1 = (await q(`select grant_premium_bonuses() n`)).rows[0].n, g2 = (await q(`select grant_premium_bonuses() n`)).rows[0].n;
  console.log(g1 === 1 && g2 === 0 && (await bal(A)) === before + 20 ? "✅ premium bonus granted once per month" : `❌ bonus ${g1}/${g2}`);
  await as(A); console.log((await q(`select headline from profiles_public where id=$1`, [A])).rows[0]?.headline === "Arabic tutor" ? "✅ view exposes headline" : "❌ view");
}

// ---------- Same-gender rules (0004) ----------
if (process.argv.some((f) => f.includes("0004"))) {
  const F = "44444444-4444-4444-4444-444444444444";
  await db.exec("reset role");
  await q(`insert into auth.users values ($1, 'f@x', '{"name":"Fatima"}')`, [F]);
  await q(`update profiles set teaches='[{"skill":"Arabic","level":"expert"}]', onboarded=true, gender='female' where id=$1`, [F]);
  await q(`update profiles set suspended=false where id in ($1,$2)`, [A, B]);
  await as(B);
  let n = (await q(`select count(*)::int n from profiles_public where id=$1`, [F])).rows[0].n;
  console.log(n === 0 ? "✅ male can't see female profile (mandatory mode)" : "❌ cross-gender profile visible");
  n = (await q(`select count(*)::int n from profiles_public where id=$1`, [ADM])).rows[0].n; // (A blocked B earlier)
  console.log(n === 1 ? "✅ male can see male profile" : "❌ same-gender profile hidden");
  const g = (await q(`select gender from profiles_public where id=$1`, [ADM])).rows[0].gender;
  console.log(g === null ? "✅ other members' gender is not exposed" : "❌ gender exposed");
  await expectFail("male messages female", () => q(`select send_message($1, 'hi')`, [F]));
  await expectFail("male books female", () => q(`select request_booking($1,'Arabic', now()+interval '3 days', 30, 'online')`, [F]));
  await as(F); const fc = (await q(`insert into circles (name, category, skill, format, max_members, owner_id) values ('Sisters Arabic','languages','Arabic','online',4,$1) returning id`, [F])).rows[0].id;
  await as(B); n = (await q(`select count(*)::int n from circles where id=$1`, [fc])).rows[0].n;
  console.log(n === 0 ? "✅ male can't see female-led circle" : "❌ circle visible");
  await expectFail("male joins female circle", () => q(`select join_circle($1)`, [fc]));
  await as(F); await q(`update profiles set gender='male' where id=$1`, [F]);
  await db.exec("reset role"); console.log((await q(`select gender from profiles where id=$1`, [F])).rows[0].gender === "female" ? "✅ member can't change own gender" : "❌ gender changed");
  await as(B); await expectFail("member changes setting", () => q(`select admin_set_gender_mode(0)`));
  // optional mode
  await as(ADM); await q(`select admin_set_gender_mode(1)`);
  await as(B); n = (await q(`select count(*)::int n from profiles_public where id=$1`, [F])).rows[0].n;
  console.log(n === 1 ? "✅ optional mode: visible when neither restricts" : "❌ optional mode hidden");
  await as(F); await q(`update profiles set same_gender_only=true where id=$1`, [F]);
  await as(B); n = (await q(`select count(*)::int n from profiles_public where id=$1`, [F])).rows[0].n;
  console.log(n === 0 ? "✅ optional mode: member's own restriction respected" : "❌ restriction ignored");
  await as(ADM); await q(`select admin_set_gender(${"$"}1, 'male')`, [F]); await db.exec("reset role");
  console.log((await q(`select gender from profiles where id=$1`, [F])).rows[0].gender === "male" ? "✅ admin can correct gender" : "❌ admin correction failed");
  await as(ADM); await q(`select admin_set_gender_mode(2)`);
}
