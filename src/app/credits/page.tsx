"use client";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Coins, Hourglass, Info, Lock, PiggyBank, TrendingUp } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { Card, EmptyState, ErrorBox, PageHeader, Skeleton, cn } from "@/components/ui";
import { useApp } from "@/lib/store";
import { fmtDate, useCredits, usePeople } from "@/lib/hooks";
import { CREDIT_RULES, TX_LABELS } from "@/lib/credits";
import { IS_DEMO } from "@/lib/store";

function Credits() {
  const { me } = useApp();
  const { data, loading, error } = useCredits();
  const s = data?.summary;
  const pending = (data?.bookings ?? []).filter((b) => b.status === "accepted" || b.status === "disputed" || b.status === "pending");
  const completed = (data?.bookings ?? []).filter((b) => b.status === "completed");
  const people = usePeople(pending.flatMap((b) => [b.learnerId, b.teacherId]));

  return (
    <div className="container-x py-8 pb-28">
      <PageHeader title="Credits" subtitle="Earn by teaching, spend by learning. One hour = 20 credits." />
      {error && <ErrorBox message={error} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="grain relative overflow-hidden rounded-3xl bg-navy-900 p-6 text-white sm:col-span-2 lg:col-span-1">
          <Coins className="h-6 w-6 text-mint-300" />
          <p className="mt-4 text-sm text-navy-200">Available balance</p>
          <p className="font-display text-5xl font-bold">{loading ? "–" : s?.available}</p>
          <p className="mt-1 text-xs text-navy-300">≈ {s ? Math.floor((s.available / CREDIT_RULES.ratePerHour) * 10) / 10 : 0} hours of learning</p>
        </div>
        {[
          { label: "Reserved for lessons", value: s?.held, icon: Lock, hint: "Held until sessions complete" },
          { label: "Pending incoming", value: s?.pendingIncoming, icon: Hourglass, hint: "From sessions you’ll teach" },
          { label: "Earned · Spent", value: s ? `${s.earned} · ${s.spent}` : undefined, icon: TrendingUp, hint: `${completed.length} completed exchanges` },
        ].map((k) => (
          <Card key={k.label} className="p-6">
            <k.icon className="h-5 w-5 text-mint-500" />
            <p className="mt-4 text-sm text-navy-500">{k.label}</p>
            <p className="font-display text-3xl font-bold">{loading ? "–" : k.value}</p>
            <p className="mt-1 text-xs text-navy-400">{k.hint}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr] [&>*]:min-w-0">
        <Card className="p-0">
          <h2 className="border-b border-navy-50 px-5 py-4 font-sans text-lg font-semibold">Transaction history</h2>
          {loading ? <div className="space-y-2 p-5"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
            : data?.txs.length ? (
              <ul className="divide-y divide-navy-50">
                {data.txs.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 px-5 py-3.5">
                    <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl", t.amount >= 0 ? "bg-mint-50 text-mint-600" : "bg-coral-400/10 text-coral-500")}>{t.amount >= 0 ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}</span>
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{TX_LABELS[t.type]}</p><p className="truncate text-xs text-navy-500">{t.description} · {fmtDate(t.createdAt, { day: "numeric", month: "short", year: "numeric" })}</p></div>
                    <span className={cn("font-display text-lg font-bold tabular-nums", t.amount >= 0 ? "text-mint-600" : "text-navy-900")}>{t.amount > 0 ? "+" : ""}{t.amount}</span>
                  </li>
                ))}
              </ul>
            ) : <div className="p-5"><EmptyState icon={<PiggyBank />} title="No transactions yet" /></div>}
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="font-sans text-lg font-semibold">Pending transactions</h2>
            <ul className="mt-3 space-y-2">
              {pending.map((b) => {
                const teach = b.teacherId === me!.id;
                const other = people[teach ? b.learnerId : b.teacherId];
                return (
                  <li key={b.id} className="flex items-center justify-between rounded-2xl bg-navy-50/70 px-4 py-3 text-sm">
                    <div className="min-w-0"><p className="truncate font-semibold">{b.skill} · {other?.name ?? "member"}</p><p className="text-xs text-navy-500">{b.status === "pending" ? "Awaiting acceptance (nothing held yet)" : b.status === "disputed" ? "Frozen — in dispute" : teach ? "You’ll earn after completion" : "Reserved"}</p></div>
                    <span className={cn("font-semibold tabular-nums", teach ? "text-mint-600" : "text-navy-700")}>{teach ? "+" : "−"}{b.credits}</span>
                  </li>
                );
              })}
              {!pending.length && <li className="text-sm text-navy-500">Nothing pending.</li>}
            </ul>
          </Card>
          <Card className="p-5 text-sm text-navy-600">
            <h2 className="flex items-center gap-2 font-sans font-semibold text-navy-900"><Info className="h-4 w-4 text-mint-500" />How credits work</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>Teach for an hour → earn {CREDIT_RULES.ratePerHour} credits. Learn for an hour → spend {CREDIT_RULES.ratePerHour}. 30, 60, 90 and 120-minute sessions are pro-rated.</li>
              <li>New members get {CREDIT_RULES.welcomeBonus} welcome credits.</li>
              <li>Credits only move after both members confirm a session — never from the browser.</li>
              <li>Credits are a community currency with <strong>no cash value</strong>. They can’t be bought, sold or withdrawn.</li>
            </ul>
            <Link href="/bookings" className="mt-3 inline-block font-semibold text-navy-900 underline-offset-2 hover:underline">Cancellation & dispute rules →</Link>
            {IS_DEMO && <p className="mt-3 rounded-xl bg-amber-50 p-2 text-xs text-amber-900">Demo mode: balances here live in your browser. In production, every movement is validated and recorded by database functions.</p>}
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function CreditsPage() {
  return <RequireAuth><Credits /></RequireAuth>;
}
