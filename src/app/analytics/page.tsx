"use client";
import { BarChart3, CalendarCheck, Flame, ShieldCheck, Users } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { Card, PageHeader, Skeleton, cn } from "@/components/ui";
import { PremiumLock } from "@/components/Premium";
import { LearningRecommendations } from "@/components/Recommendations";
import { useApp } from "@/lib/store";
import { useCredits } from "@/lib/hooks";
import { isPremium } from "@/lib/premium";
import { creditFlow, monthlyHours, reliability, skillBreakdown, weekStreak } from "@/lib/analytics";

function Bars<T extends { label: string }>({ data, keys }: { data: T[]; keys: { k: string; label: string; cls: string }[] }) {
  const max = Math.max(1, ...data.flatMap((d) => keys.map((k) => Number((d as Record<string, unknown>)[k.k]))));
  return (
    <div>
      <div className="flex h-48 items-end gap-2 sm:gap-4" role="img" aria-label={data.map((d) => `${d.label}: ${keys.map((k) => `${k.label} ${String((d as Record<string, unknown>)[k.k])}`).join(", ")}`).join("; ")}>
        {data.map((d) => (
          <div key={d.label} className="flex h-full min-w-0 flex-1 flex-col justify-end">
            <div className="flex h-full items-end justify-center gap-1">
              {keys.map((k) => (
                <div key={k.k} className="flex h-full w-full max-w-6 flex-col justify-end">
                  {Number((d as Record<string, unknown>)[k.k]) > 0 && <span className="mb-0.5 text-center text-[10px] font-semibold tabular-nums text-navy-500">{String((d as Record<string, unknown>)[k.k])}</span>}
                  <div className={cn("w-full rounded-t-lg transition-all", k.cls)} style={{ height: `${(Number((d as Record<string, unknown>)[k.k]) / max) * 85}%`, minHeight: Number((d as Record<string, unknown>)[k.k]) ? 3 : 0 }} />
                </div>
              ))}
            </div>
            <span className="mt-2 text-center text-xs text-navy-500">{d.label}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-4 text-xs text-navy-500">{keys.map((k) => <span key={k.k} className="inline-flex items-center gap-1.5"><span className={cn("h-2.5 w-2.5 rounded-sm", k.cls)} />{k.label}</span>)}</div>
    </div>
  );
}

function Analytics() {
  const { me } = useApp();
  const { data, loading } = useCredits();
  if (!isPremium(me)) return (
    <div className="container-x max-w-3xl py-8 pb-28">
      <PageHeader title="Learning analytics" subtitle="See how your learning and teaching grow over time." />
      <PremiumLock feature="analytics">Monthly hours taught and learned, your top skills, credit flow, weekly streaks, reliability score and personalised recommendations.</PremiumLock>
    </div>
  );
  if (loading || !data) return <div className="container-x py-8"><Skeleton className="h-96" /></div>;

  const id = me!.id;
  const months = monthlyHours(data.bookings, id);
  const skills = skillBreakdown(data.bookings, id);
  const flow = creditFlow(data.txs);
  const streak = weekStreak(data.bookings, id);
  const rel = reliability(data.bookings, id);
  const partners = new Set(data.bookings.filter((b) => b.status === "completed").map((b) => (b.teacherId === id ? b.learnerId : b.teacherId))).size;
  const maxSkill = Math.max(1, ...skills.map((s) => s.total));

  return (
    <div className="container-x py-8 pb-28">
      <PageHeader title="Learning analytics" subtitle="Your progress over the last six months." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { l: "Week streak", v: streak, s: streak ? "weeks in a row with a session" : "book a session this week", i: Flame },
          { l: "Exchanges", v: rel.done, s: "completed sessions", i: CalendarCheck },
          { l: "Learning partners", v: partners, s: "different members", i: Users },
          { l: "Reliability", v: `${rel.rate}%`, s: rel.cancelledByMe ? `${rel.cancelledByMe} cancelled by you` : "no cancellations", i: ShieldCheck },
        ].map((k) => <Card key={k.l} className="p-5"><k.i className="h-5 w-5 text-mint-500" /><p className="mt-3 font-display text-3xl font-bold">{k.v}</p><p className="text-sm font-medium">{k.l}</p><p className="text-xs text-navy-400">{k.s}</p></Card>)}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr] [&>*]:min-w-0">
        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-sans text-lg font-semibold"><BarChart3 className="h-5 w-5 text-mint-500" />Hours per month</h2>
            <div className="mt-5"><Bars data={months} keys={[{ k: "taught", label: "Taught", cls: "bg-mint-400" }, { k: "learned", label: "Learned", cls: "bg-sky-400" }]} /></div>
          </Card>
          <Card className="p-5">
            <h2 className="font-sans text-lg font-semibold">Credits in and out</h2>
            <p className="text-xs text-navy-400">Earned and bonuses vs spent and fees. Reservations are excluded.</p>
            <div className="mt-5"><Bars data={flow} keys={[{ k: "in", label: "In", cls: "bg-mint-400" }, { k: "out", label: "Out", cls: "bg-navy-300" }]} /></div>
          </Card>
          <Card className="p-5">
            <h2 className="font-sans text-lg font-semibold">Hours by skill</h2>
            <ul className="mt-4 space-y-3">
              {skills.map((s) => (
                <li key={s.skill}>
                  <div className="flex justify-between text-sm"><span className="font-medium">{s.skill}</span><span className="text-navy-500">{s.taught ? `${s.taught.toFixed(1)}h taught` : ""}{s.taught && s.learned ? " · " : ""}{s.learned ? `${s.learned.toFixed(1)}h learned` : ""}</span></div>
                  <div className="mt-1 flex h-2.5 overflow-hidden rounded-full bg-navy-50">
                    <div className="bg-mint-400" style={{ width: `${(s.taught / maxSkill) * 100}%` }} /><div className="bg-sky-400" style={{ width: `${(s.learned / maxSkill) * 100}%` }} />
                  </div>
                </li>
              ))}
              {!skills.length && <li className="text-sm text-navy-500">Complete your first exchange to see your skills here.</li>}
            </ul>
          </Card>
        </div>
        <aside><LearningRecommendations /></aside>
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  return <RequireAuth><Analytics /></RequireAuth>;
}
