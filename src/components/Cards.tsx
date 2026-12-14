"use client";
import Link from "next/link";
import { Bookmark, MapPin, Globe2, Users } from "lucide-react";
import type { Profile } from "@/lib/types";
import type { MatchResult } from "@/lib/matching";
import { matchTone } from "@/lib/matching";
import { Avatar } from "./Avatar";
import { Badge, DemoTag, Stars, Verified, cn } from "./ui";
import { useApp } from "@/lib/store";
import { isPremium } from "@/lib/premium";
import { Lock } from "lucide-react";

export function locationText(p: Profile) {
  return [p.city, p.country].filter(Boolean).join(", ") || "Location hidden";
}

export function formatLabel(f: Profile["format"]) {
  return f === "online" ? "Online" : f === "in_person" ? "In person" : "Online & in person";
}

export function SkillChips({ skills, tone = "teach", max = 4 }: { skills: { skill: string }[]; tone?: "teach" | "learn"; max?: number }) {
  const shown = skills.slice(0, max);
  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map((s) => (
        <span key={s.skill} className={cn("chip", tone === "teach" ? "bg-mint-50 text-mint-800" : "bg-sky-50 text-sky-800")}>{s.skill}</span>
      ))}
      {skills.length > max && <span className="chip bg-navy-50 text-navy-500">+{skills.length - max}</span>}
      {!skills.length && <span className="text-xs text-navy-400">None listed</span>}
    </div>
  );
}

export function ProfileCard({ p, saved, onSave, score }: { p: Profile; saved?: boolean; onSave?: () => void; score?: number }) {
  return (
    <article className="card group relative flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className="flex items-start gap-3.5">
        <Avatar id={p.id} url={p.avatarUrl} name={p.name} size={56} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate font-sans text-base font-semibold"><Link href={`/profile?id=${p.id}`} className="after:absolute after:inset-0">{p.name}</Link></h3>
            {p.verified && <Verified />}
          </div>
          {p.plan === "premium" && p.headline && <p className="truncate text-xs font-medium text-navy-700">{p.headline}</p>}
          <p className="mt-0.5 flex items-center gap-1 text-xs text-navy-500"><MapPin className="h-3 w-3" aria-hidden />{locationText(p)}</p>
          <div className="mt-1"><Stars value={p.ratingAvg} count={p.ratingCount} /></div>
        </div>
        {onSave && (
          <button onClick={onSave} aria-pressed={saved} aria-label={saved ? "Remove from saved" : "Save profile"} className="relative z-10 rounded-full p-2 text-navy-400 hover:bg-navy-50 hover:text-navy-900">
            <Bookmark className={cn("h-4 w-4", saved && "fill-navy-900 text-navy-900")} />
          </button>
        )}
      </div>
      <div className="mt-4 space-y-2.5">
        <div><p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-navy-400">Teaches</p><SkillChips skills={p.teaches} max={3} /></div>
        <div><p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-navy-400">Wants to learn</p><SkillChips skills={p.learns} tone="learn" max={3} /></div>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4 text-xs text-navy-500">
        <span className="inline-flex items-center gap-1"><Globe2 className="h-3.5 w-3.5" />{formatLabel(p.format)}</span>
        <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{p.exchangesCompleted} exchanges</span>
        {score !== undefined && <span className={cn("chip ml-auto", matchTone(score).cls)}>{score}% match</span>}
        {p.isDemo && score === undefined && <DemoTag className="ml-auto" />}
      </div>
    </article>
  );
}

export function ScoreRing({ score, size = 64 }: { score: number; size?: number }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }} aria-label={`${score}% compatibility`}>
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90">
        <circle cx="32" cy="32" r={r} stroke="#EEF2F8" strokeWidth="6" fill="none" />
        <circle cx="32" cy="32" r={r} stroke={score >= 85 ? "#1FC99A" : score >= 70 ? "#38BDF8" : "#FFC94A"} strokeWidth="6" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <span className="font-display text-lg font-bold">{score}<span className="text-xs">%</span></span>
    </div>
  );
}

export function MatchCard({ m, onBook, compact }: { m: MatchResult; onBook?: () => void; compact?: boolean }) {
  const p = m.profile;
  const tone = matchTone(m.score);
  return (
    <article className="card relative overflow-hidden p-5">
      {m.mutual && <div className="absolute right-0 top-0 rounded-bl-2xl bg-mint-400 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-navy-950">Perfect swap</div>}
      <div className="flex items-center gap-4">
        <ScoreRing score={m.score} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Avatar id={p.id} url={p.avatarUrl} name={p.name} size={28} />
            <Link href={`/profile?id=${p.id}`} className="truncate font-semibold hover:underline">{p.name}</Link>
            {p.verified && <Verified />}
          </div>
          <p className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold", tone.cls)}>{tone.label}</p>
          <p className="mt-1 text-sm font-medium text-navy-800">{m.score}% Match – {m.headline}</p>
        </div>
      </div>
      {!compact && (
        <>
          <MatchReasons m={m} />
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/profile?id=${p.id}`} className="inline-flex h-9 items-center rounded-full border border-navy-200 px-4 text-sm font-semibold hover:bg-navy-50">View profile</Link>
            {onBook && m.theyTeachYou.length > 0 && <button onClick={onBook} className="inline-flex h-9 items-center rounded-full bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800">Request exchange</button>}
            {p.isDemo && <DemoTag className="self-center" />}
          </div>
        </>
      )}
    </article>
  );
}

/** Full "why you match" breakdown — Premium. Free members see the score and headline only. */
export function MatchReasons({ m, all }: { m: MatchResult; all?: boolean }) {
  const { me } = useApp();
  if (!isPremium(me)) {
    return (
      <Link href="/pricing" className="group mt-4 block rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 p-3 text-sm">
        <div aria-hidden className="space-y-1.5 blur-[3px] select-none">
          <div className="h-2.5 w-4/5 rounded bg-navy-200" /><div className="h-2.5 w-3/5 rounded bg-navy-200" /><div className="h-2.5 w-2/3 rounded bg-navy-200" />
        </div>
        <p className="mt-2 flex items-center gap-1.5 font-semibold text-amber-900"><Lock className="h-3.5 w-3.5" />See exactly why you match with Premium</p>
      </Link>
    );
  }
  const n = all ? undefined : 4;
  return (
    <ul className="mt-4 space-y-1.5 text-sm text-navy-600">
      {m.reasons.slice(0, n).map((r) => <li key={r} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-mint-400" />{r}</li>)}
      {m.cautions.slice(0, all ? undefined : 1).map((r) => <li key={r} className="flex gap-2 text-amber-700"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />{r}</li>)}
    </ul>
  );
}

export { Badge };
