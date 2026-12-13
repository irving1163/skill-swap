import { describe, expect, it } from "vitest";
import { CREDIT_RULES, balanceOf, cancellationOutcome, rowsOnAccept, rowsOnCancel, rowsOnComplete, sessionCost, summarise, validateBookingTime } from "@/lib/credits";
import { buildDemoWorld } from "@/lib/backend/demo-data";
import type { Booking, CreditTx } from "@/lib/types";

const now = new Date("2026-06-01T12:00:00Z");
const booking = (o: Partial<Booking> = {}): Booking => ({
  id: "b", learnerId: "L", teacherId: "T", skill: "Arabic", startsAt: "2026-06-05T12:00:00Z", durationMinutes: 60, format: "online",
  status: "accepted", credits: 20, learnerConfirmed: false, teacherConfirmed: false, createdAt: now.toISOString(), ...o,
});
const toTx = (rows: ReturnType<typeof rowsOnAccept>): CreditTx[] => rows.map((r, i) => ({ ...r, id: String(i), status: "completed", createdAt: now.toISOString() }));
const bal = (txs: CreditTx[], u: string) => balanceOf(txs.filter((t) => t.userId === u));

describe("credit rules", () => {
  it("prices sessions pro-rata at 20 credits per hour", () => {
    expect(sessionCost(60)).toBe(20);
    expect(sessionCost(30)).toBe(10);
    expect(sessionCost(90)).toBe(30);
    expect(sessionCost(120)).toBe(40);
    expect(sessionCost(60, 30)).toBe(30); // configurable rate
  });
  it("rejects invalid durations and rates", () => {
    expect(() => sessionCost(45)).toThrow();
    expect(() => sessionCost(60, 0)).toThrow();
  });
  it("holds on accept, then transfers exactly once on completion", () => {
    const b = booking();
    const start: CreditTx[] = [{ id: "w1", userId: "L", type: "welcome_bonus", amount: 40, status: "completed", description: "", createdAt: "" }];
    const afterAccept = [...start, ...toTx(rowsOnAccept(b))];
    expect(bal(afterAccept, "L")).toBe(20);
    expect(bal(afterAccept, "T")).toBe(0);
    const afterDone = [...afterAccept, ...toTx(rowsOnComplete(b))];
    expect(bal(afterDone, "L")).toBe(20);
    expect(bal(afterDone, "T")).toBe(20);
    // conservation: credits are moved, never created
    expect(balanceOf(afterDone)).toBe(40);
  });
  it("refunds in full when cancelled 24h+ ahead", () => {
    const b = booking();
    expect(cancellationOutcome(b, "L", now)).toEqual({ late: false, refund: 20, fee: 0 });
    const txs = [...toTx(rowsOnAccept(b)), ...toTx(rowsOnCancel(b, "L", now))];
    expect(bal(txs, "L")).toBe(0);
    expect(bal(txs, "T")).toBe(0);
  });
  it("charges a 25% late fee when the learner cancels inside 24h", () => {
    const b = booking({ startsAt: "2026-06-01T20:00:00Z" });
    expect(cancellationOutcome(b, "L", now)).toEqual({ late: true, refund: 15, fee: 5 });
    const txs = [...toTx(rowsOnAccept(b)), ...toTx(rowsOnCancel(b, "L", now))];
    expect(bal(txs, "L")).toBe(-5);
    expect(bal(txs, "T")).toBe(5);
    expect(balanceOf(txs)).toBe(0);
  });
  it("always fully refunds the learner when the teacher cancels late", () => {
    const b = booking({ startsAt: "2026-06-01T20:00:00Z" });
    expect(cancellationOutcome(b, "T", now)).toEqual({ late: true, refund: 20, fee: 0 });
  });
  it("moves nothing when a pending request is withdrawn", () => {
    expect(rowsOnCancel(booking({ status: "pending" }), "L", now)).toEqual([]);
  });
  it("validates booking notice windows", () => {
    expect(validateBookingTime(new Date("2026-06-01T13:00:00Z"), now)).toMatch(/notice/);
    expect(validateBookingTime(new Date("2026-06-03T13:00:00Z"), now)).toBeNull();
    expect(validateBookingTime(new Date("2026-12-01T13:00:00Z"), now)).toMatch(/90 days/);
  });
  it("summarises balances consistently for the demo world", () => {
    const w = buildDemoWorld();
    const total = balanceOf(w.txs);
    expect(total).toBe(w.profiles.length * CREDIT_RULES.welcomeBonus - w.bookings.filter((b) => b.status === "accepted").reduce((s, b) => s + b.credits, 0));
    const amira = summarise(w.txs, w.bookings, "demo-amira");
    expect(amira.available).toBe(40 + 20 + 20 + 40 - 20); // welcome + 2x Arabic taught + cooking taught (120 min) - design learned
    expect(amira.earned).toBe(80);
    expect(amira.spent).toBe(20);
  });
});
