# SkillSwap

**Share What You Know. Learn What You Don’t.**

SkillSwap is a skill-exchange marketplace. Members list what they can teach and what they want to learn, get matched with compatible people, book sessions, and pay with time-based credits instead of money.

Built with **Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS · Supabase (Auth + Postgres + RLS + Realtime + Storage) · Stripe (prepared)**.

---

## What’s working (honest status)

| Area | Demo mode (no keys) | Supabase mode |
|---|---|---|
| Homepage, pricing, safety, SEO | ✅ | ✅ |
| Register / sign in / reset password | ✅ stored in browser only | ✅ real Supabase Auth with email confirmation and reset links |
| Onboarding (6 questions, multi-select, editable later) | ✅ | ✅ |
| Profiles, photo upload, privacy controls | ✅ | ✅ (needs `avatars` bucket, see below) |
| Discovery, search and filters | ✅ | ✅ |
| Smart matching with scores and explanations | ✅ | ✅ (rule-based, **not AI**) |
| Bookings: request, accept, decline, cancel, confirm, dispute | ✅ with demo controls to act as the other member | ✅ enforced by SQL functions |
| Credits: balance, history, holds, late fees | ✅ (stored in the browser, so **not secure**) | ✅ **server-side only**, append-only ledger |
| Messaging | ✅ saved locally and **not delivered** (labelled in the UI) | ✅ real-time via Supabase Realtime |
| Circles (3–6 people), group sessions, resources | ✅ | ✅ |
| Skills Passport and badges | ✅ | ✅ |
| Report, block, reviews, verification badge | ✅ | ✅ |
| Admin: users, reports, disputes, credits, categories, stats | ✅ (`admin@demo.skillswap`) | ✅ role checked in the database |
| Premium payments (Stripe Checkout, webhook, billing portal) | ❌ disabled; use the **“Try Premium (demo)”** switch instead | ⚙️ Built; needs Stripe keys. Test in Stripe test mode first. |
| Premium: full match explanations, advanced filters, analytics, profile customisation, learning recommendations, priority visibility | ✅ | ✅ customisation is enforced by a database trigger |
| Premium monthly bonus credits (+20) | ❌ | ✅ via `grant_premium_bonuses()` + pg_cron (at most one per month) |
| Learning recommendations | ✅ **rule-based, not AI** | ✅ |
| Same-gender interaction (profiles, search, matches, messages, bookings, circles) | ✅ default: same gender only | ✅ enforced by `can_interact()` in the database; admins switch mode in Admin → Platform rules |

The live Supabase backend has not been run against a hosted project yet. The SQL migration *has* been executed and security-tested in an embedded Postgres (`npm run test:db`, 20 checks). The TypeScript Supabase client code compiles, but it has not been exercised end to end against a real project. Expect a short round of fixes when you first connect it.

---

## Quick start (demo mode, 2 minutes)

```bash
npm install
npm run dev          # http://localhost:3000
```

With no Supabase keys, the app runs in **demo mode**. A banner says so, all data lives in your browser, and demo profiles are labelled. On the sign-in page, use **Continue as Amira / Leo / Morgan (admin)** (password `demo1234`), or register a new account.

To try the full exchange flow: register, then onboard teaching *Arabic* and learning *Graphic Design*. Request a session from Leo (your top match), then use the yellow **demo control** to accept as Leo. Fast-forward the session, confirm it on both sides, leave a review, and check **Credits**.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build && npm start` | Production build and server |
| `npm run build:demo` | Fully static, browser-only demo in `./out` (host it on any static host) |
| `npm test` | Unit tests for matching, credits, recommendations and analytics (32 tests) |
| `npm run test:db` | Runs the SQL migration in embedded Postgres and attacks it: forged credits, role escalation, booking abuse, RLS leaks (40 checks) |
| `npm run typecheck` | TypeScript |

---

## Connecting Supabase (real accounts and database)

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor →** paste and run `supabase/migrations/0001_init.sql`, then `0002_premium.sql`, then `0003_grants.sql` (required on projects created after 30 May 2026), then `0004_gender.sql`. You can also use the CLI: `supabase db push`.
3. **Storage →** create a public bucket called `avatars`, then run the two storage policies at the bottom of the migration file (they’re commented there).
4. **Database → Extensions →** enable `pg_cron`, then run:
   ```sql
   select cron.schedule('auto-complete', '0 * * * *', 'select public.auto_complete_bookings()');
   select cron.schedule('premium-bonus', '0 6 1 * *', 'select public.grant_premium_bonuses()');
   ```
5. **Authentication → URL configuration:** set the Site URL to your domain. Add `https://YOUR_DOMAIN/update-password` and `/onboarding` to the redirect URLs.
6. Copy `.env.example` to `.env.local` and fill in:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   NEXT_PUBLIC_SITE_URL=https://your-domain
   SUPABASE_SERVICE_ROLE_KEY=...   # server only (account deletion, Stripe webhook)
   ```
7. Make yourself an admin (SQL editor): `update profiles set role='admin' where id = '<your user id>';`

The demo profiles are **not** inserted into Supabase. Real members start from an empty community.

## Security model

- **Credits can’t be forged from the browser.** Clients have no INSERT/UPDATE rights on `bookings`, `credit_transactions`, `reviews` or `messages`. Every change goes through `SECURITY DEFINER` functions (`request_booking`, `respond_booking`, `cancel_booking`, `confirm_completion`, `open_dispute`, `leave_review`, `send_message`). These functions validate the caller, re-compute amounts from `platform_settings`, lock rows and write to an append-only ledger.
- **Protected profile columns.** Members can only update safe columns (column-level grants), so `role`, `plan`, `verified` and `suspended` can’t be self-assigned.
- **Privacy.** Other members read profiles through the `profiles_public` view. That view masks location per the member’s settings, hides suspended accounts and hides you from people you’ve blocked. Email is never exposed.
- **Admin.** Every admin action is re-checked in SQL with `is_admin()`. The `/admin` page guard is UX only.
- **Secrets.** Only the anon key is public. Service-role and Stripe keys are read only in `src/app/api/*` and `src/lib/server/*` (marked `server-only`).

## Same-gender interaction

Set for religious reasons. Admins choose one of three platform modes in **Admin → Platform rules**:

- **Same gender only (default):** members only see, match, message, book and join circles with members of their own gender.
- **Each member chooses:** members can switch on "only connect me with members of my gender" in Settings → Privacy.
- **Off.**

Members choose Male or Female at onboarding. Gender is never shown to other members (the `profiles_public` view masks it), and members can't change it once set. Admins can correct it. Legal note: UK equality law generally restricts treating people differently because of their sex. Exceptions exist (e.g. for religion-based or single-sex services), so get legal advice before launching with the mandatory mode.

## Credit rules (`src/lib/credits.ts`, mirrored in SQL)

- 1 hour = **20 credits** (configurable in `platform_settings.rate_per_hour`). 30, 60, 90 and 120-minute sessions are pro-rated.
- New members get **40 welcome credits**.
- Credits are **held** when the teacher accepts. They are **transferred** only after both members confirm. If one confirms and nobody disputes within 72h, the session auto-completes. If neither confirms, the hold is returned.
- Cancelling **24h+ ahead** is free. A **learner** cancelling later forfeits 25% to the teacher. A **teacher** cancelling always triggers a full refund.
- A **dispute** freezes the credits until a moderator pays the teacher or refunds the learner.
- Credits have **no cash value** and can’t be withdrawn.

## Matching (`src/lib/matching.ts`)

The matcher is a transparent, deterministic scorer (0–100). It weighs skills exchanged each way (50, with partial credit for related skills in the same category), the teacher’s level versus the learner’s (10), format (10), location (10), overlapping availability (10) and a shared language (10). Without a shared language, scores are capped at 40%. Every match comes with human-readable reasons and cautions. To add AI later, implement the `MatchScorer` interface (for example, embedding similarity for “Figma ≈ UI Design”) and blend it with `ruleBasedScorer`. At scale, move scoring into an Edge Function or SQL so the client doesn’t download every profile.

## Enabling Stripe (Premium £5.99/month)

1. In Stripe, create a product with a £5.99 monthly recurring price.
2. Set `STRIPE_SECRET_KEY` and `STRIPE_PREMIUM_PRICE_ID`.
3. Add a webhook endpoint `https://YOUR_DOMAIN/api/stripe/webhook` for `customer.subscription.created`, `.updated` and `.deleted`, and set `STRIPE_WEBHOOK_SECRET`.
4. In Stripe, turn on the **Customer portal** (Settings → Billing → Customer portal) so members can cancel and update cards.
5. Test with Stripe test mode (card `4242 4242 4242 4242`).

The webhook updates `subscriptions` and `profiles.plan` and grants the first bonus. Members manage billing from Settings → Account.

## Deploying

**Vercel (recommended):** push to GitHub, then import at vercel.com/new and add the env vars above. Every push deploys. For a no-backend preview, deploy without env vars and it runs in demo mode.

**Static demo only:** run `npm run build:demo`, then upload `./out` to Netlify, Cloudflare Pages or GitHub Pages (demo mode only, no API routes).

## Project structure

```
src/app/            pages (home, auth, onboarding, dashboard, discover, matches, profile,
                    bookings, credits, messages, circles, passport, pricing, safety,
                    settings, admin) and api/ routes
src/components/     UI kit, navbar, cards, booking modal, illustrated avatars, logo
src/lib/            types, skills catalogue, matching, credits, badges, validation, store
src/lib/backend/    Backend interface + DemoBackend + SupabaseBackend + demo data
supabase/           migration (schema, RLS, functions) and security test
tests/              unit tests
```

## Suggested next steps toward a real business

1. Connect Supabase and Stripe test mode, and run through every flow with two real accounts.
2. Add identity verification (e.g. Stripe Identity or Onfido) and wire it to `admin_set_flags`.
3. Add email notifications for requests, acceptances and reminders (Supabase Edge Function + Resend).
4. Get a legal review: terms, privacy policy (UK GDPR), safeguarding policy, and age limits (18+ recommended).
5. Launch in one city with 2–3 skill niches (e.g. languages + design in London) to get match density before going global.
