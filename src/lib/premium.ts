import type { CoverTheme, Profile } from "./types";

/** Single source of truth for Premium checks in the UI. The database enforces the same rules. */
export const isPremium = (p?: Profile | null) => p?.plan === "premium";

export const PREMIUM_FEATURES = {
  advancedFilters: "Advanced search filters",
  matchReasons: "Full match explanations",
  analytics: "Detailed learning analytics",
  customisation: "Profile customisation",
  recommendations: "Learning recommendations",
} as const;
export type PremiumFeature = keyof typeof PREMIUM_FEATURES;

export const COVER_THEMES: { value: CoverTheme; label: string; cls: string }[] = [
  { value: "navy", label: "Midnight", cls: "bg-navy-900" },
  { value: "mint", label: "Mint", cls: "bg-gradient-to-br from-mint-400 to-teal-700" },
  { value: "sunset", label: "Sunset", cls: "bg-gradient-to-br from-coral-400 via-rose-500 to-amber-400" },
  { value: "ocean", label: "Ocean", cls: "bg-gradient-to-br from-sky-400 to-indigo-700" },
  { value: "violet", label: "Violet", cls: "bg-gradient-to-br from-violet-500 to-fuchsia-600" },
  { value: "forest", label: "Forest", cls: "bg-gradient-to-br from-emerald-600 to-lime-500" },
];
export const coverClass = (p: Profile) =>
  (isPremium(p) && COVER_THEMES.find((t) => t.value === p.coverTheme)?.cls) || "bg-navy-900";

export const MAX_LINKS = 3;
export function validLink(url: string) {
  try { const u = new URL(url); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; }
}
