import { describe, expect, it } from "vitest";
import { findMatches, ruleBasedScorer } from "@/lib/matching";
import { DEMO_PROFILES } from "@/lib/backend/demo-data";
import type { Profile } from "@/lib/types";

const base = DEMO_PROFILES[0];
const mk = (o: Partial<Profile>): Profile => ({ ...base, id: Math.random().toString(36), suspended: false, ...o });

const A = mk({ id: "A", city: "London", country: "UK", teaches: [{ skill: "Arabic", level: "expert" }], learns: [{ skill: "Graphic Design", level: "beginner" }], format: "both", availability: ["weekday_evenings"], languages: ["English", "Arabic"] });
const B = mk({ id: "B", city: "London", country: "UK", teaches: [{ skill: "Graphic Design", level: "expert" }], learns: [{ skill: "Arabic", level: "beginner" }], format: "both", availability: ["weekday_evenings"], languages: ["English"] });

describe("matching", () => {
  it("recognises the Arabic ⇄ Graphic Design perfect swap with a high score", () => {
    const r = ruleBasedScorer.score(A, B)!;
    expect(r.mutual).toBe(true);
    expect(r.theyTeachYou).toEqual(["Graphic Design"]);
    expect(r.youTeachThem).toEqual(["Arabic"]);
    expect(r.score).toBeGreaterThanOrEqual(95);
    expect(r.headline).toBe("You can teach each other exactly what you want to learn.");
  });

  it("is symmetric for a mutual swap", () => {
    expect(ruleBasedScorer.score(B, A)!.score).toBe(ruleBasedScorer.score(A, B)!.score);
  });

  it("returns null when there is nothing to exchange", () => {
    const C = mk({ teaches: [{ skill: "Yoga", level: "expert" }], learns: [{ skill: "Baking", level: "beginner" }] });
    expect(ruleBasedScorer.score(A, C)).toBeNull();
  });

  it("scores one-directional matches lower than mutual ones", () => {
    const oneWay = mk({ teaches: [{ skill: "Graphic Design", level: "expert" }], learns: [{ skill: "Yoga", level: "beginner" }], city: "London", country: "UK", availability: ["weekday_evenings"], languages: ["English"] });
    const r = ruleBasedScorer.score(A, oneWay)!;
    expect(r.mutual).toBe(false);
    expect(r.score).toBeLessThan(ruleBasedScorer.score(A, B)!.score);
  });

  it("caps the score at 40% without a shared language", () => {
    const r = ruleBasedScorer.score(A, { ...B, languages: ["Japanese"] })!;
    expect(r.score).toBeLessThanOrEqual(40);
    expect(r.cautions).toContain("No shared language listed.");
  });

  it("penalises incompatible formats and far-away in-person-only members", () => {
    const online = { ...A, format: "online" as const };
    const inPersonFar = { ...B, format: "in_person" as const, city: "Glasgow" };
    const r = ruleBasedScorer.score(online, inPersonFar)!;
    expect(r.breakdown.format).toBe(0);
    expect(r.breakdown.location).toBe(0);
  });

  it("gives partial credit for related skills in the same category", () => {
    const figma = { ...B, teaches: [{ skill: "Figma", level: "expert" as const }] };
    const r = ruleBasedScorer.score(A, figma)!;
    expect(r.theyTeachYou).toEqual([]);
    expect(r.breakdown.skills).toBe(35); // 25 (they want Arabic) + 10 (related design skill)
  });

  it("excludes blocked and suspended members, and sorts by score", () => {
    const sus = { ...B, id: "S", suspended: true };
    const res = findMatches(A, [B, sus, A], { excludeIds: [] });
    expect(res.map((r) => r.profile.id)).toEqual(["B"]);
    expect(findMatches(A, [B], { excludeIds: ["B"] })).toHaveLength(0);
  });

  it("finds a same-gender perfect swap for the demo accounts", () => {
    const amira = DEMO_PROFILES.find((p) => p.id === "demo-amira")!;
    const women = DEMO_PROFILES.filter((p) => p.gender === "female");
    expect(findMatches(amira, women)[0].profile.id).toBe("demo-nadia");
    expect(findMatches(amira, women)[0].mutual).toBe(true);
    const leo = DEMO_PROFILES.find((p) => p.id === "demo-leo")!;
    const men = DEMO_PROFILES.filter((p) => p.gender === "male");
    expect(findMatches(leo, men)[0].profile.id).toBe("demo-kwame");
    expect(findMatches(leo, men)[0].mutual).toBe(true);
  });

  it("keeps every score within 0..100", () => {
    for (const a of DEMO_PROFILES) for (const b of DEMO_PROFILES) {
      const r = ruleBasedScorer.score(a, b);
      if (r) { expect(r.score).toBeGreaterThanOrEqual(0); expect(r.score).toBeLessThanOrEqual(100); }
    }
  });
});
