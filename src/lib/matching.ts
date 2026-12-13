/**
 * SkillSwap matching engine (rule-based, deterministic, explainable).
 *
 * There is NO AI in this file. It is designed so an AI model can be added
 * later: implement the `MatchScorer` interface (e.g. an embedding-based scorer
 * that understands "Figma" ≈ "UI Design") and blend it with `ruleBasedScorer`.
 */
import type { Profile, Slot } from "./types";
import { categoryOf, levelRank } from "./skills";

export interface MatchBreakdown {
  skills: number; // 0..50 — what you can teach each other
  level: number; // 0..10 — teacher is ahead of the learner
  format: number; // 0..10 — online / in-person compatible
  location: number; // 0..10
  availability: number; // 0..10
  language: number; // 0..10
}

export interface MatchResult {
  profile: Profile;
  score: number; // 0..100
  mutual: boolean;
  theyTeachYou: string[]; // skills they teach that you want
  youTeachThem: string[]; // skills you teach that they want
  sharedLanguages: string[];
  sharedSlots: Slot[];
  headline: string;
  reasons: string[];
  cautions: string[];
  breakdown: MatchBreakdown;
}

export interface MatchScorer {
  score(me: Profile, other: Profile): MatchResult | null;
}

const norm = (s: string) => s.trim().toLowerCase();
const MAX = { skills: 50, level: 10, format: 10, location: 10, availability: 10, language: 10 };
const TOTAL = Object.values(MAX).reduce((a, b) => a + b, 0);

function directional(teacher: Profile, learner: Profile) {
  const exact: string[] = [];
  const related: string[] = [];
  let levelPts = 0;
  for (const want of learner.learns) {
    const offer = teacher.teaches.find((t) => norm(t.skill) === norm(want.skill));
    if (offer) {
      exact.push(offer.skill);
      // Teacher should be ahead of the learner. Bigger gap (up to 2 levels) = better fit.
      const gap = levelRank(offer.level) - levelRank(want.level);
      levelPts = Math.max(levelPts, gap >= 2 ? 10 : gap === 1 ? 8 : gap === 0 ? 3 : 0);
      continue;
    }
    const cat = categoryOf(want.skill);
    const rel = cat ? teacher.teaches.find((t) => categoryOf(t.skill) === cat) : undefined;
    if (rel) related.push(rel.skill);
  }
  return { exact, related: [...new Set(related)].filter((r) => !exact.includes(r)), levelPts };
}

function formatScore(a: Profile, b: Profile): { pts: number; ok: boolean; mode: "online" | "in_person" | "either" } {
  if (a.format === "both" && b.format === "both") return { pts: 10, ok: true, mode: "either" };
  if (a.format === "both" || b.format === "both" || a.format === b.format) {
    const mode = a.format === "both" ? b.format : a.format;
    return { pts: 10, ok: true, mode: mode === "both" ? "either" : mode };
  }
  return { pts: 0, ok: false, mode: "either" };
}

function locationScore(a: Profile, b: Profile, mode: "online" | "in_person" | "either"): number {
  const sameCity = a.city && b.city && norm(a.city) === norm(b.city) && norm(a.country) === norm(b.country);
  const sameCountry = a.country && b.country && norm(a.country) === norm(b.country);
  if (mode === "online") return 10; // distance doesn't matter
  if (sameCity) return 10;
  if (mode === "either") return sameCountry ? 8 : 7; // can still meet online
  return sameCountry ? 4 : 0; // in-person only and far away
}

export const ruleBasedScorer: MatchScorer = {
  score(me, other) {
    if (me.id === other.id || other.suspended) return null;

    const toMe = directional(other, me); // they teach me
    const toThem = directional(me, other); // I teach them
    const mutual = toMe.exact.length > 0 && toThem.exact.length > 0;

    // Skills (50): 25 per direction for an exact match, 10 for a related skill in the same category
    const dirPts = (d: ReturnType<typeof directional>) => (d.exact.length ? 25 : d.related.length ? 10 : 0);
    const skills = dirPts(toMe) + dirPts(toThem);
    if (skills === 0) return null; // nothing to exchange — not a match

    const level = Math.max(toMe.levelPts, toThem.levelPts);
    const fmt = formatScore(me, other);
    const location = fmt.ok ? locationScore(me, other, fmt.mode) : 0;
    const sharedSlots = me.availability.filter((s) => other.availability.includes(s));
    const union = new Set([...me.availability, ...other.availability]).size || 1;
    const availability = sharedSlots.length ? Math.round(4 + 6 * (sharedSlots.length / union)) : 0;
    const sharedLanguages = me.languages.filter((l) => other.languages.map(norm).includes(norm(l)));
    const language = sharedLanguages.length ? 10 : 0;

    const breakdown: MatchBreakdown = { skills, level, format: fmt.pts, location, availability, language };
    let raw = Object.values(breakdown).reduce((a, b) => a + b, 0);
    // Without a shared language a lesson is impractical — cap the score.
    if (!sharedLanguages.length) raw = Math.min(raw, TOTAL * 0.4);
    const score = Math.round((raw / TOTAL) * 100);

    const reasons: string[] = [];
    const cautions: string[] = [];
    if (mutual) reasons.push(`They can teach you ${toMe.exact.join(", ")} and want to learn ${toThem.exact.join(", ")} from you.`);
    else if (toMe.exact.length) reasons.push(`They teach ${toMe.exact.join(", ")}, which you want to learn.`);
    else if (toThem.exact.length) reasons.push(`They want to learn ${toThem.exact.join(", ")}, which you teach.`);
    if (!toMe.exact.length && toMe.related.length) reasons.push(`They teach related skills: ${toMe.related.join(", ")}.`);
    if (!toThem.exact.length && toThem.related.length) reasons.push(`You teach something related to what they want (${toThem.related.join(", ")}).`);
    if (level >= 8) reasons.push("Their experience is a good step ahead of yours.");
    if (fmt.ok) reasons.push(fmt.mode === "online" ? "You both like online sessions." : fmt.mode === "in_person" ? "You both prefer meeting in person." : "Flexible on online or in-person.");
    else cautions.push("Different preferences for online vs in-person.");
    if (fmt.mode !== "online" && location >= 10) reasons.push(`You're both in ${other.city}.`);
    if (sharedSlots.length) reasons.push(`${sharedSlots.length} overlapping availability slot${sharedSlots.length > 1 ? "s" : ""}.`);
    else cautions.push("No overlapping availability yet.");
    if (sharedLanguages.length) reasons.push(`You both speak ${sharedLanguages.slice(0, 2).join(" and ")}.`);
    else cautions.push("No shared language listed.");

    const headline = mutual
      ? "You can teach each other exactly what you want to learn."
      : toMe.exact.length
        ? `A great ${toMe.exact[0]} teacher for you — pay with credits.`
        : toThem.exact.length
          ? `They want to learn ${toThem.exact[0]} — teach them to earn credits.`
          : "You share interests in the same skill areas.";

    return {
      profile: other, score, mutual,
      theyTeachYou: toMe.exact, youTeachThem: toThem.exact,
      sharedLanguages, sharedSlots, headline, reasons, cautions, breakdown,
    };
  },
};

export interface MatchOptions {
  scorer?: MatchScorer;
  excludeIds?: string[]; // blocked users etc.
  minScore?: number;
  limit?: number;
  premiumBoost?: boolean; // priority visibility for premium members (tie-breaker only)
}

export function findMatches(me: Profile, others: Profile[], opts: MatchOptions = {}): MatchResult[] {
  const scorer = opts.scorer ?? ruleBasedScorer;
  const exclude = new Set(opts.excludeIds ?? []);
  const results = others
    .filter((o) => !exclude.has(o.id))
    .map((o) => scorer.score(me, o))
    .filter((r): r is MatchResult => !!r && r.score >= (opts.minScore ?? 0));
  results.sort((a, b) =>
    b.score - a.score ||
    Number(b.mutual) - Number(a.mutual) ||
    (opts.premiumBoost !== false ? Number(b.profile.plan === "premium") - Number(a.profile.plan === "premium") : 0) ||
    b.profile.ratingAvg - a.profile.ratingAvg,
  );
  return opts.limit ? results.slice(0, opts.limit) : results;
}

export function matchTone(score: number) {
  if (score >= 85) return { label: "Excellent match", cls: "bg-mint-100 text-mint-800" };
  if (score >= 70) return { label: "Strong match", cls: "bg-sky-100 text-sky-800" };
  if (score >= 50) return { label: "Good match", cls: "bg-amber-100 text-amber-800" };
  return { label: "Possible match", cls: "bg-navy-50 text-navy-600" };
}
