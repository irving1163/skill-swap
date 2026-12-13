import type { Booking, Profile } from "./types";

export interface Badge {
  id: string;
  name: string;
  description: string;
  emoji: string;
  color: string; // gradient classes
  earned: boolean;
  progress?: { current: number; target: number };
}

/** Achievements are platform records — not accredited qualifications. */
export function computeBadges(p: Profile, bookings: Booking[]): Badge[] {
  const done = bookings.filter((b) => b.status === "completed");
  const taught = done.filter((b) => b.teacherId === p.id);
  const learned = done.filter((b) => b.learnerId === p.id);
  const skillsLearned = new Set(learned.map((b) => b.skill)).size;
  const skillsTaught = new Set(taught.map((b) => b.skill)).size;
  const partners = new Set(done.map((b) => (b.teacherId === p.id ? b.learnerId : b.teacherId))).size;
  const mk = (id: string, name: string, description: string, emoji: string, color: string, current: number, target: number): Badge => ({
    id, name, description, emoji, color, earned: current >= target, progress: { current: Math.min(current, target), target },
  });
  return [
    mk("profile", "Ready to Swap", "Completed your profile and onboarding", "🚀", "from-sky-400 to-indigo-500", p.onboarded ? 1 : 0, 1),
    mk("first-lesson", "First Lesson", "Completed your first learning session", "🌱", "from-mint-300 to-mint-600", learned.length, 1),
    mk("first-teach", "First Class", "Taught your first session", "🎓", "from-amber-300 to-orange-500", taught.length, 1),
    mk("mentor", "Mentor", "Taught 10 sessions", "🏅", "from-yellow-300 to-amber-600", taught.length, 10),
    mk("polymath", "Polymath", "Learned 3 different skills", "🧠", "from-fuchsia-400 to-violet-600", skillsLearned, 3),
    mk("versatile", "Versatile Teacher", "Taught 3 different skills", "🧩", "from-rose-400 to-pink-600", skillsTaught, 3),
    mk("connector", "Connector", "Exchanged with 5 different members", "🤝", "from-teal-300 to-cyan-600", partners, 5),
    mk("star", "Five-Star", "Average rating of 4.8+ from at least 5 reviews", "⭐", "from-yellow-200 to-yellow-500", p.ratingCount >= 5 && p.ratingAvg >= 4.8 ? 1 : 0, 1),
    mk("verified", "Verified Member", "Verified identity", "✅", "from-emerald-300 to-emerald-600", p.verified ? 1 : 0, 1),
  ];
}
