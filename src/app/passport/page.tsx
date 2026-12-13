"use client";
import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Award, BookOpen, GraduationCap, Info, Lock, Share2, Star } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { LogoMark } from "@/components/Logo";
import { Button, ButtonLink, Card, EmptyState, Spinner, Stars, Verified, cn } from "@/components/ui";
import { useApp, useData } from "@/lib/store";
import { computeBadges } from "@/lib/badges";
import type { Booking } from "@/lib/types";

function aggregate(bookings: Booking[], userId: string, role: "teacher" | "learner") {
  const map = new Map<string, { sessions: number; minutes: number; last: string }>();
  for (const b of bookings) {
    if ((role === "teacher" ? b.teacherId : b.learnerId) !== userId || b.status !== "completed") continue;
    const e = map.get(b.skill) ?? { sessions: 0, minutes: 0, last: b.startsAt };
    e.sessions++; e.minutes += b.durationMinutes; if (b.startsAt > e.last) e.last = b.startsAt;
    map.set(b.skill, e);
  }
  return [...map.entries()].sort((a, b) => b[1].minutes - a[1].minutes);
}

function Passport() {
  const { me, session, toast } = useApp();
  const id = useSearchParams().get("id") ?? me?.id ?? "";
  const { data: p, loading } = useData((b) => (id ? b.getProfile(id) : Promise.resolve(null)), [id]);
  const hist = useData((b) => (id ? b.listBookingsFor(id) : Promise.resolve([])), [id]);

  if (!id && !session) return <div className="container-x py-20"><EmptyState icon={<Award />} title="Your Skills Passport" body="Sign in to build a record of everything you learn and teach." action={<ButtonLink href="/login?next=/passport" size="sm">Sign in</ButtonLink>} /></div>;
  if (loading) return <Spinner />;
  if (!p) return <div className="container-x py-20"><EmptyState icon={<Lock />} title="Passport not available" /></div>;
  const isMe = me?.id === p.id;
  if (!isMe && !p.privacy.showPassportPublicly) return <div className="container-x py-20"><EmptyState icon={<Lock />} title="This passport is private" body={`${p.name} has chosen not to share their Skills Passport publicly.`} /></div>;

  const bookings = hist.data ?? [];
  const taught = aggregate(bookings, p.id, "teacher");
  const learned = aggregate(bookings, p.id, "learner");
  const badges = computeBadges(p, bookings);
  const share = async () => {
    const url = `${window.location.origin}/passport?id=${p.id}`;
    try {
      if (navigator.share) await navigator.share({ title: `${p.name}'s SkillSwap Passport`, url });
      else { await navigator.clipboard.writeText(url); toast("Link copied to clipboard"); }
    } catch { /* cancelled */ }
  };

  return (
    <div className="container-x max-w-5xl py-8 pb-28">
      <section className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-navy-900 via-navy-800 to-navy-700 p-6 text-white shadow-lift sm:p-10">
        <div aria-hidden className="absolute -right-24 -top-24 h-80 w-80 rounded-full border-[40px] border-white/5" />
        <div aria-hidden className="absolute -bottom-32 right-24 h-80 w-80 rounded-full border-[40px] border-mint-400/10" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <Avatar id={p.id} url={p.avatarUrl} name={p.name} size={96} ring />
          <div className="flex-1">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.2em] text-mint-300"><LogoMark className="h-5 w-5" />Skills Passport</p>
            <h1 className="mt-2 flex items-center gap-2 text-3xl font-bold sm:text-4xl">{p.name}{p.verified && <Verified className="h-6 w-6 text-mint-300" />}</h1>
            <p className="mt-1 text-sm text-navy-200">Member since {new Date(p.createdAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</p>
          </div>
          {(isMe || p.privacy.showPassportPublicly) && <Button variant="accent" onClick={share}><Share2 className="h-4 w-4" />Share passport</Button>}
        </div>
        <div className="relative mt-8 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            ["Exchanges", p.exchangesCompleted], ["Hours taught", p.hoursTaught], ["Hours learned", p.hoursLearned],
            ["Skills taught", taught.length], ["Skills learned", learned.length],
          ].map(([l, v]) => <div key={l as string} className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/10"><p className="font-display text-3xl font-bold">{v}</p><p className="text-xs text-navy-200">{l}</p></div>)}
        </div>
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {[{ title: "Skills taught", icon: GraduationCap, rows: taught, tone: "mint" }, { title: "Skills learned", icon: BookOpen, rows: learned, tone: "sky" }].map((sec) => (
          <Card key={sec.title} className="p-6">
            <h2 className="flex items-center gap-2 font-sans text-lg font-semibold"><sec.icon className="h-5 w-5 text-mint-500" />{sec.title}</h2>
            <ul className="mt-4 space-y-3">
              {sec.rows.map(([skill, e]) => {
                const max = Math.max(...sec.rows.map((r) => r[1].minutes));
                return (
                  <li key={skill}>
                    <div className="flex justify-between text-sm"><span className="font-medium">{skill}</span><span className="text-navy-500">{Math.round(e.minutes / 6) / 10}h · {e.sessions} session{e.sessions > 1 ? "s" : ""}</span></div>
                    <div className="mt-1 h-2 rounded-full bg-navy-50"><div className={cn("h-full rounded-full", sec.tone === "mint" ? "bg-mint-400" : "bg-sky-400")} style={{ width: `${(e.minutes / max) * 100}%` }} /></div>
                  </li>
                );
              })}
              {!sec.rows.length && <li className="text-sm text-navy-500">Nothing yet — completed exchanges appear here automatically.</li>}
            </ul>
          </Card>
        ))}
      </div>

      <Card className="mt-6 p-6">
        <h2 className="flex items-center gap-2 font-sans text-lg font-semibold"><Award className="h-5 w-5 text-mint-500" />Achievements</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {badges.map((b) => (
            <div key={b.id} className={cn("rounded-3xl p-4 text-center ring-1 ring-navy-900/5", b.earned ? "bg-white" : "bg-navy-50/60")}>
              <div className={cn("mx-auto grid h-16 w-16 place-items-center rounded-full text-3xl", b.earned ? `bg-gradient-to-br ${b.color} shadow-lift` : "bg-navy-100 opacity-50 grayscale")}>{b.emoji}</div>
              <p className={cn("mt-3 text-sm font-semibold", !b.earned && "text-navy-400")}>{b.name}</p>
              <p className="mt-0.5 text-[11px] leading-tight text-navy-400">{b.description}</p>
              {!b.earned && b.progress && b.progress.target > 1 && <p className="mt-1 text-[11px] font-semibold text-navy-500">{b.progress.current}/{b.progress.target}</p>}
            </div>
          ))}
        </div>
      </Card>

      <Card className="mt-6 flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="flex items-center gap-2 font-sans text-lg font-semibold"><Star className="h-5 w-5 text-sun-400" />Community rating</h2><div className="mt-1"><Stars value={p.ratingAvg} count={p.ratingCount} size="md" /></div></div>
        <Link href={`/profile?id=${p.id}`} className="text-sm font-semibold text-navy-700 hover:text-mint-600">Read reviews on profile →</Link>
      </Card>

      <p className="mt-6 flex items-start gap-2 rounded-2xl bg-white px-4 py-3 text-xs text-navy-500 ring-1 ring-navy-900/5"><Info className="h-4 w-4 shrink-0 text-navy-400" />SkillSwap achievements and hours are records of activity on this platform. They are not accredited professional qualifications or certifications.</p>
      {isMe && <p className="mt-2 text-center text-xs text-navy-400">Control who can see your passport in <Link href="/settings" className="underline">privacy settings</Link>.</p>}
    </div>
  );
}

export default function PassportPage() {
  return <Suspense fallback={<Spinner />}><Passport /></Suspense>;
}
