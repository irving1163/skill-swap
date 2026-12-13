-- =====================================================================
-- SkillSwap — initial schema
-- Security model:
--   * Row Level Security on every table.
--   * Members can only UPDATE a safe list of profile columns (column grants).
--   * Bookings, credit transactions, reviews and messages have NO direct
--     insert/update grants for clients. They change only through the
--     SECURITY DEFINER functions below, which validate every rule and
--     compute every credit amount server-side.
--   * Admin powers are checked inside functions via public.is_admin().
-- =====================================================================

-- gen_random_uuid() is built in (Postgres 13+)

-- ---------- Settings ----------
create table public.platform_settings (
  key text primary key,
  value numeric not null
);
insert into public.platform_settings (key, value) values
  ('rate_per_hour', 20),
  ('welcome_bonus', 40),
  ('premium_monthly_bonus', 20),
  ('free_cancellation_hours', 24),
  ('late_cancel_fee_share', 0.25),
  ('confirmation_window_hours', 72),
  ('min_notice_hours', 2),
  ('max_booking_ahead_days', 90);

create or replace function public.setting(k text) returns numeric
language sql stable security definer set search_path = public as $$
  select value from public.platform_settings where key = k
$$;

-- ---------- Profiles ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  avatar_url text,
  city text not null default '' check (char_length(city) <= 80),
  country text not null default '' check (char_length(country) <= 80),
  bio text not null default '' check (char_length(bio) <= 600),
  teaches jsonb not null default '[]'::jsonb,
  learns jsonb not null default '[]'::jsonb,
  format text not null default 'both' check (format in ('online','in_person','both')),
  availability text[] not null default '{}',
  languages text[] not null default '{}',
  privacy jsonb not null default '{"showLocation":"city","showProfileToGuests":true,"showPassportPublicly":true,"allowMessagesFrom":"everyone"}'::jsonb,
  onboarded boolean not null default false,
  -- protected columns (members cannot update these)
  verified boolean not null default false,
  role text not null default 'member' check (role in ('member','admin')),
  plan text not null default 'free' check (plan in ('free','premium')),
  suspended boolean not null default false,
  is_demo boolean not null default false,
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  exchanges_completed int not null default 0,
  hours_taught numeric(8,1) not null default 0,
  hours_learned numeric(8,1) not null default 0,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and not suspended)
$$;

create or replace function public.assert_active() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in' using errcode = '28000'; end if;
  if exists (select 1 from public.profiles where id = uid and suspended) then
    raise exception 'Account suspended' using errcode = '42501';
  end if;
  return uid;
end $$;

alter table public.profiles enable row level security;
-- Members read full rows only for themselves; everyone else reads via the masked view below.
create policy "read own profile" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke insert, update, delete on public.profiles from authenticated, anon;
grant update (name, avatar_url, city, country, bio, teaches, learns, format, availability, languages, privacy, onboarded)
  on public.profiles to authenticated;

-- ---------- Blocks / saved ----------
create table public.blocks (
  blocker_id uuid references public.profiles(id) on delete cascade,
  blocked_id uuid references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.blocks enable row level security;
create policy "own blocks" on public.blocks for all using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

create table public.saved_profiles (
  user_id uuid references public.profiles(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, profile_id)
);
alter table public.saved_profiles enable row level security;
create policy "own saved" on public.saved_profiles for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
$$;

-- Public, privacy-aware projection of profiles (runs as owner; filters itself).
create or replace view public.profiles_public as
select
  p.id, p.name, p.avatar_url,
  case when p.id = auth.uid() or (p.privacy->>'showLocation') = 'city' then p.city else '' end as city,
  case when p.id = auth.uid() or (p.privacy->>'showLocation') in ('city','country') then p.country else '' end as country,
  p.bio, p.teaches, p.learns, p.format, p.availability, p.languages, p.privacy, p.onboarded,
  p.verified, p.role, p.plan, p.suspended, p.is_demo, p.rating_avg, p.rating_count,
  p.exchanges_completed, p.hours_taught, p.hours_learned, p.created_at
from public.profiles p
where (not p.suspended or public.is_admin() or p.id = auth.uid())
  and (auth.uid() is not null or coalesce((p.privacy->>'showProfileToGuests')::boolean, true))
  and not exists (select 1 from public.blocks b where b.blocker_id = p.id and b.blocked_id = auth.uid());

grant select on public.profiles_public to anon, authenticated;

-- ---------- Bookings ----------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  skill text not null check (char_length(skill) <= 80),
  starts_at timestamptz not null,
  duration_minutes int not null check (duration_minutes in (30,60,90,120)),
  format text not null check (format in ('online','in_person')),
  meeting_point text check (char_length(meeting_point) <= 200),
  note text check (char_length(note) <= 1000),
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled','completed','disputed')),
  credits int not null check (credits > 0),
  learner_confirmed boolean not null default false,
  teacher_confirmed boolean not null default false,
  cancelled_by uuid,
  cancel_reason text,
  dispute_reason text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  check (learner_id <> teacher_id)
);
create index on public.bookings (learner_id);
create index on public.bookings (teacher_id);
create index on public.bookings (status, starts_at);
alter table public.bookings enable row level security;
create policy "participants read bookings" on public.bookings for select
  using (learner_id = auth.uid() or teacher_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.bookings from authenticated, anon;

-- ---------- Credit ledger (append-only) ----------
create table public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  type text not null check (type in ('welcome_bonus','hold','hold_release','spend','earn','late_cancel_fee','late_cancel_comp','admin_adjustment','premium_bonus')),
  amount int not null,
  status text not null default 'completed' check (status in ('pending','completed')),
  description text not null default '',
  created_at timestamptz not null default now()
);
create index on public.credit_transactions (user_id, created_at desc);
alter table public.credit_transactions enable row level security;
create policy "read own transactions" on public.credit_transactions for select using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.credit_transactions from authenticated, anon;

create or replace function public.balance_of(u uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0)::int from public.credit_transactions where user_id = u and status = 'completed'
$$;

revoke execute on function public.balance_of(uuid) from public, authenticated, anon;

create or replace function public.my_balance() returns int
language sql stable security definer set search_path = public as $$ select public.balance_of(auth.uid()) $$;

create or replace function public.ledger(u uuid, b uuid, t text, amt int, d text) returns void
language sql security definer set search_path = public as $$
  insert into public.credit_transactions (user_id, booking_id, type, amount, description) values (u, b, t, amt, d)
$$;
revoke execute on function public.ledger(uuid, uuid, text, int, text) from public, authenticated, anon;

-- ---------- Reviews ----------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  unique (booking_id, author_id)
);
alter table public.reviews enable row level security;
create policy "reviews are public" on public.reviews for select using (true);
revoke insert, update, delete on public.reviews from authenticated, anon;

create or replace function public.refresh_profile_stats(u uuid) returns void
language sql security definer set search_path = public as $$
  update public.profiles p set
    rating_avg = coalesce((select round(avg(rating)::numeric, 2) from public.reviews where subject_id = u), 0),
    rating_count = (select count(*) from public.reviews where subject_id = u),
    exchanges_completed = (select count(*) from public.bookings where status = 'completed' and (learner_id = u or teacher_id = u)),
    hours_taught = coalesce((select sum(duration_minutes) / 60.0 from public.bookings where status = 'completed' and teacher_id = u), 0),
    hours_learned = coalesce((select sum(duration_minutes) / 60.0 from public.bookings where status = 'completed' and learner_id = u), 0)
  where p.id = u
$$;
revoke execute on function public.refresh_profile_stats(uuid) from public, authenticated, anon;

-- ---------- Messaging ----------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  member_a uuid not null references public.profiles(id) on delete cascade,
  member_b uuid not null references public.profiles(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  last_message text,
  unique (member_a, member_b),
  check (member_a < member_b)
);
alter table public.conversations enable row level security;
revoke insert, update, delete on public.conversations from authenticated, anon;
create policy "members read conversations" on public.conversations for select using (auth.uid() in (member_a, member_b));

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  kind text not null default 'text' check (kind in ('text','exchange_request','system')),
  booking_id uuid references public.bookings(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.messages (conversation_id, created_at);
alter table public.messages enable row level security;
create policy "members read messages" on public.messages for select using (
  exists (select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.member_a, c.member_b))
);
revoke insert, update, delete on public.messages from authenticated, anon;

create or replace function public.post_message(sender uuid, recipient uuid, body text, kind text default 'text', bk uuid default null)
returns public.messages language plpgsql security definer set search_path = public as $$
declare a uuid := least(sender, recipient); b uuid := greatest(sender, recipient); cid uuid; m public.messages;
begin
  insert into public.conversations (member_a, member_b) values (a, b)
    on conflict (member_a, member_b) do nothing;
  select id into cid from public.conversations where member_a = a and member_b = b;
  insert into public.messages (conversation_id, sender_id, body, kind, booking_id)
    values (cid, sender, left(body, 2000), kind, bk) returning * into m;
  update public.conversations set last_message_at = m.created_at, last_message = left(body, 140) where id = cid;
  return m;
end $$;
revoke execute on function public.post_message(uuid, uuid, text, text, uuid) from public, authenticated, anon;

create or replace function public.send_message(recipient uuid, body text) returns public.messages
language plpgsql security definer set search_path = public as $$
declare me uuid := public.assert_active(); pref text;
begin
  if recipient = me then raise exception 'You cannot message yourself'; end if;
  if public.is_blocked_between(me, recipient) then raise exception 'You cannot message this member'; end if;
  if char_length(trim(body)) = 0 then raise exception 'Message is empty'; end if;
  select privacy->>'allowMessagesFrom' into pref from public.profiles where id = recipient;
  if pref = 'nobody' then raise exception 'This member is not accepting messages'; end if;
  return public.post_message(me, recipient, trim(body));
end $$;

-- ---------- Booking & credit functions (the ONLY way credits move) ----------
create or replace function public.request_booking(
  p_teacher uuid, p_skill text, p_starts_at timestamptz, p_minutes int, p_format text,
  p_meeting_point text default null, p_note text default null
) returns public.bookings language plpgsql security definer set search_path = public as $$
declare me uuid := public.assert_active(); cost int; avail int; pending_asks int; b public.bookings; hrs numeric;
begin
  if p_teacher = me then raise exception 'You cannot book yourself'; end if;
  if p_minutes not in (30,60,90,120) then raise exception 'Invalid session length'; end if;
  if p_format not in ('online','in_person') then raise exception 'Invalid format'; end if;
  if public.is_blocked_between(me, p_teacher) then raise exception 'You cannot book this member'; end if;
  if not exists (select 1 from public.profiles where id = p_teacher and not suspended
                 and teaches @> jsonb_build_array(jsonb_build_object('skill', p_skill))) then
    raise exception 'This member does not teach %', p_skill;
  end if;
  hrs := extract(epoch from (p_starts_at - now())) / 3600;
  if hrs < public.setting('min_notice_hours') then raise exception 'Sessions need more notice'; end if;
  if hrs > public.setting('max_booking_ahead_days') * 24 then raise exception 'Too far ahead'; end if;

  cost := round(p_minutes / 60.0 * public.setting('rate_per_hour'));  -- computed here, never by the client
  avail := public.balance_of(me);
  select coalesce(sum(credits), 0) into pending_asks from public.bookings where learner_id = me and status = 'pending';
  if avail - pending_asks < cost then raise exception 'Not enough credits (need %, have %)', cost, avail - pending_asks; end if;

  insert into public.bookings (learner_id, teacher_id, skill, starts_at, duration_minutes, format, meeting_point, note, credits)
  values (me, p_teacher, p_skill, p_starts_at, p_minutes, p_format, p_meeting_point, p_note, cost)
  returning * into b;
  perform public.post_message(me, p_teacher,
    format('Exchange request: %s, %s min on %s', p_skill, p_minutes, to_char(p_starts_at at time zone 'Europe/London', 'DD Mon YYYY HH24:MI')),
    'exchange_request', b.id);
  return b;
end $$;

create or replace function public.respond_booking(p_booking uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.assert_active(); b public.bookings;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or b.teacher_id <> me then raise exception 'Only the teacher can respond'; end if;
  if b.status <> 'pending' then raise exception 'Already handled'; end if;
  if p_accept then
    perform 1 from public.profiles where id = b.learner_id for update; -- serialise balance checks per learner
    if public.balance_of(b.learner_id) < b.credits then raise exception 'Learner no longer has enough credits'; end if;
    update public.bookings set status = 'accepted' where id = b.id;
    perform public.ledger(b.learner_id, b.id, 'hold', -b.credits, 'Reserved for ' || b.skill || ' session');
  else
    update public.bookings set status = 'declined' where id = b.id;
  end if;
  perform public.post_message(me, b.learner_id,
    case when p_accept then 'Accepted your ' else 'Declined your ' end || b.skill || ' session request.', 'system', b.id);
end $$;

create or replace function public.cancel_booking(p_booking uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.assert_active(); b public.bookings; fee int := 0; late boolean;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or me not in (b.learner_id, b.teacher_id) then raise exception 'Not your booking'; end if;
  if b.status not in ('pending','accepted') then raise exception 'Cannot cancel'; end if;
  if b.starts_at <= now() then raise exception 'Session already started — confirm or dispute instead'; end if;
  if b.status = 'accepted' then
    late := b.starts_at - now() < make_interval(hours => public.setting('free_cancellation_hours')::int);
    perform public.ledger(b.learner_id, b.id, 'hold_release', b.credits, 'Reservation returned — ' || b.skill);
    if late and me = b.learner_id then
      fee := round(b.credits * public.setting('late_cancel_fee_share'));
      if fee > 0 then
        perform public.ledger(b.learner_id, b.id, 'late_cancel_fee', -fee, 'Late cancellation (under 24h)');
        perform public.ledger(b.teacher_id, b.id, 'late_cancel_comp', fee, 'Compensation for late cancellation');
      end if;
    end if;
  end if;
  update public.bookings set status = 'cancelled', cancelled_by = me, cancel_reason = left(p_reason, 500) where id = b.id;
end $$;

create or replace function public.complete_booking_internal(b public.bookings) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.bookings set status = 'completed', completed_at = now() where id = b.id;
  perform public.ledger(b.learner_id, b.id, 'hold_release', b.credits, 'Reservation converted — ' || b.skill);
  perform public.ledger(b.learner_id, b.id, 'spend', -b.credits, 'Learned ' || b.skill);
  perform public.ledger(b.teacher_id, b.id, 'earn', b.credits, 'Taught ' || b.skill);
  perform public.refresh_profile_stats(b.learner_id);
  perform public.refresh_profile_stats(b.teacher_id);
end $$;
revoke execute on function public.complete_booking_internal(public.bookings) from public, authenticated, anon;

create or replace function public.confirm_completion(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.assert_active(); b public.bookings;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or me not in (b.learner_id, b.teacher_id) then raise exception 'Not your booking'; end if;
  if b.status <> 'accepted' then raise exception 'Booking is not active'; end if;
  if b.starts_at > now() then raise exception 'You can confirm once the session has started'; end if;
  if me = b.learner_id then b.learner_confirmed := true; else b.teacher_confirmed := true; end if;
  update public.bookings set learner_confirmed = b.learner_confirmed, teacher_confirmed = b.teacher_confirmed where id = b.id;
  if b.learner_confirmed and b.teacher_confirmed then perform public.complete_booking_internal(b); end if;
end $$;

create or replace function public.open_dispute(p_booking uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.assert_active(); b public.bookings;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or me not in (b.learner_id, b.teacher_id) then raise exception 'Not your booking'; end if;
  if b.status <> 'accepted' then raise exception 'Only active sessions can be disputed'; end if;
  update public.bookings set status = 'disputed', dispute_reason = left(p_reason, 1000) where id = b.id;
  insert into public.reports (reporter_id, subject_id, booking_id, reason, details)
  values (me, case when me = b.learner_id then b.teacher_id else b.learner_id end, b.id, 'Session dispute', left(p_reason, 2000));
end $$;

-- Run every hour with pg_cron:  select cron.schedule('auto-complete', '0 * * * *', 'select public.auto_complete_bookings()');
create or replace function public.auto_complete_bookings() returns int
language plpgsql security definer set search_path = public as $$
declare b public.bookings; n int := 0; win interval := make_interval(hours => public.setting('confirmation_window_hours')::int);
begin
  for b in select * from public.bookings where status = 'accepted'
           and starts_at + make_interval(mins => duration_minutes) + win < now() for update loop
    if b.learner_confirmed or b.teacher_confirmed then
      perform public.complete_booking_internal(b);
    else -- nobody confirmed: assume it didn't happen, return the learner's credits
      perform public.ledger(b.learner_id, b.id, 'hold_release', b.credits, 'Unconfirmed session — credits returned');
      update public.bookings set status = 'cancelled', cancel_reason = 'Not confirmed by either member' where id = b.id;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.auto_complete_bookings() from public, authenticated, anon;

create or replace function public.leave_review(p_booking uuid, p_rating int, p_comment text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.assert_active(); b public.bookings; subj uuid;
begin
  select * into b from public.bookings where id = p_booking;
  if not found or me not in (b.learner_id, b.teacher_id) then raise exception 'Not your booking'; end if;
  if b.status <> 'completed' then raise exception 'Review after the session is completed'; end if;
  subj := case when me = b.learner_id then b.teacher_id else b.learner_id end;
  insert into public.reviews (booking_id, author_id, subject_id, rating, comment) values (b.id, me, subj, p_rating, left(coalesce(p_comment,''), 1000));
  perform public.refresh_profile_stats(subj);
end $$;

-- Public Skills Passport entries: only non-sensitive columns, and only if the member allows it.
create or replace function public.passport_entries(p_user uuid)
returns table (id uuid, learner_id uuid, teacher_id uuid, skill text, starts_at timestamptz, duration_minutes int)
language sql stable security definer set search_path = public as $$
  select b.id, b.learner_id, b.teacher_id, b.skill, b.starts_at, b.duration_minutes
  from public.bookings b join public.profiles p on p.id = p_user
  where b.status = 'completed' and p_user in (b.learner_id, b.teacher_id)
    and (p.id = auth.uid() or coalesce((p.privacy->>'showPassportPublicly')::boolean, true))
  order by b.starts_at desc
$$;

-- ---------- Circles ----------
create table public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 80),
  description text not null default '' check (char_length(description) <= 600),
  category text not null,
  skill text not null,
  format text not null check (format in ('online','in_person')),
  city text,
  max_members int not null check (max_members between 3 and 6),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  next_session_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.circle_members (
  circle_id uuid references public.circles(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create table public.circle_resources (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  title text not null check (char_length(title) <= 120),
  url text not null check (url ~* '^https?://'),
  added_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.circle_resources enable row level security;
create policy "circles readable" on public.circles for select using (auth.uid() is not null);
create policy "create own circle" on public.circles for insert with check (owner_id = auth.uid());
create policy "members update circle" on public.circles for update using (exists (select 1 from public.circle_members m where m.circle_id = id and m.user_id = auth.uid()));
create policy "owner deletes circle" on public.circles for delete using (owner_id = auth.uid());
create policy "members readable" on public.circle_members for select using (auth.uid() is not null);
create policy "leave circle" on public.circle_members for delete using (user_id = auth.uid());
create policy "resources readable" on public.circle_resources for select using (exists (select 1 from public.circle_members m where m.circle_id = circle_id and m.user_id = auth.uid()));
create policy "members add resources" on public.circle_resources for insert with check (added_by = auth.uid() and exists (select 1 from public.circle_members m where m.circle_id = circle_id and m.user_id = auth.uid()));
revoke insert on public.circle_members from authenticated, anon;

create or replace function public.add_owner_to_circle() returns trigger
language plpgsql security definer set search_path = public as $$
begin insert into public.circle_members (circle_id, user_id) values (new.id, new.owner_id); return new; end $$;
create trigger circles_owner_member after insert on public.circles for each row execute function public.add_owner_to_circle();

create or replace function public.join_circle(p_circle uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.assert_active(); cap int; cnt int;
begin
  select max_members into cap from public.circles where id = p_circle for update;
  if cap is null then raise exception 'Circle not found'; end if;
  select count(*) into cnt from public.circle_members where circle_id = p_circle;
  if cnt >= cap then raise exception 'This circle is full'; end if;
  insert into public.circle_members (circle_id, user_id) values (p_circle, me) on conflict do nothing;
end $$;

-- ---------- Reports & moderation ----------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.profiles(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  reason text not null check (char_length(reason) <= 80),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open','resolved','dismissed')),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
create policy "file a report" on public.reports for insert with check (reporter_id = auth.uid() and subject_id <> auth.uid());
create policy "admins read reports" on public.reports for select using (public.is_admin() or reporter_id = auth.uid());
create policy "admins update reports" on public.reports for update using (public.is_admin());

create table public.categories (
  slug text primary key,
  name text not null,
  enabled boolean not null default true
);
alter table public.categories enable row level security;
create policy "categories readable" on public.categories for select using (true);
create policy "admins manage categories" on public.categories for all using (public.is_admin()) with check (public.is_admin());
insert into public.categories (slug, name) values
  ('languages','Languages'),('design','Graphic Design'),('programming','Programming'),('photography','Photography'),
  ('music','Music'),('cooking','Cooking'),('business','Business'),('marketing','Marketing'),('video','Video Editing'),
  ('fitness','Fitness'),('personal','Personal Development'),('diy','DIY & Practical');

create or replace function public.admin_set_flags(p_user uuid, p_suspended boolean default null, p_verified boolean default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  update public.profiles set suspended = coalesce(p_suspended, suspended), verified = coalesce(p_verified, verified) where id = p_user;
end $$;

create or replace function public.admin_resolve_dispute(p_booking uuid, p_outcome text) returns void
language plpgsql security definer set search_path = public as $$
declare b public.bookings;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select * into b from public.bookings where id = p_booking for update;
  if b.status <> 'disputed' then raise exception 'Not in dispute'; end if;
  if p_outcome = 'complete' then perform public.complete_booking_internal(b);
  elsif p_outcome = 'refund' then
    perform public.ledger(b.learner_id, b.id, 'hold_release', b.credits, 'Refund after dispute — ' || b.skill);
    update public.bookings set status = 'cancelled', cancel_reason = 'Refunded by moderator' where id = b.id;
  else raise exception 'Unknown outcome'; end if;
end $$;

create or replace function public.admin_stats() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return json_build_object(
    'users', (select count(*) from public.profiles),
    'activeUsers', (select count(distinct u) from (select learner_id u from public.bookings where created_at > now() - interval '30 days'
                                                  union select teacher_id from public.bookings where created_at > now() - interval '30 days') x),
    'premium', (select count(*) from public.profiles where plan = 'premium'),
    'bookings', (select count(*) from public.bookings),
    'completed', (select count(*) from public.bookings where status = 'completed'),
    'openReports', (select count(*) from public.reports where status = 'open'),
    'creditsInCirculation', (select coalesce(sum(amount),0) from public.credit_transactions where status = 'completed')
  );
end $$;

-- ---------- Subscriptions (written only by the Stripe webhook using the service role) ----------
create table public.subscriptions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text,
  status text not null default 'inactive',
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
create policy "read own subscription" on public.subscriptions for select using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.subscriptions from authenticated, anon;

-- ---------- New user bootstrap ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name) values (new.id, coalesce(new.raw_user_meta_data->>'name', ''));
  perform public.ledger(new.id, null, 'welcome_bonus', public.setting('welcome_bonus')::int, 'Welcome to SkillSwap');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- Storage: avatars bucket (public read, owner write to own folder) ----------
-- Run in the Supabase dashboard if the storage schema isn't available to migrations:
-- insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict do nothing;
-- create policy "avatar owner write" on storage.objects for insert to authenticated
--   with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
-- create policy "avatar owner update" on storage.objects for update to authenticated
--   using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Realtime for chat ----------
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
