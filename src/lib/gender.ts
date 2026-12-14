import type { Profile } from "./types";

/** 0 = off, 1 = each member chooses, 2 = same gender only for everyone. Mirrors public.can_interact() in SQL. */
export type GenderMode = 0 | 1 | 2;
export const DEFAULT_GENDER_MODE: GenderMode = 2;

export const GENDER_MODES: { value: GenderMode; label: string; desc: string }[] = [
  { value: 2, label: "Same gender only (everyone)", desc: "Members only see, message, book and join circles with members of their own gender." },
  { value: 1, label: "Each member chooses", desc: "Members can switch on “same gender only” in their privacy settings." },
  { value: 0, label: "Off", desc: "Everyone can connect with everyone." },
];

type G = Pick<Profile, "id" | "gender" | "sameGenderOnly"> | null | undefined;

export function canInteract(a: G, b: G, mode: GenderMode): boolean {
  if (!b) return false;
  if (mode === 0) return true;
  if (a && a.id === b.id) return true;
  if (!a) return mode === 1 && !b.sameGenderOnly; // signed-out visitors
  if (mode === 2 || a.sameGenderOnly || b.sameGenderOnly) return !!a.gender && a.gender === b.gender;
  return true;
}
