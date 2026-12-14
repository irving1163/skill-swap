"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Activity, AlertTriangle, BadgeCheck, CalendarCheck, Coins, Crown, Flag, Search, ShieldOff, Users } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { Avatar } from "@/components/Avatar";
import { Button, Card, DemoTag, ErrorBox, PageHeader, Skeleton, Tabs, cn } from "@/components/ui";
import { useAction, useApp, useData } from "@/lib/store";
import { fmtDate, timeAgo } from "@/lib/hooks";
import { TX_LABELS } from "@/lib/credits";
import { GENDER_MODES } from "@/lib/gender";

type Tab = "overview" | "users" | "reports" | "exchanges" | "credits" | "categories" | "platform";

function Admin() {
  const { backend } = useApp();
  const { run, busy } = useAction();
  const [tab, setTab] = useState<Tab>("overview");
  const [q, setQ] = useState("");
  const stats = useData((b) => b.adminStats());
  const users = useData((b) => b.adminListUsers());
  const reports = useData((b) => b.adminListReports());
  const bookings = useData((b) => b.adminListAllBookings());
  const txs = useData((b) => b.adminListAllTransactions());
  const cats = useData((b) => b.adminListCategories());
  const genderMode = useData((b) => b.getGenderMode());
  const byId = useMemo(() => Object.fromEntries((users.data ?? []).map((u) => [u.id, u])), [users.data]);
  const name = (id: string) => byId[id]?.name ?? id.slice(0, 8);
  const s = stats.data;
  const openReports = (reports.data ?? []).filter((r) => r.status === "open");
  const disputes = (bookings.data ?? []).filter((b) => b.status === "disputed");
  const filteredUsers = (users.data ?? []).filter((u) => !q || `${u.name} ${u.city} ${u.country}`.toLowerCase().includes(q.toLowerCase()));

  const skillCounts = useMemo(() => {
    const m = new Map<string, number>();
    (bookings.data ?? []).forEach((b) => m.set(b.skill, (m.get(b.skill) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [bookings.data]);

  return (
    <div className="container-x py-8 pb-28">
      <PageHeader title="Admin" subtitle="Moderation, exchanges and platform health. Every action is re-checked by the server’s admin role." />
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: "overview", label: "Overview" }, { value: "users", label: "Users", count: users.data?.length },
        { value: "reports", label: "Reports", count: openReports.length }, { value: "exchanges", label: "Exchanges", count: disputes.length },
        { value: "credits", label: "Credits" }, { value: "categories", label: "Categories" }, { value: "platform", label: "Platform rules" },
      ]} />
      {stats.error && <ErrorBox message={stats.error} />}

      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { l: "Registered users", v: s?.users, i: Users }, { l: "Active (30 days)", v: s?.activeUsers, i: Activity },
              { l: "Premium subscribers", v: s?.premium, i: Crown }, { l: "Open reports", v: s?.openReports, i: Flag },
              { l: "Total bookings", v: s?.bookings, i: CalendarCheck }, { l: "Completed exchanges", v: s?.completed, i: BadgeCheck },
              { l: "Credits in circulation", v: s?.creditsInCirculation, i: Coins }, { l: "Open disputes", v: disputes.length, i: AlertTriangle },
            ].map((k) => <Card key={k.l} className="p-5"><k.i className="h-5 w-5 text-mint-500" /><p className="mt-3 font-display text-3xl font-bold">{k.v ?? "–"}</p><p className="text-xs text-navy-500">{k.l}</p></Card>)}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="font-sans font-semibold">Most exchanged skills</h2>
              <ul className="mt-4 space-y-3">{skillCounts.map(([sk, n]) => <li key={sk}><div className="flex justify-between text-sm"><span>{sk}</span><span className="text-navy-500">{n}</span></div><div className="mt-1 h-2 rounded-full bg-navy-50"><div className="h-full rounded-full bg-mint-400" style={{ width: `${(n / skillCounts[0][1]) * 100}%` }} /></div></li>)}</ul>
            </Card>
            <Card className="p-5">
              <h2 className="font-sans font-semibold">Subscriptions</h2>
              <p className="mt-3 text-sm text-navy-600"><strong>{s?.premium ?? 0}</strong> premium of <strong>{s?.users ?? 0}</strong> members ({s && s.users ? Math.round((s.premium / s.users) * 100) : 0}% conversion). Estimated MRR at £5.99: <strong>£{((s?.premium ?? 0) * 5.99).toFixed(2)}</strong>.</p>
              <p className="mt-2 text-xs text-navy-400">Live billing data will come from the Stripe webhook once payments are enabled.</p>
            </Card>
          </div>
        </div>
      )}

      {tab === "users" && (
        <Card className="p-0">
          <div className="border-b border-navy-50 p-4"><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-navy-300" /><input className="input pl-9" placeholder="Search users" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" /></div></div>
          {users.loading ? <Skeleton className="m-4 h-20" /> : (
            <ul className="divide-y divide-navy-50">
              {filteredUsers.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center gap-3 p-4">
                  <Avatar id={u.id} url={u.avatarUrl} size={40} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/profile?id=${u.id}`} className="flex items-center gap-1.5 font-semibold hover:underline">{u.name || "(no name)"}{u.verified && <BadgeCheck className="h-4 w-4 text-mint-500" />}</Link>
                    <p className="text-xs text-navy-500">{u.gender ? (u.gender === "female" ? "Female" : "Male") : "Gender not set"} · {[u.city, u.country].filter(Boolean).join(", ") || "—"} · {u.plan} · {u.role} · joined {timeAgo(u.createdAt)} · {u.exchangesCompleted} exchanges</p>
                  </div>
                  {u.isDemo && <DemoTag />}
                  {u.suspended && <span className="chip bg-coral-400/15 text-coral-500">Suspended</span>}
                  <div className="flex flex-wrap gap-2">
                    <select aria-label={`Correct gender for ${u.name}`} value={u.gender ?? ""} disabled={busy} onChange={(e) => e.target.value && run(() => backend.adminSetGender(u.id, e.target.value as "male" | "female"), "Gender updated")} className="h-9 rounded-full border border-navy-200 bg-white px-3 text-sm">
                      <option value="" disabled>Gender…</option><option value="female">Female</option><option value="male">Male</option>
                    </select>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => backend.adminSetVerified(u.id, !u.verified), u.verified ? "Verification removed" : "Marked verified")}>{u.verified ? "Unverify" : "Verify"}</Button>
                    {u.role !== "admin" && <Button size="sm" variant={u.suspended ? "soft" : "danger"} disabled={busy} onClick={() => run(() => backend.adminSetSuspended(u.id, !u.suspended), u.suspended ? "Account reinstated" : "Account suspended")}>{u.suspended ? "Reinstate" : <><ShieldOff className="h-4 w-4" />Suspend</>}</Button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === "reports" && (
        <div className="space-y-3">
          {(reports.data ?? []).map((r) => (
            <Card key={r.id} className={cn("p-5", r.status !== "open" && "opacity-60")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{r.reason} <span className={cn("chip ml-1", r.status === "open" ? "bg-amber-100 text-amber-800" : "bg-navy-100 text-navy-600")}>{r.status}</span></p>
                  <p className="mt-1 text-sm text-navy-600">{r.details || "No details."}</p>
                  <p className="mt-2 text-xs text-navy-400">Reported: <Link className="underline" href={`/profile?id=${r.subjectId}`}>{name(r.subjectId)}</Link> · by {name(r.reporterId)} · {timeAgo(r.createdAt)}{r.bookingId && " · linked to a session"}</p>
                </div>
                {r.status === "open" && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="danger" onClick={() => run(async () => { await backend.adminSetSuspended(r.subjectId, true); await backend.adminResolveReport(r.id, "resolved"); }, "User suspended and report resolved")}>Suspend user</Button>
                    <Button size="sm" variant="outline" onClick={() => run(() => backend.adminResolveReport(r.id, "resolved"), "Marked resolved")}>Resolve</Button>
                    <Button size="sm" variant="ghost" onClick={() => run(() => backend.adminResolveReport(r.id, "dismissed"), "Dismissed")}>Dismiss</Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
          {reports.data && !reports.data.length && <p className="text-sm text-navy-500">No reports. 🎉</p>}
        </div>
      )}

      {tab === "exchanges" && (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-navy-50 text-xs uppercase tracking-wide text-navy-400"><tr><th className="p-3">When</th><th className="p-3">Skill</th><th className="p-3">Teacher → Learner</th><th className="p-3">Credits</th><th className="p-3">Status</th><th className="p-3" /></tr></thead>
            <tbody>
              {(bookings.data ?? []).map((b) => (
                <tr key={b.id} className={cn("border-b border-navy-50", b.status === "disputed" && "bg-coral-400/5")}>
                  <td className="p-3 text-navy-500">{fmtDate(b.startsAt, { day: "numeric", month: "short", year: "2-digit" })}</td>
                  <td className="p-3 font-medium">{b.skill}</td>
                  <td className="p-3">{name(b.teacherId)} → {name(b.learnerId)}</td>
                  <td className="p-3 tabular-nums">{b.credits}</td>
                  <td className="p-3"><span className="chip bg-navy-50 text-navy-700">{b.status}</span>{b.disputeReason && <p className="mt-1 max-w-xs text-xs text-coral-500">{b.disputeReason}</p>}</td>
                  <td className="p-3">{b.status === "disputed" && <div className="flex gap-1.5"><Button size="sm" variant="soft" onClick={() => run(() => backend.adminResolveDispute(b.id, "complete"), "Completed — teacher paid")}>Pay teacher</Button><Button size="sm" variant="outline" onClick={() => run(() => backend.adminResolveDispute(b.id, "refund"), "Learner refunded")}>Refund</Button></div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "credits" && (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-navy-50 text-xs uppercase tracking-wide text-navy-400"><tr><th className="p-3">Date</th><th className="p-3">Member</th><th className="p-3">Type</th><th className="p-3">Description</th><th className="p-3 text-right">Amount</th></tr></thead>
            <tbody>
              {(txs.data ?? []).slice(0, 200).map((t) => (
                <tr key={t.id} className="border-b border-navy-50"><td className="p-3 text-navy-500">{fmtDate(t.createdAt, { day: "numeric", month: "short" })}</td><td className="p-3">{name(t.userId)}</td><td className="p-3">{TX_LABELS[t.type]}</td><td className="p-3 text-navy-500">{t.description}</td><td className={cn("p-3 text-right font-semibold tabular-nums", t.amount >= 0 ? "text-mint-600" : "")}>{t.amount > 0 ? "+" : ""}{t.amount}</td></tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "platform" && (
        <Card className="p-5">
          <h2 className="font-sans text-lg font-semibold">Same-gender interaction</h2>
          <p className="mt-1 text-sm text-navy-500">Applies to profiles, search, matches, messages, bookings and circles. Enforced by the database. Existing conversations stay in members’ inboxes, but new messages follow the current rule.</p>
          <div className="mt-4 space-y-2" role="radiogroup" aria-label="Same-gender interaction">
            {GENDER_MODES.map((m) => (
              <label key={m.value} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-4", genderMode.data === m.value ? "border-mint-400 bg-mint-50/60" : "border-navy-100")}>
                <input type="radio" name="gender-mode" className="mt-1 accent-mint-500" checked={genderMode.data === m.value} disabled={busy}
                  onChange={() => run(() => backend.adminSetGenderMode(m.value), "Platform rule updated")} />
                <span><span className="block text-sm font-semibold">{m.label}</span><span className="text-xs text-navy-500">{m.desc}</span></span>
              </label>
            ))}
          </div>
        </Card>
      )}

      {tab === "categories" && (
        <Card className="p-5">
          <p className="mb-4 text-sm text-navy-500">Disable a category to hide it from new listings. Existing skills are unaffected.</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {(cats.data ?? []).map((c) => (
              <li key={c.slug} className="flex items-center justify-between rounded-2xl border border-navy-100 p-3">
                <span className="text-sm font-medium">{c.name}</span>
                <label className="flex items-center gap-2 text-xs text-navy-500">{c.enabled ? "Enabled" : "Disabled"}<input type="checkbox" role="switch" checked={c.enabled} onChange={(e) => run(() => backend.adminToggleCategory(c.slug, e.target.checked))} className="h-5 w-5 accent-mint-500" /></label>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

export default function AdminPage() {
  return <RequireAuth admin><Admin /></RequireAuth>;
}
