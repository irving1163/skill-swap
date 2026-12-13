"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CalendarDays, CheckCircle2, Clock, FlaskConical, Globe2, MapPin, ShieldCheck, Star, XCircle } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { Avatar } from "@/components/Avatar";
import { Button, Card, EmptyState, ErrorBox, Field, Modal, PageHeader, Skeleton, Tabs, cn } from "@/components/ui";
import { useAction, useApp, useData } from "@/lib/store";
import { fmtDate, usePeople } from "@/lib/hooks";
import { CREDIT_RULES, cancellationOutcome, canMarkComplete } from "@/lib/credits";
import type { Booking } from "@/lib/types";

type Tab = "upcoming" | "pending" | "completed" | "cancelled";

const STATUS: Record<Booking["status"], { label: string; cls: string }> = {
  pending: { label: "Pending", cls: "bg-amber-100 text-amber-800" },
  accepted: { label: "Confirmed", cls: "bg-mint-100 text-mint-800" },
  declined: { label: "Declined", cls: "bg-navy-100 text-navy-600" },
  cancelled: { label: "Cancelled", cls: "bg-navy-100 text-navy-600" },
  completed: { label: "Completed", cls: "bg-sky-100 text-sky-800" },
  disputed: { label: "In dispute", cls: "bg-coral-400/20 text-coral-500" },
};

function BookingRow({ b, otherName, otherAvatar, otherIsDemo, reviewed, onCancel, onDispute, onReview }: {
  b: Booking; otherName: string; otherAvatar?: string | null; otherIsDemo: boolean; reviewed: boolean;
  onCancel: () => void; onDispute: () => void; onReview: () => void;
}) {
  const { me, backend, demo } = useApp();
  const { run, busy } = useAction();
  const iTeach = b.teacherId === me!.id;
  const otherId = iTeach ? b.learnerId : b.teacherId;
  const started = canMarkComplete(b);
  const myConfirm = iTeach ? b.teacherConfirmed : b.learnerConfirmed;
  const theirConfirm = iTeach ? b.learnerConfirmed : b.teacherConfirmed;
  const st = STATUS[b.status];

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex items-start gap-3 sm:w-64 sm:shrink-0">
          <Avatar id={otherId} url={otherAvatar} size={48} />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-navy-400">{iTeach ? "You’re teaching" : "You’re learning"}</p>
            <p className="font-semibold">{b.skill}</p>
            <Link href={`/profile?id=${otherId}`} className="text-sm text-navy-600 hover:underline">with {otherName}</Link>
          </div>
        </div>
        <div className="flex-1 space-y-1.5 text-sm text-navy-600">
          <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-navy-400" />{fmtDate(b.startsAt, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p>
          <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-navy-400" />{b.durationMinutes} minutes · <strong className="text-navy-900">{b.credits} credits</strong> {iTeach ? "to earn" : "to spend"}</p>
          <p className="flex items-center gap-2">{b.format === "online" ? <><Globe2 className="h-4 w-4 text-navy-400" />Online</> : <><MapPin className="h-4 w-4 text-navy-400" />{b.meetingPoint || "In person"}</>}</p>
          {b.note && <p className="rounded-xl bg-navy-50 px-3 py-2 text-navy-700">“{b.note}”</p>}
          {b.cancelReason && <p className="text-xs text-navy-500">Reason: {b.cancelReason}</p>}
          {b.disputeReason && <p className="text-xs text-coral-500">Dispute: {b.disputeReason} — a moderator will review it. Credits stay reserved meanwhile.</p>}
          {b.status === "accepted" && started && <p className="text-xs text-navy-500">{myConfirm ? "You confirmed." : "Waiting for your confirmation."} {theirConfirm ? `${otherName.split(" ")[0]} confirmed.` : `Waiting for ${otherName.split(" ")[0]}.`} Credits move when both confirm.</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:max-w-[220px] sm:flex-col sm:items-stretch">
          <span className={cn("chip justify-center", st.cls)}>{st.label}</span>
          {b.status === "pending" && iTeach && (
            <>
              <Button size="sm" variant="accent" loading={busy} onClick={() => run(() => backend.respondToBooking(b.id, true), "Accepted — credits reserved")}>Accept</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => backend.respondToBooking(b.id, false), "Request declined")}>Decline</Button>
            </>
          )}
          {b.status === "pending" && !iTeach && <Button size="sm" variant="outline" onClick={onCancel}>Withdraw request</Button>}
          {b.status === "accepted" && !started && <Button size="sm" variant="outline" onClick={onCancel}>Cancel session</Button>}
          {b.status === "accepted" && started && !myConfirm && (
            <>
              <Button size="sm" variant="accent" loading={busy} onClick={() => run(() => backend.confirmCompletion(b.id), "Thanks for confirming!")}><CheckCircle2 className="h-4 w-4" />It happened</Button>
              <Button size="sm" variant="ghost" onClick={onDispute}><AlertTriangle className="h-4 w-4" />Report a problem</Button>
            </>
          )}
          {b.status === "completed" && !reviewed && <Button size="sm" variant="outline" onClick={onReview}><Star className="h-4 w-4" />Leave a review</Button>}
        </div>
      </div>
      {demo && otherIsDemo && ((b.status === "pending" && !iTeach) || (b.status === "accepted" && started && !theirConfirm)) && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <FlaskConical className="h-4 w-4" /> Demo control — simulate {otherName.split(" ")[0]}’s response:
          {b.status === "pending" && <>
            <button className="font-semibold underline" onClick={() => run(() => demo.simulateAs(otherId, () => demo.respondToBooking(b.id, true)), `${otherName.split(" ")[0]} accepted (simulated)`)}>Accept</button>
            <button className="font-semibold underline" onClick={() => run(() => demo.simulateAs(otherId, () => demo.respondToBooking(b.id, false)), "Declined (simulated)")}>Decline</button>
          </>}
          {b.status === "accepted" && <button className="font-semibold underline" onClick={() => run(() => demo.simulateAs(otherId, () => demo.confirmCompletion(b.id)), "Confirmed (simulated)")}>Confirm it happened</button>}
        </div>
      )}
      {demo && b.status === "accepted" && !started && (
        <p className="mt-3 text-[11px] text-amber-800">Demo tip: sessions can be confirmed once their start time has passed. <button className="font-semibold underline" onClick={() => run(() => demo.demoFastForward(b.id), "Moved session into the past (demo)")}>Fast-forward this session</button></p>
      )}
    </Card>
  );
}

function Bookings() {
  const params = useSearchParams();
  const { me, backend } = useApp();
  const { run, busy } = useAction();
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) || "upcoming");
  const { data, loading, error } = useData((b) => b.listMyBookings());
  const reviewed = useData((b) => b.listMyReviewedBookingIds());
  const people = usePeople((data ?? []).flatMap((b) => [b.learnerId, b.teacherId]));
  const [cancel, setCancel] = useState<Booking | null>(null);
  const [dispute, setDispute] = useState<Booking | null>(null);
  const [review, setReview] = useState<Booking | null>(null);
  const [reason, setReason] = useState("");
  const [rating, setRating] = useState(5);

  const all = data ?? [];
  const groups: Record<Tab, Booking[]> = {
    upcoming: all.filter((b) => b.status === "accepted" || b.status === "disputed"),
    pending: all.filter((b) => b.status === "pending"),
    completed: all.filter((b) => b.status === "completed").reverse(),
    cancelled: all.filter((b) => b.status === "cancelled" || b.status === "declined").reverse(),
  };
  const outcome = cancel ? cancellationOutcome(cancel, me!.id) : null;

  return (
    <div className="container-x py-8 pb-28">
      <PageHeader title="Sessions" subtitle="Your skill exchanges — requests, upcoming sessions and history." />
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: "upcoming", label: "Upcoming", count: groups.upcoming.length },
        { value: "pending", label: "Pending requests", count: groups.pending.length },
        { value: "completed", label: "Completed", count: groups.completed.length },
        { value: "cancelled", label: "Cancelled", count: groups.cancelled.length },
      ]} />
      {error && <ErrorBox message={error} />}
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-3">
          {loading ? [1, 2].map((i) => <Skeleton key={i} className="h-40" />)
            : groups[tab].length ? groups[tab].map((b) => {
              const other = people[b.teacherId === me!.id ? b.learnerId : b.teacherId];
              return <BookingRow key={b.id} b={b} otherName={other?.name ?? "Member"} otherAvatar={other?.avatarUrl} otherIsDemo={!!other?.isDemo} reviewed={(reviewed.data ?? []).includes(b.id)}
                onCancel={() => { setReason(""); setCancel(b); }} onDispute={() => { setReason(""); setDispute(b); }} onReview={() => { setReason(""); setRating(5); setReview(b); }} />;
            })
            : <EmptyState icon={<CalendarDays />} title={tab === "pending" ? "No pending requests" : tab === "upcoming" ? "Nothing booked yet" : `No ${tab} sessions`} body={tab === "upcoming" || tab === "pending" ? "Find a match and request your first exchange." : undefined} action={(tab === "upcoming" || tab === "pending") ? <Link href="/matches" className="font-semibold text-navy-900 underline">See your matches</Link> : undefined} />}
        </div>
        <aside>
          <Card className="sticky top-24 p-5 text-sm text-navy-600">
            <h2 className="flex items-center gap-2 font-sans font-semibold text-navy-900"><ShieldCheck className="h-5 w-5 text-mint-500" />Exchange rules</h2>
            <ul className="mt-3 space-y-2.5">
              <li><strong>Reserved, not spent.</strong> Credits are held when a teacher accepts, and only transferred after <em>both</em> of you confirm the session happened.</li>
              <li><strong>Free cancellation</strong> up to {CREDIT_RULES.freeCancellationHours}h before. Learners cancelling later pay {CREDIT_RULES.lateCancelFeeShare * 100}% to the teacher. Teachers cancelling always trigger a full refund.</li>
              <li><strong>Auto-confirm.</strong> If one person confirms and nobody disputes within {CREDIT_RULES.confirmationWindowHours}h, the session completes. If neither confirms, credits are returned.</li>
              <li><strong>Disputes</strong> freeze the credits until a moderator reviews both sides.</li>
              <li><strong>Meet safely.</strong> Use public places for in-person sessions. <Link href="/safety" className="underline">Guidelines</Link></li>
            </ul>
          </Card>
        </aside>
      </div>

      <Modal open={!!cancel} onClose={() => setCancel(null)} title={cancel?.status === "pending" ? "Withdraw request?" : "Cancel this session?"}>
        {cancel && outcome && (
          <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => backend.cancelBooking(cancel.id, reason || "No reason given"), "Session cancelled")) setCancel(null); }}>
            {cancel.status === "accepted" && (
              <div className={cn("rounded-2xl p-4 text-sm", outcome.fee ? "bg-amber-50 text-amber-900" : "bg-mint-50 text-mint-900")}>
                {outcome.fee ? <>This is a late cancellation (under {CREDIT_RULES.freeCancellationHours}h). You’ll get <strong>{outcome.refund}</strong> credits back and <strong>{outcome.fee}</strong> go to your teacher.</> : <>No charge — {cancel.learnerId === me!.id ? `your ${outcome.refund} reserved credits will be returned.` : "the learner’s credits will be fully refunded."}</>}
              </div>
            )}
            <Field label="Reason (shared with the other member)" htmlFor="c-reason"><textarea id="c-reason" className="input min-h-20" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} /></Field>
            <div className="flex gap-2"><Button type="submit" variant="danger" loading={busy}><XCircle className="h-4 w-4" />Confirm cancellation</Button><Button type="button" variant="ghost" onClick={() => setCancel(null)}>Keep it</Button></div>
          </form>
        )}
      </Modal>

      <Modal open={!!dispute} onClose={() => setDispute(null)} title="Report a problem with this session">
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (reason.trim().length < 10) return; if (await run(() => backend.openDispute(dispute!.id, reason), "Dispute opened — a moderator will be in touch")) setDispute(null); }}>
          <p className="text-sm text-navy-600">Use this if the session didn’t happen as agreed (e.g. no-show, much shorter, inappropriate behaviour). Credits stay frozen until a moderator reviews it.</p>
          <Field label="What happened?" htmlFor="d-reason" hint="At least 10 characters."><textarea id="d-reason" className="input min-h-28" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} /></Field>
          <Button type="submit" variant="danger" loading={busy} disabled={reason.trim().length < 10} className="w-full">Open dispute</Button>
        </form>
      </Modal>

      <Modal open={!!review} onClose={() => setReview(null)} title="How was your session?">
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => backend.leaveReview(review!.id, rating, reason), "Thanks for your review!")) setReview(null); }}>
          <div className="flex gap-1" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setRating(n)}><Star className={cn("h-9 w-9", n <= rating ? "fill-sun-400 text-sun-400" : "text-navy-200")} /></button>)}
          </div>
          <Field label="Your review (public)" htmlFor="r-text"><textarea id="r-text" className="input min-h-24" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} placeholder="What did you learn? Would you recommend them?" /></Field>
          <Button type="submit" loading={busy} className="w-full">Post review</Button>
        </form>
      </Modal>
    </div>
  );
}

export default function BookingsPage() {
  return <RequireAuth><Suspense><Bookings /></Suspense></RequireAuth>;
}
