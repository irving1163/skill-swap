/**
 * Learning recommendations — RULE-BASED, not AI.
 * Uses simple community statistics ("people who learn X also learn Y"),
 * category affinity, teacher quality and circle availability.
 */
import type { Booking, Circle, Profile } from "./types";
import { categoryOf, levelRank } from "./skills";

export interface SkillSuggestion { skill: string; score: number; reason: string }
export interface TeacherSuggestion { skill: string; teacher: Profile; reason: string }
export interface DemandInsight { skill: string; learners: number }
export interface Recommendations {
  nextSkills: SkillSuggestion[];
  teachers: TeacherSuggestion[];
  circles: { circle: Circle; reason: string }[];
  demand: DemandInsight[];
}

const n = (s: string) => s.trim().toLowerCase();

export function recommend(me: Profile, people: Profile[], circles: Circle[], myBookings: Booking[] = []): Recommendations {
  const others = people.filter((p) => p.id !== me.id && !p.suspended);
  const mine = new Set([...me.learns, ...me.teaches].map((s) => n(s.skill)));
  const learned = new Set(myBookings.filter((b) => b.status === "completed" && b.learnerId === me.id).map((b) => n(b.skill)));

  // 1) Next skills: co-occurrence among members who share a learning goal with me, plus category affinity.
  const tally = new Map<string, { score: number; via: string }>();
  const bump = (skill: string, pts: number, via: string) => {
    if (mine.has(n(skill)) || learned.has(n(skill))) return;
    const t = tally.get(skill) ?? { score: 0, via };
    t.score += pts;
    tally.set(skill, t);
  };
  for (const o of others) {
    const shared = o.learns.find((l) => me.learns.some((m) => n(m.skill) === n(l.skill)));
    if (shared) o.learns.forEach((l) => bump(l.skill, 3, `Members learning ${shared.skill} often learn this too`));
  }
  const myCats = new Set(me.learns.map((l) => categoryOf(l.skill)).filter(Boolean));
  for (const o of others) for (const t of o.teaches) {
    const c = categoryOf(t.skill);
    if (c && myCats.has(c)) bump(t.skill, 1, `Builds on your interest in ${me.learns.find((l) => categoryOf(l.skill) === c)?.skill}`);
  }
  const teachable = new Set(others.flatMap((o) => o.teaches.map((t) => n(t.skill))));
  const nextSkills = [...tally.entries()]
    .filter(([s]) => teachable.has(n(s))) // only suggest skills someone can actually teach
    .sort((a, b) => b[1].score - a[1].score || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([skill, t]) => ({ skill, score: t.score, reason: t.via }));

  // 2) Best teacher for each thing I want to learn.
  const teachers: TeacherSuggestion[] = [];
  for (const want of me.learns) {
    const cands = others
      .map((o) => ({ o, offer: o.teaches.find((t) => n(t.skill) === n(want.skill)) }))
      .filter((x) => x.offer && levelRank(x.offer.level) > levelRank(want.level))
      .map(({ o, offer }) => ({
        o, offer: offer!,
        rank: levelRank(offer!.level) * 2 + o.ratingAvg + (o.languages.some((l) => me.languages.includes(l)) ? 3 : -10) +
          (o.format === "online" || me.format === "online" || n(o.city) === n(me.city) ? 2 : 0),
      }))
      .sort((a, b) => b.rank - a.rank);
    const best = cands[0];
    if (best && best.rank > 0) {
      const bits = [`${best.offer.level} in ${want.skill}`];
      if (best.o.ratingCount) bits.push(`rated ${best.o.ratingAvg.toFixed(1)}★`);
      if (n(best.o.city) === n(me.city) && me.city) bits.push(`also in ${best.o.city}`);
      teachers.push({ skill: want.skill, teacher: best.o, reason: bits.join(" · ") });
    }
  }

  // 3) Circles with space that match what I'm learning.
  const recCircles = circles
    .filter((c) => !c.memberIds.includes(me.id) && c.memberIds.length < c.maxMembers)
    .map((c) => {
      const exact = me.learns.some((l) => n(l.skill) === n(c.skill));
      const cat = myCats.has(c.category);
      const local = c.format === "online" || (c.city && n(c.city) === n(me.city));
      return { c, s: (exact ? 3 : cat ? 1 : 0) + (local ? 1 : 0), exact };
    })
    .filter((x) => x.s >= 2)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .map(({ c, exact }) => ({ circle: c, reason: exact ? `Practise ${c.skill} with ${c.memberIds.length} others` : `Related to what you're learning` }));

  // 4) Demand for what I teach (helps members earn credits).
  const demand = me.teaches
    .map((t) => ({ skill: t.skill, learners: others.filter((o) => o.learns.some((l) => n(l.skill) === n(t.skill))).length }))
    .sort((a, b) => b.learners - a.learners);

  return { nextSkills, teachers, circles: recCircles, demand };
}
