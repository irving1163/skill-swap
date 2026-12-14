"use client";
import Link from "next/link";
import { Compass, Lightbulb, TrendingUp, Users } from "lucide-react";
import { useApp, useData } from "@/lib/store";
import { recommend } from "@/lib/recommendations";
import { isPremium } from "@/lib/premium";
import { Avatar } from "./Avatar";
import { Card, Skeleton } from "./ui";
import { PremiumLock } from "./Premium";

export function LearningRecommendations() {
  const { me } = useApp();
  const premium = isPremium(me);
  const { data, loading } = useData(async (b) => {
    if (!premium) return null;
    const [people, circles, bookings] = await Promise.all([b.listProfiles(), b.listCircles(), b.listMyBookings()]);
    return recommend(me!, people, circles, bookings);
  }, [me?.id, premium, me?.learns.length, me?.teaches.length]);

  if (!premium) return <PremiumLock feature="recommendations">Personalised next skills, the best teacher for each goal, circles to join and which of your skills are in demand.</PremiumLock>;
  if (loading || !data) return <Skeleton className="h-64" />;

  return (
    <Card className="p-5">
      <h2 className="flex items-center gap-2 font-sans text-lg font-semibold"><Lightbulb className="h-5 w-5 text-sun-400" />Learning recommendations</h2>
      <p className="text-xs text-navy-400">Based on what similar members learn and who teaches it — rule-based, not AI.</p>

      {data.teachers.length > 0 && (
        <section className="mt-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-400">Best teacher for your goals</h3>
          <ul className="space-y-2">
            {data.teachers.slice(0, 3).map((t) => (
              <li key={t.skill}><Link href={`/profile?id=${t.teacher.id}`} className="flex items-center gap-3 rounded-2xl bg-navy-50/60 p-2.5 hover:bg-navy-50">
                <Avatar id={t.teacher.id} url={t.teacher.avatarUrl} size={36} />
                <span className="min-w-0"><span className="block truncate text-sm font-semibold">{t.skill}: {t.teacher.name}</span><span className="block truncate text-xs text-navy-500">{t.reason}</span></span>
              </Link></li>
            ))}
          </ul>
        </section>
      )}

      {data.nextSkills.length > 0 && (
        <section className="mt-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-400">Skills to learn next</h3>
          <ul className="space-y-1.5">
            {data.nextSkills.slice(0, 4).map((s) => (
              <li key={s.skill}><Link href={`/discover?q=${encodeURIComponent(s.skill)}`} className="flex items-start gap-2 text-sm hover:underline"><Compass className="mt-0.5 h-4 w-4 shrink-0 text-mint-500" /><span><strong>{s.skill}</strong> <span className="text-navy-500">— {s.reason}</span></span></Link></li>
            ))}
          </ul>
        </section>
      )}

      {data.circles.length > 0 && (
        <section className="mt-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-400">Circles for you</h3>
          <ul className="space-y-1.5">{data.circles.map((c) => <li key={c.circle.id}><Link href="/circles" className="flex items-start gap-2 text-sm hover:underline"><Users className="mt-0.5 h-4 w-4 shrink-0 text-mint-500" /><span><strong>{c.circle.name}</strong> <span className="text-navy-500">— {c.reason}</span></span></Link></li>)}</ul>
        </section>
      )}

      {data.demand.some((d) => d.learners > 0) && (
        <section className="mt-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-400">Your skills in demand</h3>
          <ul className="space-y-1.5">{data.demand.filter((d) => d.learners > 0).slice(0, 3).map((d) => <li key={d.skill} className="flex items-center gap-2 text-sm"><TrendingUp className="h-4 w-4 text-mint-500" /><span><strong>{d.learners}</strong> {d.learners > 1 ? "members want" : "member wants"} to learn {d.skill} — teach to earn credits</span></li>)}</ul>
        </section>
      )}
    </Card>
  );
}
