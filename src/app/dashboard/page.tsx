"use client";
import Link from "next/link";
import { ArrowRight, CalendarDays, Clock, Coins, GraduationCap, Inbox, MessageCircle, Sparkles, TrendingUp } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { Avatar } from "@/components/Avatar";
import { MatchCard, SkillChips } from "@/components/Cards";
import { Badge, ButtonLink, Card, EmptyState, Skeleton, cn } from "@/components/ui";
import { useApp, useData } from "@/lib/store";
import { fmtDate, timeAgo, useCredits, useMatches, usePeople } from "@/lib/hooks";
import { computeBadges } from "@/lib/badges";
import { levelLabel } from "@/lib/skills";
import { LearningRecommendations } from "@/components/Recommendations";
import { useEffect } from "react";

function Dashboard() {
  const { me, reloadMe, toast } = useApp();
  // Returning from Stripe Checkout: the webhook upgrades the plan; refresh to pick it up.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("upgraded") !== "1") return;
    toast("Welcome to Premium! It can take a few seconds to activate.");
    const t = setTimeout(() => void reloadMe(), 3000);
    window.history.replaceState(null, "", "/dashboard");
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { matches, loading: mLoading } = useMatches(3);
  const credits = useCredits();
  const convos = useData((b) => b.listConversations());
  const bookings = credits.data?.bookings ?? [];
  const now = Date.now();
  const upcoming = bookings.filter((b) => b.status === "accepted" && new Date(b.startsAt).getTime() > now - 2 * 36e5).slice(0, 3);
  const pending = bookings.filter((b) => b.status === "pending" && b.teacherId === me!.id);
  const people = usePeople([...bookings.flatMap((b) => [b.learnerId, b.teacherId]), ...(convos.data ?? []).flatMap((c) => c.memberIds)]);
  const badges = computeBadges(me!, bookings);
  const earned = badges.filter((b) => b.earned);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const s = credits.data?.summary;

  return (
    <div className="container-x py-8 pb-28">
      {/* Welcome */}
      <section className="grain relative overflow-hidden rounded-4xl bg-navy-900 p-6 text-white sm:p-8">
        <div aria-hidden className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-mint-400/25 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <Avatar id={me!.id} url={me!.avatarUrl} name={me!.name} size={64} ring />
            <div>
              <p className="text-sm text-navy-200">{greeting},</p>
              <h1 className="text-3xl font-bold">{me!.name.split(" ")[0]} 👋</h1>
              <p className="mt-1 text-sm text-navy-200">{pending.length ? `You have ${pending.length} exchange request${pending.length > 1 ? "s" : ""} waiting.` : "Ready to learn something new today?"}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[
              { label: "Credits", value: s?.available, icon: Coins, href: "/credits" },
              { label: "Hours taught", value: me!.hoursTaught, icon: GraduationCap, href: "/passport" },
              { label: "Hours learned", value: me!.hoursLearned, icon: TrendingUp, href: "/passport" },
            ].map((k) => (
              <Link key={k.label} href={k.href} className="rounded-2xl bg-white/10 px-3 py-3 ring-1 ring-white/10 transition hover:bg-white/15 sm:px-5">
                <k.icon className="h-4 w-4 text-mint-300" />
                <p className="mt-1.5 font-display text-2xl font-bold">{k.value ?? "–"}</p>
                <p className="text-[11px] text-navy-200">{k.label}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr] [&>*]:min-w-0">
        <div className="space-y-6">
          {/* Matches */}
          <section>
            <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-xl font-semibold"><Sparkles className="h-5 w-5 text-mint-500" />Recommended matches</h2><Link href="/matches" className="text-sm font-semibold text-navy-600 hover:text-mint-600">See all</Link></div>
            {mLoading ? <div className="grid gap-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
              : matches.length ? <div className="grid gap-3">{matches.map((m) => <MatchCard key={m.profile.id} m={m} compact />)}</div>
              : <EmptyState icon={<Sparkles />} title="No matches yet" body="Add more skills you can teach or want to learn to find compatible members." action={<ButtonLink href="/settings" size="sm">Edit skills</ButtonLink>} />}
          </section>

          {/* Pending requests */}
          <section>
            <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-xl font-semibold"><Inbox className="h-5 w-5 text-mint-500" />Pending requests</h2><Link href="/bookings?tab=pending" className="text-sm font-semibold text-navy-600 hover:text-mint-600">Manage</Link></div>
            {pending.length ? (
              <Card className="divide-y divide-navy-50">
                {pending.map((b) => (
                  <Link href="/bookings?tab=pending" key={b.id} className="flex items-center gap-3 p-4 hover:bg-navy-50/50">
                    <Avatar id={b.learnerId} url={people[b.learnerId]?.avatarUrl} size={40} />
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{people[b.learnerId]?.name ?? "Member"} wants to learn {b.skill}</p><p className="text-xs text-navy-500">{fmtDate(b.startsAt)} · {b.durationMinutes} min · {b.credits} credits</p></div>
                    <ArrowRight className="h-4 w-4 text-navy-300" />
                  </Link>
                ))}
              </Card>
            ) : <p className="rounded-2xl bg-white px-4 py-5 text-sm text-navy-500 ring-1 ring-navy-900/5">No requests waiting for you right now.</p>}
          </section>

          {/* Skills */}
          <section className="grid gap-4 sm:grid-cols-2">
            <Card className="p-5"><h3 className="font-sans font-semibold">Skills you teach</h3><div className="mt-3"><SkillChips skills={me!.teaches} max={8} /></div><p className="mt-3 text-xs text-navy-400">{me!.teaches.map((t) => `${t.skill}: ${levelLabel(t.level)}`).join(" · ")}</p></Card>
            <Card className="p-5"><h3 className="font-sans font-semibold">Skills you’re learning</h3><div className="mt-3"><SkillChips skills={me!.learns} tone="learn" max={8} /></div><Link href="/settings" className="mt-3 inline-block text-xs font-semibold text-navy-600 hover:text-mint-600">Edit skills →</Link></Card>
          </section>
        </div>

        <aside className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 font-sans text-lg font-semibold"><CalendarDays className="h-5 w-5 text-mint-500" />Upcoming sessions</h2><Link href="/bookings" className="text-xs font-semibold text-navy-600">All</Link></div>
            <ul className="mt-3 space-y-3">
              {upcoming.map((b) => {
                const other = b.teacherId === me!.id ? b.learnerId : b.teacherId;
                return (
                  <li key={b.id} className="flex gap-3 rounded-2xl bg-navy-50/60 p-3">
                    <div className="grid w-12 shrink-0 place-items-center rounded-xl bg-white text-center"><span className="text-[10px] font-semibold uppercase text-navy-400">{fmtDate(b.startsAt, { month: "short" })}</span><span className="font-display text-lg font-bold leading-none">{fmtDate(b.startsAt, { day: "numeric" })}</span></div>
                    <div className="min-w-0"><p className="truncate text-sm font-semibold">{b.skill} {b.teacherId === me!.id ? "· teaching" : "· learning"}</p><p className="truncate text-xs text-navy-500">with {people[other]?.name ?? "member"}</p><p className="flex items-center gap-1 text-xs text-navy-400"><Clock className="h-3 w-3" />{fmtDate(b.startsAt, { hour: "2-digit", minute: "2-digit" })} · {b.format === "online" ? "Online" : "In person"}</p></div>
                  </li>
                );
              })}
              {!upcoming.length && <li className="text-sm text-navy-500">No sessions booked. <Link href="/matches" className="font-semibold text-navy-900">Find a match →</Link></li>}
            </ul>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 font-sans text-lg font-semibold"><MessageCircle className="h-5 w-5 text-mint-500" />Recent messages</h2><Link href="/messages" className="text-xs font-semibold text-navy-600">Inbox</Link></div>
            <ul className="mt-3 space-y-1">
              {(convos.data ?? []).slice(0, 4).map((c) => {
                const other = c.memberIds.find((x) => x !== me!.id)!;
                return (
                  <li key={c.id}><Link href={`/messages?c=${c.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-navy-50">
                    <Avatar id={other} url={people[other]?.avatarUrl} size={36} />
                    <div className="min-w-0 flex-1"><p className="flex justify-between text-sm font-semibold"><span className="truncate">{people[other]?.name ?? "Member"}</span><span className="shrink-0 text-[11px] font-normal text-navy-400">{timeAgo(c.lastMessageAt)}</span></p><p className="truncate text-xs text-navy-500">{c.lastMessage}</p></div>
                  </Link></li>
                );
              })}
              {convos.data && !convos.data.length && <li className="text-sm text-navy-500">No conversations yet.</li>}
            </ul>
          </Card>

          <LearningRecommendations />

          <Card className="p-5">
            <div className="flex items-center justify-between"><h2 className="font-sans text-lg font-semibold">Learning progress</h2><Link href="/analytics" className="text-xs font-semibold text-navy-600">Analytics</Link></div>
            <div className="mt-3 flex items-end gap-2">
              <p className="font-display text-4xl font-bold">{earned.length}</p><p className="pb-1 text-sm text-navy-500">of {badges.length} badges earned</p>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-navy-50"><div className="h-full rounded-full bg-gradient-to-r from-mint-300 to-mint-500" style={{ width: `${(earned.length / badges.length) * 100}%` }} /></div>
            <div className="mt-4 flex flex-wrap gap-2">
              {badges.slice(0, 6).map((b) => (
                <span key={b.id} title={`${b.name}: ${b.description}`} className={cn("grid h-11 w-11 place-items-center rounded-2xl text-xl", b.earned ? `bg-gradient-to-br ${b.color} shadow-card` : "bg-navy-50 opacity-40 grayscale")}>{b.emoji}</span>
              ))}
            </div>
            {me!.plan === "free" && <Badge className="mt-4 bg-navy-50 text-navy-600">Free plan · <Link href="/pricing" className="font-semibold text-navy-900 underline-offset-2 hover:underline">See Premium</Link></Badge>}
          </Card>
        </aside>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return <RequireAuth><Dashboard /></RequireAuth>;
}
