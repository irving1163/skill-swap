-- =====================================================================
-- SkillSwap — same-gender interaction
--  gender_separation setting:
--    0 = off (everyone can connect)
--    1 = each member chooses ("same gender only" switch in privacy settings)
--    2 = mandatory: members only see and interact with their own gender (default)
--  Enforced in the database: profile visibility, messaging, bookings and circles.
--  Gender is never shown to other members, and members can set it only once.
-- =====================================================================

insert into public.platform_settings (key, value) values ('gender_separation', 2)
  on conflict (key) do nothing;

alter table public.profiles
  add column if not exists gender text check (gender in ('male','female')),
  add column if not exists same_gender_only boolean not null default false;

grant update (gender, same_gender_only) on public.profiles to authenticated;

-- Members can set their gender once; only admins can change it afterwards.
create or replace function public.guard_gender() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.gender is not null and new.gender is distinct from old.gender
     and not public.is_admin() and current_setting('skillswap.admin_change', true) is distinct from 'on' then
    new.gender := old.gender;
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard_gender on public.profiles;
create trigger profiles_guard_gender before update on public.profiles
  for each row execute function public.guard_gender();

-- Can member A see / interact with member B?  (A may be null = signed-out visitor)
create or replace function public.can_interact(a uuid, b uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare mode int := coalesce(public.setting('gender_separation'), 0)::int;
        ga text; gb text; ra boolean; rb boolean;
begin
  if mode = 0 then return true; end if;
  if a is not null and a = b then return true; end if;
  select gender, same_gender_only into gb, rb from public.profiles where id = b;
  if a is null then
    return mode = 1 and not coalesce(rb, false);   -- guests only see members without the restriction
  end if;
  select gender, same_gender_only into ga, ra from public.profiles where id = a;
  if mode = 2 or coalesce(ra, false) or coalesce(rb, false) then
    return ga is not null and ga = gb;
  end if;
  return true;
end $$;
grant execute on function public.can_interact(uuid, uuid) to anon, authenticated, service_role;

-- Messaging and bookings already refuse "blocked" pairs; treat other-gender pairs the same way.
create or replace function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
      or not public.can_interact(a, b)
$$;

-- Accepting a request re-checks the rule (in case settings changed since it was sent).
create or replace function public.respond_booking(p_booking uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.assert_active(); b public.bookings;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or b.teacher_id <> me then raise exception 'Only the teacher can respond'; end if;
  if b.status <> 'pending' then raise exception 'Already handled'; end if;
  if p_accept then
    if public.is_blocked_between(b.learner_id, b.teacher_id) then raise exception 'You cannot accept this request'; end if;
    perform 1 from public.profiles where id = b.learner_id for update;
    if public.balance_of(b.learner_id) < b.credits then raise exception 'Learner no longer has enough credits'; end if;
    update public.bookings set status = 'accepted' where id = b.id;
    perform public.ledger(b.learner_id, b.id, 'hold', -b.credits, 'Reserved for ' || b.skill || ' session');
  else
    update public.bookings set status = 'declined' where id = b.id;
  end if;
  perform public.post_message(me, b.learner_id,
    case when p_accept then 'Accepted your ' else 'Declined your ' end || b.skill || ' session request.', 'system', b.id);
end $$;

-- Circles: you can only join if you may interact with every current member.
create or replace function public.join_circle(p_circle uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.assert_active(); cap int; cnt int;
begin
  select max_members into cap from public.circles where id = p_circle for update;
  if cap is null then raise exception 'Circle not found'; end if;
  if exists (select 1 from public.circle_members m where m.circle_id = p_circle and not public.can_interact(me, m.user_id)) then
    raise exception 'You cannot join this circle';
  end if;
  select count(*) into cnt from public.circle_members where circle_id = p_circle;
  if cnt >= cap then raise exception 'This circle is full'; end if;
  insert into public.circle_members (circle_id, user_id) values (p_circle, me) on conflict do nothing;
end $$;

drop policy if exists "circles readable" on public.circles;
create policy "circles readable" on public.circles for select using (
  auth.uid() is not null and (public.is_admin() or public.can_interact(auth.uid(), owner_id)
    or exists (select 1 from public.circle_members m where m.circle_id = id and m.user_id = auth.uid()))
);

-- Profiles view: hide members you may not interact with; never expose anyone else's gender.
create or replace view public.profiles_public as
select
  p.id, p.name, p.avatar_url,
  case when p.id = auth.uid() or (p.privacy->>'showLocation') = 'city' then p.city else '' end as city,
  case when p.id = auth.uid() or (p.privacy->>'showLocation') in ('city','country') then p.country else '' end as country,
  p.bio, p.teaches, p.learns, p.format, p.availability, p.languages, p.privacy, p.onboarded,
  p.verified, p.role, p.plan, p.suspended, p.is_demo, p.rating_avg, p.rating_count,
  p.exchanges_completed, p.hours_taught, p.hours_learned, p.created_at,
  p.headline, p.cover_theme, p.links,
  case when p.id = auth.uid() or public.is_admin() then p.gender end as gender,
  case when p.id = auth.uid() or public.is_admin() then p.same_gender_only else false end as same_gender_only
from public.profiles p
where (not p.suspended or public.is_admin() or p.id = auth.uid())
  and (auth.uid() is not null or coalesce((p.privacy->>'showProfileToGuests')::boolean, true))
  and not exists (select 1 from public.blocks b where b.blocker_id = p.id and b.blocked_id = auth.uid())
  and (public.is_admin() or public.can_interact(auth.uid(), p.id));
grant select on public.profiles_public to anon, authenticated;

-- ---------- Admin controls ----------
create or replace function public.admin_set_gender_mode(p_mode int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_mode not in (0,1,2) then raise exception 'Invalid mode'; end if;
  update public.platform_settings set value = p_mode where key = 'gender_separation';
end $$;

create or replace function public.admin_set_gender(p_user uuid, p_gender text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_gender not in ('male','female') then raise exception 'Invalid gender'; end if;
  perform set_config('skillswap.admin_change', 'on', true);
  update public.profiles set gender = p_gender where id = p_user;
end $$;

grant execute on function public.admin_set_gender_mode(int) to authenticated;
grant execute on function public.admin_set_gender(uuid, text) to authenticated;
