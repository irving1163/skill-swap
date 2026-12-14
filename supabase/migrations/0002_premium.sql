-- =====================================================================
-- SkillSwap — Premium features
--  * Profile customisation columns (Premium only, enforced by trigger)
--  * Monthly Premium bonus credits (idempotent, run by pg_cron)
--  * View updated to expose the new columns
-- =====================================================================

alter table public.profiles
  add column if not exists headline text not null default '' check (char_length(headline) <= 90),
  add column if not exists cover_theme text not null default 'navy'
    check (cover_theme in ('navy','mint','sunset','ocean','violet','forest')),
  add column if not exists links jsonb not null default '[]'::jsonb
    check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 3);

grant update (headline, cover_theme, links) on public.profiles to authenticated;

-- Free members can't set Premium customisation: changes are silently reverted.
create or replace function public.guard_premium_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.plan <> 'premium' then
    new.headline := old.headline;
    new.cover_theme := old.cover_theme;
    new.links := old.links;
  end if;
  -- links must be http(s)
  if exists (select 1 from jsonb_array_elements(new.links) l where not ((l->>'url') ~* '^https?://')) then
    raise exception 'Links must start with http:// or https://';
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard_premium on public.profiles;
create trigger profiles_guard_premium before update on public.profiles
  for each row execute function public.guard_premium_profile();

-- When a subscription lapses, keep the data but stop showing it (the app hides it for free members).

-- Recreate the public view with the new columns appended (Postgres allows adding columns at the end).
create or replace view public.profiles_public as
select
  p.id, p.name, p.avatar_url,
  case when p.id = auth.uid() or (p.privacy->>'showLocation') = 'city' then p.city else '' end as city,
  case when p.id = auth.uid() or (p.privacy->>'showLocation') in ('city','country') then p.country else '' end as country,
  p.bio, p.teaches, p.learns, p.format, p.availability, p.languages, p.privacy, p.onboarded,
  p.verified, p.role, p.plan, p.suspended, p.is_demo, p.rating_avg, p.rating_count,
  p.exchanges_completed, p.hours_taught, p.hours_learned, p.created_at,
  p.headline, p.cover_theme, p.links
from public.profiles p
where (not p.suspended or public.is_admin() or p.id = auth.uid())
  and (auth.uid() is not null or coalesce((p.privacy->>'showProfileToGuests')::boolean, true))
  and not exists (select 1 from public.blocks b where b.blocker_id = p.id and b.blocked_id = auth.uid());
grant select on public.profiles_public to anon, authenticated;

-- ---------- Monthly Premium bonus ----------
-- Schedule:  select cron.schedule('premium-bonus', '0 6 1 * *', 'select public.grant_premium_bonuses()');
-- Safe to run more than once a month: each member gets at most one bonus per calendar month.
create or replace function public.grant_premium_bonuses() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; u record; amt int := public.setting('premium_monthly_bonus')::int;
begin
  for u in
    select p.id from public.profiles p
    join public.subscriptions s on s.user_id = p.id and s.status in ('active','trialing')
    where p.plan = 'premium' and not p.suspended
      and not exists (select 1 from public.credit_transactions t where t.user_id = p.id and t.type = 'premium_bonus'
                      and date_trunc('month', t.created_at) = date_trunc('month', now()))
  loop
    perform public.ledger(u.id, null, 'premium_bonus', amt, 'Premium monthly bonus');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.grant_premium_bonuses() from public, authenticated, anon;

-- Let the Stripe webhook (service role) grant the first bonus immediately on upgrade.
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.grant_premium_bonuses() to service_role;
  end if;
end $$;
