import type { Level, Slot } from "./types";

export interface Category {
  slug: string;
  name: string;
  emoji: string;
  blurb: string;
  tint: string; // tailwind bg class for cards
  skills: string[];
}

export const CATEGORIES: Category[] = [
  { slug: "languages", name: "Languages", emoji: "🗣️", blurb: "Conversation, grammar, accents", tint: "bg-sky-50", skills: ["Arabic", "Spanish", "French", "English", "Mandarin", "Japanese", "German", "Italian", "Portuguese", "Urdu", "British Sign Language"] },
  { slug: "design", name: "Graphic Design", emoji: "🎨", blurb: "Branding, layout, Figma", tint: "bg-rose-50", skills: ["Graphic Design", "Figma", "Branding", "Illustration", "UI Design", "Typography"] },
  { slug: "programming", name: "Programming", emoji: "💻", blurb: "Web, data, automation", tint: "bg-indigo-50", skills: ["Python", "JavaScript", "React", "SQL", "Excel Formulas", "Data Analysis"] },
  { slug: "photography", name: "Photography", emoji: "📷", blurb: "Composition, editing, light", tint: "bg-amber-50", skills: ["Photography", "Lightroom", "Portrait Photography", "Smartphone Photography"] },
  { slug: "music", name: "Music", emoji: "🎸", blurb: "Instruments, theory, production", tint: "bg-violet-50", skills: ["Guitar", "Piano", "Singing", "Music Production", "Music Theory", "Oud"] },
  { slug: "cooking", name: "Cooking", emoji: "🍳", blurb: "Cuisines, baking, meal prep", tint: "bg-orange-50", skills: ["Cooking", "Baking", "Middle Eastern Cooking", "Italian Cooking", "Vegan Cooking"] },
  { slug: "business", name: "Business", emoji: "📈", blurb: "Strategy, finance, pitching", tint: "bg-emerald-50", skills: ["Business Planning", "Bookkeeping", "Public Speaking", "Negotiation", "Pitching to Investors"] },
  { slug: "marketing", name: "Marketing", emoji: "📣", blurb: "Social, SEO, content", tint: "bg-pink-50", skills: ["Social Media Marketing", "SEO", "Copywriting", "Email Marketing", "Content Strategy"] },
  { slug: "video", name: "Video Editing", emoji: "🎬", blurb: "Premiere, CapCut, storytelling", tint: "bg-red-50", skills: ["Video Editing", "Premiere Pro", "DaVinci Resolve", "YouTube Growth", "Motion Graphics"] },
  { slug: "fitness", name: "Fitness", emoji: "🏃", blurb: "Training, yoga, running", tint: "bg-lime-50", skills: ["Yoga", "Strength Training", "Running", "Boxing", "Pilates"] },
  { slug: "personal", name: "Personal Development", emoji: "🌱", blurb: "Habits, confidence, careers", tint: "bg-teal-50", skills: ["CV Writing", "Interview Prep", "Time Management", "Mindfulness", "Career Coaching"] },
  { slug: "diy", name: "DIY & Practical", emoji: "🛠️", blurb: "Repairs, sewing, gardening", tint: "bg-stone-100", skills: ["Sewing", "Woodworking", "Gardening", "Bike Repair", "Home Repairs", "Car Maintenance"] },
];

export const ALL_SKILLS: string[] = CATEGORIES.flatMap((c) => c.skills);

const skillToCategory = new Map<string, string>();
CATEGORIES.forEach((c) => c.skills.forEach((s) => skillToCategory.set(s.toLowerCase(), c.slug)));

export function categoryOf(skill: string): string | undefined {
  return skillToCategory.get(skill.trim().toLowerCase());
}

export function categoryBySlug(slug: string) {
  return CATEGORIES.find((c) => c.slug === slug);
}

export const LEVELS: { value: Level; label: string; rank: number }[] = [
  { value: "beginner", label: "Beginner", rank: 1 },
  { value: "intermediate", label: "Intermediate", rank: 2 },
  { value: "advanced", label: "Advanced", rank: 3 },
  { value: "expert", label: "Expert / Professional", rank: 4 },
];

export const levelRank = (l: Level) => LEVELS.find((x) => x.value === l)?.rank ?? 1;
export const levelLabel = (l: Level) => LEVELS.find((x) => x.value === l)?.label ?? l;

export const SLOTS: { value: Slot; label: string; short: string }[] = [
  { value: "weekday_mornings", label: "Weekday mornings", short: "Wkday AM" },
  { value: "weekday_afternoons", label: "Weekday afternoons", short: "Wkday PM" },
  { value: "weekday_evenings", label: "Weekday evenings", short: "Wkday eve" },
  { value: "weekend_mornings", label: "Weekend mornings", short: "Wkend AM" },
  { value: "weekend_afternoons", label: "Weekend afternoons", short: "Wkend PM" },
  { value: "weekend_evenings", label: "Weekend evenings", short: "Wkend eve" },
];

export const LANGUAGES = [
  "English", "Arabic", "Spanish", "French", "German", "Italian", "Portuguese", "Mandarin",
  "Japanese", "Hindi", "Urdu", "Polish", "Turkish", "Bengali", "Swahili", "Dutch",
];
