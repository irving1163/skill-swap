/**
 * Demonstration accounts and activity. These are NOT real people. Every demo
 * profile carries `isDemo: true` and is labelled in the UI.
 */
import type { Booking, Circle, Conversation, CreditTx, Message, Profile, Review } from "../types";
import { CREDIT_RULES, rowsOnAccept, rowsOnComplete } from "../credits";

const DEFAULT_PRIVACY = { showLocation: "city", showProfileToGuests: true, showPassportPublicly: true, allowMessagesFrom: "everyone" } as const;

type Seed = Omit<Profile, "privacy" | "isDemo" | "createdAt" | "role" | "plan" | "suspended" | "onboarded" | "ratingAvg" | "ratingCount" | "exchangesCompleted" | "hoursTaught" | "hoursLearned"> & Partial<Profile>;

const seeds: Seed[] = [
  { id: "demo-amira", gender: "female", name: "Amira Haddad", city: "London", country: "United Kingdom", bio: "Arabic teacher by day, aspiring brand designer by night. I love helping people get comfortable speaking Levantine and Modern Standard Arabic.", teaches: [{ skill: "Arabic", level: "expert" }, { skill: "Middle Eastern Cooking", level: "advanced" }], learns: [{ skill: "Graphic Design", level: "beginner" }, { skill: "Figma", level: "beginner" }], format: "both", availability: ["weekday_evenings", "weekend_mornings", "weekend_afternoons"], languages: ["Arabic", "English", "French"], verified: true },
  { id: "demo-leo", gender: "male", name: "Leo Brennan", city: "London", country: "United Kingdom", bio: "Freelance graphic designer (8 years). I want to learn to code so I can build my own portfolio site — and finally learn guitar.", teaches: [{ skill: "Graphic Design", level: "expert" }, { skill: "Branding", level: "advanced" }, { skill: "Figma", level: "advanced" }], learns: [{ skill: "Python", level: "beginner" }, { skill: "Guitar", level: "beginner" }], format: "both", availability: ["weekday_evenings", "weekend_mornings"], languages: ["English"], verified: true, plan: "premium" },
  { id: "demo-sofia", gender: "female", name: "Sofía Martínez", city: "Manchester", country: "United Kingdom", bio: "Spanish native from Valencia. Product marketer. Trying to finally learn to code so I can build my own side projects.", teaches: [{ skill: "Spanish", level: "expert" }, { skill: "Social Media Marketing", level: "advanced" }], learns: [{ skill: "Python", level: "beginner" }, { skill: "Photography", level: "intermediate" }], format: "online", availability: ["weekday_evenings", "weekend_afternoons"], languages: ["Spanish", "English"], verified: true },
  { id: "demo-kwame", gender: "male", name: "Kwame Mensah", city: "Birmingham", country: "United Kingdom", bio: "Backend developer who wants to get on stage — and design my own app icons. I'll happily teach Python or SQL in exchange.", teaches: [{ skill: "Python", level: "expert" }, { skill: "SQL", level: "advanced" }, { skill: "Data Analysis", level: "advanced" }], learns: [{ skill: "Public Speaking", level: "beginner" }, { skill: "Graphic Design", level: "beginner" }], format: "online", availability: ["weekday_evenings", "weekend_mornings"], languages: ["English", "French"], verified: true },
  { id: "demo-priya", gender: "female", name: "Priya Shah", city: "Leicester", country: "United Kingdom", bio: "Wedding & portrait photographer. Looking to grow my business online and learn to edit reels.", teaches: [{ skill: "Photography", level: "expert" }, { skill: "Lightroom", level: "advanced" }, { skill: "Portrait Photography", level: "expert" }], learns: [{ skill: "Video Editing", level: "beginner" }, { skill: "Social Media Marketing", level: "beginner" }], format: "both", availability: ["weekday_mornings", "weekday_afternoons", "weekend_evenings"], languages: ["English", "Hindi"], verified: false },
  { id: "demo-tom", gender: "male", name: "Tom Okafor", city: "London", country: "United Kingdom", bio: "YouTube editor (200k-sub channel). Want to cook something that isn't pasta.", teaches: [{ skill: "Video Editing", level: "expert" }, { skill: "DaVinci Resolve", level: "advanced" }, { skill: "YouTube Growth", level: "advanced" }], learns: [{ skill: "Cooking", level: "beginner" }, { skill: "Middle Eastern Cooking", level: "beginner" }], format: "both", availability: ["weekday_afternoons", "weekend_afternoons"], languages: ["English"], verified: true },
  { id: "demo-hana", gender: "female", name: "Hana Kobayashi", city: "Edinburgh", country: "United Kingdom", bio: "Yoga instructor and pianist. Learning to bake bread like my Scottish neighbours.", teaches: [{ skill: "Yoga", level: "expert" }, { skill: "Piano", level: "advanced" }, { skill: "Japanese", level: "expert" }], learns: [{ skill: "Baking", level: "beginner" }, { skill: "Bookkeeping", level: "beginner" }], format: "both", availability: ["weekday_mornings", "weekend_mornings"], languages: ["Japanese", "English"], verified: true },
  { id: "demo-marcus", gender: "male", name: "Marcus Reid", city: "Bristol", country: "United Kingdom", bio: "Accountant turned small-business coach. I fix bikes for fun.", teaches: [{ skill: "Bookkeeping", level: "expert" }, { skill: "Business Planning", level: "advanced" }, { skill: "Bike Repair", level: "intermediate" }], learns: [{ skill: "Guitar", level: "beginner" }, { skill: "Japanese", level: "beginner" }], format: "in_person", availability: ["weekend_mornings", "weekend_afternoons"], languages: ["English"], verified: false },
  { id: "demo-elena", gender: "female", name: "Elena Rossi", city: "London", country: "United Kingdom", bio: "Pastry chef from Bologna. Want to learn marketing to launch my bakery's Instagram.", teaches: [{ skill: "Baking", level: "expert" }, { skill: "Italian Cooking", level: "expert" }, { skill: "Italian", level: "expert" }], learns: [{ skill: "Social Media Marketing", level: "beginner" }, { skill: "Photography", level: "beginner" }], format: "in_person", availability: ["weekday_afternoons", "weekend_evenings"], languages: ["Italian", "English"], verified: true },
  { id: "demo-diego", gender: "male", name: "Diego Alvarez", city: "Glasgow", country: "United Kingdom", bio: "Session guitarist and music producer. Learning to code music tools.", teaches: [{ skill: "Guitar", level: "expert" }, { skill: "Music Production", level: "advanced" }], learns: [{ skill: "JavaScript", level: "beginner" }, { skill: "Python", level: "beginner" }], format: "online", availability: ["weekday_evenings", "weekend_evenings"], languages: ["Spanish", "English"], verified: false, plan: "premium" },
  { id: "demo-grace", gender: "female", name: "Grace Liu", city: "Cardiff", country: "United Kingdom", bio: "Frontend engineer who loves teaching React. Want to get better at drawing and UI illustration.", teaches: [{ skill: "React", level: "expert" }, { skill: "JavaScript", level: "expert" }, { skill: "Mandarin", level: "expert" }], learns: [{ skill: "Illustration", level: "beginner" }, { skill: "Yoga", level: "beginner" }], format: "online", availability: ["weekday_mornings", "weekday_evenings"], languages: ["Mandarin", "English"], verified: true },
  { id: "demo-sam", gender: "male", name: "Sam Whitfield", city: "London", country: "United Kingdom", bio: "Career coach & ex-recruiter. I've read 10,000 CVs. Learning woodworking for my sanity.", teaches: [{ skill: "CV Writing", level: "expert" }, { skill: "Interview Prep", level: "expert" }, { skill: "Public Speaking", level: "advanced" }], learns: [{ skill: "Woodworking", level: "beginner" }, { skill: "Python", level: "beginner" }], format: "both", availability: ["weekday_evenings", "weekend_mornings"], languages: ["English"], verified: true },
  { id: "demo-nadia", gender: "female", name: "Nadia Benali", city: "Paris", country: "France", bio: "UI designer living in Paris. I want to keep my Arabic alive and learn some English business vocabulary.", teaches: [{ skill: "UI Design", level: "expert" }, { skill: "Figma", level: "expert" }, { skill: "French", level: "expert" }], learns: [{ skill: "Arabic", level: "intermediate" }, { skill: "Negotiation", level: "beginner" }], format: "online", availability: ["weekday_evenings", "weekend_mornings"], languages: ["French", "Arabic", "English"], verified: true },
  { id: "demo-admin", gender: "male", name: "Morgan (Moderator)", city: "London", country: "United Kingdom", bio: "SkillSwap community moderator — demo admin account.", teaches: [{ skill: "Mindfulness", level: "advanced" }], learns: [{ skill: "Gardening", level: "beginner" }], format: "online", availability: ["weekday_mornings"], languages: ["English"], verified: true, role: "admin" },
];

export const DEMO_PROFILES: Profile[] = seeds.map((s, i) => ({
  role: "member", plan: "free", suspended: false, onboarded: true,
  ratingAvg: 0, ratingCount: 0, exchangesCompleted: 0, hoursTaught: 0, hoursLearned: 0,
  privacy: { ...DEFAULT_PRIVACY },
  isDemo: true,
  createdAt: new Date(Date.now() - (120 - i * 7) * 864e5).toISOString(),
  ...s,
}));

export { DEFAULT_PRIVACY };

const day = 864e5;
const iso = (offsetDays: number, hour = 18) => {
  const d = new Date(Date.now() + offsetDays * day);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

type BSeed = [id: string, learner: string, teacher: string, skill: string, dayOffset: number, status: Booking["status"], mins?: number];
const bookingSeeds: BSeed[] = [
  // Every pair below is same-gender, so the demo works when same-gender-only is switched on.
  ["b1", "demo-nadia", "demo-amira", "Arabic", -30, "completed"],
  ["b2", "demo-amira", "demo-nadia", "Figma", -28, "completed"],
  ["b3", "demo-sofia", "demo-priya", "Photography", -21, "completed", 90],
  ["b4", "demo-kwame", "demo-sam", "Public Speaking", -20, "completed"],
  ["b5", "demo-priya", "demo-sofia", "Social Media Marketing", -14, "completed", 120],
  ["b6", "demo-diego", "demo-kwame", "Python", -10, "completed", 120],
  ["b7", "demo-elena", "demo-priya", "Photography", -9, "completed"],
  ["b8", "demo-sam", "demo-kwame", "Python", -7, "completed"],
  ["b9", "demo-grace", "demo-hana", "Yoga", -6, "completed"],
  ["b10", "demo-marcus", "demo-diego", "Guitar", -5, "completed"],
  ["b11", "demo-nadia", "demo-amira", "Arabic", -3, "completed"],
  ["b12", "demo-hana", "demo-elena", "Baking", -2, "completed", 120],
  ["b13", "demo-leo", "demo-kwame", "Python", 3, "accepted"],
  ["b14", "demo-nadia", "demo-amira", "Arabic", 5, "pending"],
];

const reviewText = [
  "Patient, well-prepared and genuinely fun. I came away with pages of notes.",
  "Explained things in a way that finally clicked for me. Already booked again.",
  "Super friendly and very practical — exactly the session I needed.",
  "Brilliant teacher. Clear structure and great real-world examples.",
];

export function buildDemoWorld() {
  const profiles = DEMO_PROFILES.map((p) => ({ ...p }));
  const bookings: Booking[] = bookingSeeds.map(([id, learnerId, teacherId, skill, off, status, mins = 60]) => ({
    id, learnerId, teacherId, skill, startsAt: iso(off), durationMinutes: mins,
    format: profiles.find((p) => p.id === teacherId)!.format === "in_person" ? "in_person" : "online",
    status, credits: Math.round((mins / 60) * CREDIT_RULES.ratePerHour),
    learnerConfirmed: status === "completed", teacherConfirmed: status === "completed",
    createdAt: iso(off - 4), note: "",
  }));

  let n = 0;
  const tx = (userId: string, type: CreditTx["type"], amount: number, description: string, createdAt: string, bookingId?: string): CreditTx => ({
    id: `t${++n}`, userId, type, amount, description, createdAt, bookingId: bookingId ?? null, status: "completed",
  });
  const txs: CreditTx[] = profiles.map((p) => tx(p.id, "welcome_bonus", CREDIT_RULES.welcomeBonus, "Welcome to SkillSwap", p.createdAt));
  for (const b of bookings) {
    if (b.status === "accepted" || b.status === "completed") rowsOnAccept(b).forEach((r) => txs.push(tx(r.userId, r.type, r.amount, r.description, b.createdAt, b.id)));
    if (b.status === "completed") rowsOnComplete(b).forEach((r) => txs.push(tx(r.userId, r.type, r.amount, r.description, b.startsAt, b.id)));
  }

  const reviews: Review[] = [];
  bookings.filter((b) => b.status === "completed").forEach((b, i) => {
    reviews.push({ id: `r${i}`, bookingId: b.id, authorId: b.learnerId, subjectId: b.teacherId, rating: i % 5 === 3 ? 4 : 5, comment: reviewText[i % reviewText.length], createdAt: b.startsAt });
  });

  const conversations: Conversation[] = [
    { id: "c1", memberIds: ["demo-sofia", "demo-amira"], lastMessageAt: iso(-1, 20), lastMessage: "Gracias! Let's do Saturday 🙌" },
    { id: "c2", memberIds: ["demo-nadia", "demo-amira"], lastMessageAt: iso(-1, 10), lastMessage: "I sent you a request for next week." },
  ];
  const messages: Message[] = [
    { id: "m1", conversationId: "c1", senderId: "demo-sofia", body: "Hi Amira! I'd love to try your Middle Eastern cooking session sometime.", kind: "text", createdAt: iso(-3, 19) },
    { id: "m2", conversationId: "c1", senderId: "demo-amira", body: "Of course! Weekends work best for me.", kind: "text", createdAt: iso(-3, 20) },
    { id: "m3", conversationId: "c1", senderId: "demo-sofia", body: "Gracias! Let's do Saturday 🙌", kind: "text", createdAt: iso(-1, 20) },
    { id: "m4", conversationId: "c2", senderId: "demo-nadia", body: "Bonjour Amira — my Arabic is rusty, could we keep doing conversation practice? I'll keep helping you with Figma.", kind: "text", createdAt: iso(-2, 9) },
    { id: "m5", conversationId: "c2", senderId: "demo-nadia", body: "I sent you a request for next week.", kind: "exchange_request", bookingId: "b14", createdAt: iso(-1, 10) },
  ];

  const circles: Circle[] = [
    { id: "circle-1", name: "Spanish Conversation Café", description: "Relaxed weekly conversation for intermediate learners. Native speakers rotate hosting.", category: "languages", skill: "Spanish", format: "online", maxMembers: 6, ownerId: "demo-sofia", memberIds: ["demo-sofia", "demo-priya", "demo-elena"], nextSessionAt: iso(4, 19), resources: [{ id: "res1", title: "Useful conversation starters", url: "https://example.com/spanish-starters", addedBy: "demo-sofia", createdAt: iso(-5) }], createdAt: iso(-40) },
    { id: "circle-2", name: "Beginner Coders' Lab", description: "Python from zero. We build one tiny project together every fortnight.", category: "programming", skill: "Python", format: "online", maxMembers: 6, ownerId: "demo-kwame", memberIds: ["demo-kwame", "demo-sam", "demo-diego"], nextSessionAt: iso(6, 18), resources: [], createdAt: iso(-25) },
    { id: "circle-3", name: "London Photo Walks", description: "Saturday-morning walks around public spots in London. Bring any camera, phones welcome.", category: "photography", skill: "Photography", format: "in_person", city: "London", maxMembers: 5, ownerId: "demo-priya", memberIds: ["demo-priya", "demo-elena", "demo-grace"], nextSessionAt: iso(9, 10), resources: [], createdAt: iso(-18) },
    { id: "circle-4", name: "Founders' Networking Table", description: "Share your business challenge, get feedback from 4 other founders. Every other Thursday.", category: "business", skill: "Business Planning", format: "online", maxMembers: 6, ownerId: "demo-marcus", memberIds: ["demo-marcus", "demo-tom"], nextSessionAt: null, resources: [], createdAt: iso(-12) },
    { id: "circle-5", name: "Guitar Basics Jam", description: "Learn your first ten chords with a small group.", category: "music", skill: "Guitar", format: "online", maxMembers: 4, ownerId: "demo-diego", memberIds: ["demo-diego", "demo-marcus", "demo-leo"], nextSessionAt: iso(2, 20), resources: [], createdAt: iso(-8) },
  ];

  return { profiles, bookings, txs, reviews, conversations, messages, circles };
}

/** Demo profiles with ratings/exchange counts derived from the seeded demo activity. */
export function demoProfilesWithStats(): Profile[] {
  const w = buildDemoWorld();
  return w.profiles.map((p) => {
    const rv = w.reviews.filter((r) => r.subjectId === p.id);
    const done = w.bookings.filter((b) => b.status === "completed" && (b.learnerId === p.id || b.teacherId === p.id));
    const hrs = (arr: Booking[]) => Math.round(arr.reduce((s, b) => s + b.durationMinutes, 0) / 6) / 10;
    return { ...p, ratingCount: rv.length, ratingAvg: rv.length ? Math.round((rv.reduce((s, r) => s + r.rating, 0) / rv.length) * 10) / 10 : 0,
      exchangesCompleted: done.length, hoursTaught: hrs(done.filter((b) => b.teacherId === p.id)), hoursLearned: hrs(done.filter((b) => b.learnerId === p.id)) };
  });
}
