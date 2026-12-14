/** Learning analytics derived from a member's own bookings and ledger. Pure functions. */
import type { Booking, CreditTx } from "./types";

export interface MonthPoint { key: string; label: string; taught: number; learned: number }

export function monthlyHours(bookings: Booking[], userId: string, months = 6, now = new Date()): MonthPoint[] {
  const out: MonthPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString("en-GB", { month: "short" }), taught: 0, learned: 0 });
  }
  for (const b of bookings) {
    if (b.status !== "completed") continue;
    const d = new Date(b.startsAt);
    const pt = out.find((p) => p.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (!pt) continue;
    const h = b.durationMinutes / 60;
    if (b.teacherId === userId) pt.taught += h;
    if (b.learnerId === userId) pt.learned += h;
  }
  return out.map((p) => ({ ...p, taught: Math.round(p.taught * 10) / 10, learned: Math.round(p.learned * 10) / 10 }));
}

export function skillBreakdown(bookings: Booking[], userId: string) {
  const m = new Map<string, { taught: number; learned: number }>();
  for (const b of bookings) {
    if (b.status !== "completed") continue;
    const e = m.get(b.skill) ?? { taught: 0, learned: 0 };
    if (b.teacherId === userId) e.taught += b.durationMinutes / 60;
    if (b.learnerId === userId) e.learned += b.durationMinutes / 60;
    m.set(b.skill, e);
  }
  return [...m.entries()].map(([skill, v]) => ({ skill, ...v, total: v.taught + v.learned })).sort((a, b) => b.total - a.total);
}

/** Consecutive weeks (ending this week or last) with at least one completed session. */
export function weekStreak(bookings: Booking[], userId: string, now = new Date()): number {
  const week = (d: Date) => Math.floor((d.getTime() - new Date(2020, 0, 6).getTime()) / (7 * 864e5)); // Monday-based
  const weeks = new Set(bookings.filter((b) => b.status === "completed" && (b.teacherId === userId || b.learnerId === userId)).map((b) => week(new Date(b.startsAt))));
  let w = week(now);
  if (!weeks.has(w)) w -= 1;
  let streak = 0;
  while (weeks.has(w)) { streak++; w--; }
  return streak;
}

export function reliability(bookings: Booking[], userId: string) {
  const mine = bookings.filter((b) => b.learnerId === userId || b.teacherId === userId);
  const done = mine.filter((b) => b.status === "completed").length;
  const cancelledByMe = mine.filter((b) => b.status === "cancelled" && b.cancelledBy === userId).length;
  const total = done + cancelledByMe;
  return { done, cancelledByMe, rate: total ? Math.round((done / total) * 100) : 100 };
}

export function creditFlow(txs: CreditTx[], months = 6, now = new Date()) {
  const pts = Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString("en-GB", { month: "short" }), in: 0, out: 0 };
  });
  for (const t of txs) {
    if (t.type === "hold" || t.type === "hold_release") continue; // reservations net out
    const d = new Date(t.createdAt);
    const p = pts.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (!p) continue;
    if (t.amount > 0) p.in += t.amount; else p.out -= t.amount;
  }
  return pts;
}
