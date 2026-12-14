import { describe, expect, it } from "vitest";
import { canInteract } from "@/lib/gender";
import { buildDemoWorld } from "@/lib/backend/demo-data";

const p = (id: string, gender: "male" | "female" | null, sameGenderOnly = false) => ({ id, gender, sameGenderOnly });
const M1 = p("m1", "male"), M2 = p("m2", "male"), F1 = p("f1", "female"), F2r = p("f2", "female", true), U = p("u", null);

describe("same-gender rules", () => {
  it("mandatory mode: same gender only", () => {
    expect(canInteract(M1, M2, 2)).toBe(true);
    expect(canInteract(F1, F2r, 2)).toBe(true);
    expect(canInteract(M1, F1, 2)).toBe(false);
    expect(canInteract(F1, M1, 2)).toBe(false);
  });
  it("mandatory mode: members without a gender and guests see nobody else", () => {
    expect(canInteract(U, M1, 2)).toBe(false);
    expect(canInteract(null, M1, 2)).toBe(false);
    expect(canInteract(U, U, 2)).toBe(true); // yourself
  });
  it("optional mode: respects either member's own choice", () => {
    expect(canInteract(M1, F1, 1)).toBe(true);
    expect(canInteract(M1, F2r, 1)).toBe(false);
    expect(canInteract(F2r, M1, 1)).toBe(false);
    expect(canInteract(F1, F2r, 1)).toBe(true);
    expect(canInteract(null, F2r, 1)).toBe(false);
    expect(canInteract(null, F1, 1)).toBe(true);
  });
  it("off: everyone can connect", () => {
    expect(canInteract(M1, F2r, 0)).toBe(true);
  });
  it("demo activity never crosses genders", () => {
    const w = buildDemoWorld();
    const g = (id: string) => w.profiles.find((x) => x.id === id)!.gender;
    expect(w.profiles.every((x) => x.gender)).toBe(true);
    for (const b of w.bookings) expect(g(b.learnerId)).toBe(g(b.teacherId));
    for (const c of w.conversations) expect(g(c.memberIds[0])).toBe(g(c.memberIds[1]));
    for (const c of w.circles) expect(new Set(c.memberIds.map(g)).size).toBe(1);
  });
});
