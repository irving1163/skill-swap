/**
 * SkillSwap credit rules — pure functions, no I/O.
 *
 * These rules are mirrored 1:1 by the Postgres functions in
 * supabase/migrations/0001_init.sql, which are the *authoritative*
 * implementation in production. The browser never decides how many credits
 * move; it can only ask the server to perform an action, and the server
 * re-derives every amount from these rules.
 *
 * Credits are a platform currency with no cash value. They cannot be bought,
 * sold or withdrawn.
 */
import type { Booking, CreditTx } from "./types";

export const CREDIT_RULES = {
  /** Credits per hour of teaching. Configurable (platform_settings table in production). */
  ratePerHour: 20,
  /** Gift on sign-up so new members can book their first lesson before they've taught. */
  welcomeBonus: 40,
  /** Monthly bonus for premium members (applied by a scheduled server job — not yet active). */
  premiumMonthlyBonus: 20,
  allowedDurations: [30, 60, 90, 120] as const,
  /** Cancelling with less notice than this counts as a late cancellation. */
  freeCancellationHours: 24,
  /** Share of the session cost a learner forfeits to the teacher on late cancellation. */
  lateCancelFeeShare: 0.25,
  /** After the session ends, parties have this long to confirm or dispute; then it auto-completes if one side confirmed. */
  confirmationWindowHours: 72,
  /** Minimum notice to request a booking. */
  minNoticeHours: 2,
  /** Max sessions booked ahead. */
  maxBookingAheadDays: 90,
} as const;

export type Duration = (typeof CREDIT_RULES.allowedDurations)[number];

export function isAllowedDuration(m: number): m is Duration {
  return (CREDIT_RULES.allowedDurations as readonly number[]).includes(m);
}

/** Cost of a session in credits. Rounded to whole credits. */
export function sessionCost(durationMinutes: number, ratePerHour: number = CREDIT_RULES.ratePerHour): number {
  if (!isAllowedDuration(durationMinutes)) throw new Error("Invalid session length");
  if (!Number.isFinite(ratePerHour) || ratePerHour <= 0) throw new Error("Invalid rate");
  return Math.round((durationMinutes / 60) * ratePerHour);
}

/**
 * Append-only ledger model (every movement is a row; rows are never edited):
 *  - accept:   learner  hold          -cost
 *  - complete: learner  hold_release  +cost, then spend -cost
 *              teacher  earn          +cost
 *  - cancel:   learner  hold_release  +cost  (and late_cancel_fee -fee if late)
 *              teacher  late_cancel_comp +fee (if late)
 * `available` is simply the sum of a member's rows. Held / pending amounts are
 * derived from bookings in the "accepted" state.
 */
export function balanceOf(txs: Pick<CreditTx, "amount" | "status">[]): number {
  return txs.filter((t) => t.status === "completed").reduce((s, t) => s + t.amount, 0);
}

export interface CreditSummary {
  available: number; // spendable now
  held: number; // reserved for your upcoming lessons
  pendingIncoming: number; // you'll earn these when accepted sessions you teach are completed
  earned: number; // lifetime
  spent: number; // lifetime
}

export function summarise(txs: CreditTx[], bookings: Booking[], userId: string): CreditSummary {
  const mine = txs.filter((t) => t.userId === userId && t.status === "completed");
  const sum = (types: CreditTx["type"][]) => mine.filter((t) => types.includes(t.type)).reduce((s, t) => s + t.amount, 0);
  return {
    available: balanceOf(mine),
    held: bookings.filter((b) => b.learnerId === userId && b.status === "accepted").reduce((s, b) => s + b.credits, 0),
    pendingIncoming: bookings.filter((b) => b.teacherId === userId && b.status === "accepted").reduce((s, b) => s + b.credits, 0),
    earned: sum(["earn", "late_cancel_comp"]),
    spent: -sum(["spend", "late_cancel_fee"]),
  };
}

/** Ledger rows produced by an action. Shared by the demo backend; mirrored in SQL. */
export type LedgerRow = Pick<CreditTx, "userId" | "type" | "amount" | "description"> & { bookingId: string };

export function rowsOnAccept(b: Booking): LedgerRow[] {
  return [{ userId: b.learnerId, bookingId: b.id, type: "hold", amount: -b.credits, description: `Reserved for ${b.skill} session` }];
}

export function rowsOnComplete(b: Booking): LedgerRow[] {
  return [
    { userId: b.learnerId, bookingId: b.id, type: "hold_release", amount: b.credits, description: `Reservation converted — ${b.skill}` },
    { userId: b.learnerId, bookingId: b.id, type: "spend", amount: -b.credits, description: `Learned ${b.skill}` },
    { userId: b.teacherId, bookingId: b.id, type: "earn", amount: b.credits, description: `Taught ${b.skill}` },
  ];
}

export function rowsOnCancel(b: Booking, cancelledBy: string, now: Date = new Date()): LedgerRow[] {
  if (b.status !== "accepted") return [];
  const o = cancellationOutcome(b, cancelledBy, now);
  const rows: LedgerRow[] = [{ userId: b.learnerId, bookingId: b.id, type: "hold_release", amount: b.credits, description: `Reservation returned — ${b.skill}` }];
  if (o.fee > 0) {
    rows.push({ userId: b.learnerId, bookingId: b.id, type: "late_cancel_fee", amount: -o.fee, description: "Late cancellation (under 24h)" });
    rows.push({ userId: b.teacherId, bookingId: b.id, type: "late_cancel_comp", amount: o.fee, description: "Compensation for late cancellation" });
  }
  return rows;
}

export type CancelOutcome = {
  late: boolean;
  /** credits returned to the learner */
  refund: number;
  /** credits the learner forfeits to the teacher */
  fee: number;
};

/**
 * Cancellation policy:
 *  - Anyone can cancel free of charge ≥ 24h before the start.
 *  - Learner cancels < 24h before: 25% of the cost goes to the teacher, rest refunded.
 *  - Teacher cancels at any time: learner gets a full refund (teacher reliability is tracked).
 *  - Pending (not yet accepted) requests: no credits are held, so nothing moves.
 */
export function cancellationOutcome(b: Pick<Booking, "status" | "credits" | "startsAt" | "learnerId" | "teacherId">, cancelledBy: string, now: Date = new Date()): CancelOutcome {
  if (b.status !== "accepted") return { late: false, refund: 0, fee: 0 };
  const hoursUntil = (new Date(b.startsAt).getTime() - now.getTime()) / 36e5;
  const late = hoursUntil < CREDIT_RULES.freeCancellationHours;
  if (cancelledBy === b.learnerId && late) {
    const fee = Math.round(b.credits * CREDIT_RULES.lateCancelFeeShare);
    return { late, refund: b.credits - fee, fee };
  }
  return { late, refund: b.credits, fee: 0 };
}

export function canMarkComplete(b: Pick<Booking, "status" | "startsAt">, now: Date = new Date()): boolean {
  return b.status === "accepted" && new Date(b.startsAt).getTime() <= now.getTime();
}

export function validateBookingTime(startsAt: Date, now: Date = new Date()): string | null {
  const h = (startsAt.getTime() - now.getTime()) / 36e5;
  if (Number.isNaN(h)) return "Choose a valid date and time.";
  if (h < CREDIT_RULES.minNoticeHours) return `Sessions need at least ${CREDIT_RULES.minNoticeHours} hours' notice.`;
  if (h > CREDIT_RULES.maxBookingAheadDays * 24) return `You can book up to ${CREDIT_RULES.maxBookingAheadDays} days ahead.`;
  return null;
}

export const TX_LABELS: Record<CreditTx["type"], string> = {
  welcome_bonus: "Welcome bonus",
  hold: "Credits reserved",
  hold_release: "Reservation returned",
  spend: "Session paid",
  earn: "Taught a session",
  late_cancel_fee: "Late-cancellation fee",
  late_cancel_comp: "Late-cancellation compensation",
  admin_adjustment: "Adjustment by moderator",
  premium_bonus: "Premium monthly bonus",
};
