// Core domain types shared by the demo backend, the Supabase backend and the UI.

export type Level = "beginner" | "intermediate" | "advanced" | "expert";
export type Format = "online" | "in_person" | "both";
export type Role = "member" | "admin";
export type Plan = "free" | "premium";

/** Coarse weekly availability slots — simple to match and easy to extend. */
export type Slot =
  | "weekday_mornings"
  | "weekday_afternoons"
  | "weekday_evenings"
  | "weekend_mornings"
  | "weekend_afternoons"
  | "weekend_evenings";

export type CoverTheme = "navy" | "mint" | "sunset" | "ocean" | "violet" | "forest";
export interface ProfileLink { label: string; url: string }

export interface OfferedSkill {
  skill: string; // canonical skill name from the catalogue
  level: Level; // how well the member knows it
}

export interface WantedSkill {
  skill: string;
  level: Level; // the member's current level in the skill they want to learn
}

export interface PrivacySettings {
  showLocation: "city" | "country" | "hidden";
  showProfileToGuests: boolean; // visible to signed-out visitors
  showPassportPublicly: boolean;
  allowMessagesFrom: "everyone" | "matches" | "nobody";
}

export interface Profile {
  id: string;
  name: string;
  avatarUrl?: string | null;
  city: string;
  country: string;
  bio: string;
  teaches: OfferedSkill[];
  learns: WantedSkill[];
  format: Format;
  availability: Slot[];
  languages: string[];
  verified: boolean;
  role: Role;
  plan: Plan;
  suspended: boolean;
  onboarded: boolean;
  privacy: PrivacySettings;
  /** Premium profile customisation (ignored/blocked server-side for free members) */
  /** Used only to apply same-gender rules; never shown to other members. */
  gender?: "male" | "female" | null;
  /** Member's own choice when the platform lets members choose. */
  sameGenderOnly?: boolean;
  headline?: string;
  coverTheme?: CoverTheme;
  links?: ProfileLink[];
  isDemo: boolean; // demonstration account — not a real person
  createdAt: string;
  // Aggregates (maintained server-side in production)
  ratingAvg: number;
  ratingCount: number;
  exchangesCompleted: number;
  hoursTaught: number;
  hoursLearned: number;
}

export type BookingStatus =
  | "pending" // requested by learner, waiting for teacher
  | "accepted" // confirmed; credits held
  | "declined"
  | "cancelled"
  | "completed" // both confirmed (or auto-confirmed) — credits transferred
  | "disputed"; // credits frozen until a moderator resolves

export interface Booking {
  id: string;
  learnerId: string;
  teacherId: string;
  skill: string;
  startsAt: string; // ISO
  durationMinutes: number;
  format: "online" | "in_person";
  meetingPoint?: string; // public place suggestion for in-person sessions
  note?: string;
  status: BookingStatus;
  credits: number; // computed server-side from the rules at request time
  learnerConfirmed: boolean;
  teacherConfirmed: boolean;
  cancelledBy?: string | null;
  cancelReason?: string | null;
  disputeReason?: string | null;
  createdAt: string;
}

export type TxType =
  | "welcome_bonus"
  | "hold" // credits reserved for an accepted booking
  | "hold_release" // hold returned (cancel/decline/refund)
  | "spend" // learner pays for a completed session
  | "earn" // teacher receives credits for a completed session
  | "late_cancel_fee"
  | "late_cancel_comp"
  | "admin_adjustment"
  | "premium_bonus";

export interface CreditTx {
  id: string;
  userId: string;
  bookingId?: string | null;
  type: TxType;
  amount: number; // signed: + adds to balance, - removes
  status: "pending" | "completed";
  description: string;
  createdAt: string;
}

export interface Review {
  id: string;
  bookingId: string;
  authorId: string;
  subjectId: string;
  rating: number; // 1..5
  comment: string;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  kind: "text" | "exchange_request" | "system";
  bookingId?: string | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  memberIds: [string, string];
  lastMessageAt: string;
  lastMessage?: string;
}

export interface Circle {
  id: string;
  name: string;
  description: string;
  category: string;
  skill: string;
  format: "online" | "in_person";
  city?: string;
  maxMembers: number; // 3..6
  ownerId: string;
  memberIds: string[];
  nextSessionAt?: string | null;
  resources: { id: string; title: string; url: string; addedBy: string; createdAt: string }[];
  createdAt: string;
}

export interface Report {
  id: string;
  reporterId: string;
  subjectId: string;
  bookingId?: string | null;
  reason: string;
  details: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
}

export interface PlatformStats {
  users: number;
  activeUsers: number;
  premium: number;
  bookings: number;
  completed: number;
  openReports: number;
  creditsInCirculation: number;
}
