"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Award, Bookmark, CalendarPlus, Clock, Flag, Globe2, Languages, MapPin, MessageCircle, MoreHorizontal, ShieldBan, Star } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { BookingModal } from "@/components/BookingModal";
import { MatchReasons, ScoreRing, formatLabel, locationText } from "@/components/Cards";
import { coverClass } from "@/lib/premium";
import { PremiumBadge } from "@/components/Premium";
import { ExternalLink } from "lucide-react";
import { Button, ButtonLink, Card, DemoTag, EmptyState, Field, Modal, Spinner, Stars, Verified, cn } from "@/components/ui";
import { useAction, useApp, useData } from "@/lib/store";
import { ruleBasedScorer } from "@/lib/matching";
import { SLOTS, levelLabel } from "@/lib/skills";
import { computeBadges } from "@/lib/badges";
import { timeAgo, usePeople } from "@/lib/hooks";
import { ReportModal } from "@/components/ReportModal";

function ProfileView() {
  const id = useSearchParams().get("id") ?? "";
  const { me, session, backend } = useApp();
  const router = useRouter();
  const { run, busy } = useAction();
  const { data: p, loading } = useData((b) => b.getProfile(id), [id]);
  const reviews = useData((b) => b.listReviewsFor(id), [id]);
  const history = useData((b) => b.listBookingsFor(id), [id]);
  const saved = useData((b) => (session ? b.listSaved() : Promise.resolve([] as string[])), [session?.userId]);
  const blocked = useData((b) => (session ? b.listBlocked() : Promise.resolve([] as string[])), [session?.userId]);
  const authors = usePeople((reviews.data ?? []).map((r) => r.authorId));
  const [bookOpen, setBookOpen] = useState(false);
  const [msgOpen, setMsgOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [msg, setMsg] = useState("");

  if (loading) return <Spinner />;
  if (!p) return <div className="container-x py-20"><EmptyState icon={<Globe2 />} title="Profile not available" body="This member may have hidden their profile, been suspended, or the link is wrong." action={<ButtonLink href="/discover" size="sm">Browse members</ButtonLink>} /></div>;

  const isMe = me?.id === p.id;
  const match = me && !isMe ? ruleBasedScorer.score(me, p) : null;
  const isSaved = (saved.data ?? []).includes(p.id);
  const isBlocked = (blocked.data ?? []).includes(p.id);
  const badges = computeBadges(p, history.data ?? []).filter((b) => b.earned);
  const needAuth = () => router.push(`/login?next=${encodeURIComponent(`/profile?id=${p.id}`)}`);
  const msgAllowed = p.privacy.allowMessagesFrom !== "nobody" && !(p.privacy.allowMessagesFrom === "matches" && !match);

  return (
    <div className="pb-28">
      <div className={cn("h-36 sm:h-44", coverClass(p))}><div className="grain h-full" /></div>
      <div className="container-x -mt-16 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-6 sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <Avatar id={p.id} url={p.avatarUrl} name={p.name} size={112} ring className="-mt-16 shadow-lift sm:-mt-20" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-3xl font-bold">{p.name}</h1>
                  {p.verified ? <span className="chip bg-mint-50 text-mint-700"><Verified className="h-3.5 w-3.5" />Verified</span> : <span className="chip bg-navy-50 text-navy-500">Not yet verified</span>}
                  {p.plan === "premium" && <PremiumBadge />}
                  {p.isDemo && <DemoTag />}
                </div>
                {p.plan === "premium" && p.headline && <p className="mt-1 text-lg font-medium text-navy-700">{p.headline}</p>}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-navy-500">
                  <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{locationText(p)}</span>
                  <span className="inline-flex items-center gap-1"><Globe2 className="h-4 w-4" />{formatLabel(p.format)}</span>
                  <span className="inline-flex items-center gap-1"><Languages className="h-4 w-4" />{p.languages.join(", ") || "—"}</span>
                </div>
                <div className="mt-2"><Stars value={p.ratingAvg} count={p.ratingCount} size="md" /></div>
              </div>
            </div>
            <p className="mt-6 whitespace-pre-line text-navy-700">{p.bio || "This member hasn’t written a bio yet."}</p>
            {p.plan === "premium" && !!p.links?.length && (
              <div className="mt-4 flex flex-wrap gap-2">
                {p.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="inline-flex items-center gap-1.5 rounded-full bg-navy-50 px-3 py-1.5 text-sm font-medium text-navy-700 hover:bg-navy-100"><ExternalLink className="h-3.5 w-3.5" />{l.label || new URL(l.url).hostname}</a>)}
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-2">
              {isMe ? (
                <><ButtonLink href="/settings">Edit profile</ButtonLink><ButtonLink href="/passport" variant="outline">View my passport</ButtonLink></>
              ) : isBlocked ? (
                <Button variant="outline" onClick={() => run(() => backend.unblockUser(p.id), "Unblocked")}>Unblock {p.name.split(" ")[0]}</Button>
              ) : (
                <>
                  <Button onClick={() => (session ? setBookOpen(true) : needAuth())} disabled={!p.teaches.length}><CalendarPlus className="h-4 w-4" />Request a skill exchange</Button>
                  <Button variant="outline" onClick={() => (session ? setMsgOpen(true) : needAuth())} disabled={!msgAllowed} title={!msgAllowed ? "This member limits who can message them" : undefined}><MessageCircle className="h-4 w-4" />Send message</Button>
                  <Button variant="outline" onClick={() => (session ? run(() => backend.toggleSaved(p.id), isSaved ? "Removed from saved" : "Profile saved") : needAuth())} aria-pressed={isSaved}><Bookmark className={cn("h-4 w-4", isSaved && "fill-current")} />{isSaved ? "Saved" : "Save profile"}</Button>
                  {session && (
                    <div className="relative">
                      <Button variant="ghost" onClick={() => setMenu(!menu)} aria-label="More actions" aria-expanded={menu}><MoreHorizontal className="h-5 w-5" /></Button>
                      {menu && (
                        <div className="absolute left-0 z-20 mt-1 w-48 rounded-2xl bg-white py-1.5 shadow-lift ring-1 ring-navy-900/5 sm:left-auto sm:right-0">
                          <button onClick={() => { setMenu(false); setReportOpen(true); }} className="flex w-full items-center gap-2 px-4 py-2 text-sm hover:bg-navy-50"><Flag className="h-4 w-4" />Report</button>
                          <button onClick={() => { setMenu(false); if (confirm(`Block ${p.name}? They won't be able to message or book you.`)) void run(() => backend.blockUser(p.id), "Member blocked"); }} className="flex w-full items-center gap-2 px-4 py-2 text-sm text-coral-500 hover:bg-navy-50"><ShieldBan className="h-4 w-4" />Block</button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card className="p-6">
              <h2 className="font-sans text-lg font-semibold">Can teach</h2>
              <ul className="mt-3 space-y-2">{p.teaches.map((t) => <li key={t.skill} className="flex items-center justify-between rounded-xl bg-mint-50 px-3 py-2"><span className="font-medium text-mint-900">{t.skill}</span><span className="text-xs text-mint-700">{levelLabel(t.level)}</span></li>)}</ul>
            </Card>
            <Card className="p-6">
              <h2 className="font-sans text-lg font-semibold">Wants to learn</h2>
              <ul className="mt-3 space-y-2">{p.learns.map((t) => <li key={t.skill} className="flex items-center justify-between rounded-xl bg-sky-50 px-3 py-2"><span className="font-medium text-sky-900">{t.skill}</span><span className="text-xs text-sky-700">Currently {levelLabel(t.level).toLowerCase()}</span></li>)}</ul>
            </Card>
          </div>

          <Card className="p-6">
            <h2 className="flex items-center gap-2 font-sans text-lg font-semibold"><Star className="h-5 w-5 text-sun-400" />Reviews from exchanges</h2>
            <ul className="mt-4 space-y-4">
              {(reviews.data ?? []).slice(0, 6).map((r) => (
                <li key={r.id} className="flex gap-3">
                  <Avatar id={r.authorId} url={authors[r.authorId]?.avatarUrl} size={36} />
                  <div><p className="text-sm"><span className="font-semibold">{authors[r.authorId]?.name ?? "Member"}</span> <span className="text-sun-400">{"★".repeat(r.rating)}</span><span className="text-navy-200">{"★".repeat(5 - r.rating)}</span> <span className="text-xs text-navy-400">· {timeAgo(r.createdAt)}</span></p><p className="mt-0.5 text-sm text-navy-600">{r.comment}</p></div>
                </li>
              ))}
              {!reviews.data?.length && <li className="text-sm text-navy-500">No reviews yet. Reviews can only be left after a completed exchange.</li>}
            </ul>
          </Card>
        </div>

        <aside className="space-y-6">
          {match && (
            <Card className="p-6">
              <div className="flex items-center gap-4"><ScoreRing score={match.score} size={72} /><div><p className="text-xs font-semibold uppercase tracking-wide text-navy-400">Compatibility</p><p className="font-semibold">{match.headline}</p></div></div>
              <MatchReasons m={match} all />
            </Card>
          )}
          <Card className="p-6">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div><p className="font-display text-2xl font-bold">{p.exchangesCompleted}</p><p className="text-[11px] text-navy-500">exchanges</p></div>
              <div><p className="font-display text-2xl font-bold">{p.hoursTaught}</p><p className="text-[11px] text-navy-500">hrs taught</p></div>
              <div><p className="font-display text-2xl font-bold">{p.hoursLearned}</p><p className="text-[11px] text-navy-500">hrs learned</p></div>
            </div>
          </Card>
          <Card className="p-6">
            <h2 className="flex items-center gap-2 font-sans font-semibold"><Clock className="h-4 w-4 text-mint-500" />Availability</h2>
            <div className="mt-3 flex flex-wrap gap-1.5">{SLOTS.map((s) => <span key={s.value} className={cn("chip", p.availability.includes(s.value) ? "bg-navy-900 text-white" : "bg-navy-50 text-navy-300 line-through")}>{s.label}</span>)}</div>
          </Card>
          <Card className="p-6">
            <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 font-sans font-semibold"><Award className="h-4 w-4 text-mint-500" />Achievements</h2>{p.privacy.showPassportPublicly && <Link href={`/passport?id=${p.id}`} className="text-xs font-semibold text-navy-600 hover:text-mint-600">Skills Passport →</Link>}</div>
            <div className="mt-3 flex flex-wrap gap-2">{badges.length ? badges.map((b) => <span key={b.id} title={b.description} className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r ${b.color} px-3 py-1 text-xs font-semibold text-white`}>{b.emoji} {b.name}</span>) : <p className="text-sm text-navy-500">No achievements yet.</p>}</div>
          </Card>
          {!isMe && <p className="px-2 text-xs text-navy-400">Contact details are never shown publicly. Keep conversations on SkillSwap and meet in public places. <Link href="/safety" className="underline">Safety tips</Link></p>}
        </aside>
      </div>

      {bookOpen && <BookingModal open teacher={p} onClose={() => setBookOpen(false)} initialSkill={match?.theyTeachYou[0]} />}
      <Modal open={msgOpen} onClose={() => setMsgOpen(false)} title={`Message ${p.name.split(" ")[0]}`}>
        <form onSubmit={async (e) => { e.preventDefault(); const ok = await run(() => backend.sendMessage(p.id, msg), "Message sent"); if (ok) { setMsgOpen(false); setMsg(""); router.push("/messages"); } }} className="space-y-3">
          <textarea className="input min-h-32" value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={2000} placeholder={`Hi ${p.name.split(" ")[0]}! I'd love to swap…`} required aria-label="Message" />
          <p className="text-xs text-navy-400">Never share bank details or send money to another member.</p>
          <Button type="submit" loading={busy} className="w-full" disabled={!msg.trim()}>Send</Button>
        </form>
      </Modal>
      <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} subjectId={p.id} name={p.name} />
    </div>
  );
}

export default function ProfilePage() {
  return <Suspense fallback={<Spinner />}><ProfileView /></Suspense>;
}
