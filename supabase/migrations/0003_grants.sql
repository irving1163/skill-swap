-- =====================================================================
-- SkillSwap — explicit API grants
-- Supabase projects created after 30 May 2026 no longer auto-grant tables
-- and functions to the API roles. These grants are the minimum the app
-- needs; Row Level Security and the SECURITY DEFINER functions still
-- decide WHICH rows each member can see or change.
-- =====================================================================
grant usage on schema public to anon, authenticated, service_role;

-- Server-side (Stripe webhook, account deletion) uses the secret key
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Read access (rows still filtered by RLS)
grant select on public.platform_settings, public.reviews, public.categories, public.profiles_public to anon, authenticated;
grant select on public.profiles, public.bookings, public.credit_transactions, public.conversations, public.messages,
  public.circles, public.circle_members, public.circle_resources, public.reports, public.subscriptions,
  public.blocks, public.saved_profiles to authenticated;

-- Writes that members make directly (each guarded by an RLS policy)
grant insert, update, delete on public.blocks to authenticated;
grant insert, delete on public.saved_profiles to authenticated;
grant insert, update, delete on public.circles to authenticated;
grant delete on public.circle_members to authenticated;
grant insert on public.circle_resources to authenticated;
grant insert, update on public.reports to authenticated;
grant insert, update, delete on public.categories to authenticated; -- admins only, via RLS
grant update (name, avatar_url, city, country, bio, teaches, learns, format, availability, languages, privacy, onboarded,
  headline, cover_theme, links) on public.profiles to authenticated;

-- Helper functions used inside policies and the public view
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_blocked_between(uuid, uuid) to anon, authenticated;
grant execute on function public.setting(text) to anon, authenticated;
grant execute on function public.passport_entries(uuid) to anon, authenticated;
grant execute on function public.assert_active() to authenticated;

-- Member actions (every rule is checked inside the function)
grant execute on function public.my_balance() to authenticated;
grant execute on function public.send_message(uuid, text) to authenticated;
grant execute on function public.request_booking(uuid, text, timestamptz, int, text, text, text) to authenticated;
grant execute on function public.respond_booking(uuid, boolean) to authenticated;
grant execute on function public.cancel_booking(uuid, text) to authenticated;
grant execute on function public.confirm_completion(uuid) to authenticated;
grant execute on function public.open_dispute(uuid, text) to authenticated;
grant execute on function public.leave_review(uuid, int, text) to authenticated;
grant execute on function public.join_circle(uuid) to authenticated;
grant execute on function public.admin_set_flags(uuid, boolean, boolean) to authenticated;   -- checks is_admin()
grant execute on function public.admin_resolve_dispute(uuid, text) to authenticated;          -- checks is_admin()
grant execute on function public.admin_stats() to authenticated;                              -- checks is_admin()
