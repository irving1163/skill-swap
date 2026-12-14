import { describe, expect, it } from "vitest";
import { recommend } from "@/lib/recommendations";
import { monthlyHours, reliability, weekStreak, creditFlow } from "@/lib/analytics";
import { buildDemoWorld } from "@/lib/backend/demo-data";
import { coverClass, validLink } from "@/lib/premium";

const w = buildDemoWorld();
const amira = w.profiles.find((p) => p.id === "demo-amira")!;

describe("recommendations (rule-based)", () => {
  const r = recommend(amira, w.profiles, w.circles, w.bookings);
  it("suggests a qualified teacher for each goal", () => {
    const design = r.teachers.find((t) => t.skill === "Graphic Design");
    expect(design?.teacher.id).toBe("demo-leo");
  });
  it("never suggests skills she already has or that nobody teaches", () => {
    const mine = [...amira.teaches, ...amira.learns].map((s) => s.skill);
    for (const s of r.nextSkills) {
      expect(mine).not.toContain(s.skill);
      expect(w.profiles.some((p) => p.teaches.some((t) => t.skill === s.skill))).toBe(true);
    }
    expect(r.nextSkills.length).toBeGreaterThan(0);
  });
  it("reports demand for what she teaches", () => {
    expect(r.demand.find((d) => d.skill === "Arabic")!.learners).toBeGreaterThanOrEqual(2); // Leo, Nadia
  });
  it("excludes full circles and circles she's in", () => {
    for (const c of r.circles) { expect(c.circle.memberIds).not.toContain(amira.id); expect(c.circle.memberIds.length).toBeLessThan(c.circle.maxMembers); }
  });
});

describe("analytics", () => {
  it("sums monthly hours by role", () => {
    const pts = monthlyHours(w.bookings, "demo-amira");
    const taught = pts.reduce((s, p) => s + p.taught, 0), learned = pts.reduce((s, p) => s + p.learned, 0);
    expect(taught).toBe(4); // 2x1h Arabic + 2h cooking
    expect(learned).toBe(1);
  });
  it("computes reliability and streak sanely", () => {
    expect(reliability(w.bookings, "demo-amira").rate).toBe(100);
    expect(weekStreak(w.bookings, "demo-amira")).toBeGreaterThanOrEqual(0);
  });
  it("excludes reservations from credit flow", () => {
    const f = creditFlow(w.txs.filter((t) => t.userId === "demo-amira"));
    const total = f.reduce((s, p) => s + p.in - p.out, 0);
    expect(total).toBe(40 + 80 - 20); // welcome + earned - spent
  });
});

describe("premium helpers", () => {
  it("validates links and only themes premium covers", () => {
    expect(validLink("https://example.com")).toBe(true);
    expect(validLink("javascript:alert(1)")).toBe(false);
    expect(coverClass({ ...amira, plan: "free", coverTheme: "sunset" })).toBe("bg-navy-900");
    expect(coverClass({ ...amira, plan: "premium", coverTheme: "sunset" })).toContain("coral");
  });
});
