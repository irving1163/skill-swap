import type { GenderMode } from "../gender";
import type { Booking, Circle, Conversation, CreditTx, Message, PlatformStats, Profile, Report, Review } from "../types";

export interface Session {
  userId: string;
  email: string;
}

export interface BookingRequest {
  teacherId: string;
  skill: string;
  startsAt: string;
  durationMinutes: number;
  format: "online" | "in_person";
  meetingPoint?: string;
  note?: string;
}

export interface NewCircle {
  name: string;
  description: string;
  category: string;
  skill: string;
  format: "online" | "in_person";
  city?: string;
  maxMembers: number;
}

/**
 * Every data operation the UI performs. Two implementations:
 *  - DemoBackend      (browser-only, localStorage, clearly labelled as demo)
 *  - SupabaseBackend  (real auth + Postgres; credits moved only by SQL functions)
 */
export interface Backend {
  readonly mode: "demo" | "supabase";

  // Auth
  getSession(): Promise<Session | null>;
  /** Bearer token for calling our own server routes (null in demo mode). */
  accessToken(): Promise<string | null>;
  onAuthChange(cb: (s: Session | null) => void): () => void;
  signUp(email: string, password: string, name: string): Promise<{ needsEmailConfirmation: boolean }>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  updatePassword(newPassword: string): Promise<void>;
  updateEmail(newEmail: string): Promise<void>;
  deleteAccount(): Promise<void>;

  // Profiles
  getProfile(id: string): Promise<Profile | null>;
  listProfiles(): Promise<Profile[]>;
  updateMyProfile(patch: Partial<Profile>): Promise<Profile>;
  uploadAvatar(file: File): Promise<string>;
  listSaved(): Promise<string[]>;
  toggleSaved(profileId: string): Promise<boolean>;

  // Bookings & credits (credit movements happen inside these, server-side)
  listMyBookings(): Promise<Booking[]>;
  listBookingsFor(userId: string): Promise<Booking[]>; // completed only, for public passport
  requestBooking(req: BookingRequest): Promise<Booking>;
  respondToBooking(id: string, accept: boolean): Promise<void>;
  cancelBooking(id: string, reason: string): Promise<void>;
  confirmCompletion(id: string): Promise<void>;
  openDispute(id: string, reason: string): Promise<void>;
  listMyTransactions(): Promise<CreditTx[]>;

  // Reviews
  leaveReview(bookingId: string, rating: number, comment: string): Promise<void>;
  listReviewsFor(userId: string): Promise<Review[]>;
  listMyReviewedBookingIds(): Promise<string[]>;

  // Messaging
  listConversations(): Promise<Conversation[]>;
  listMessages(conversationId: string): Promise<Message[]>;
  sendMessage(toUserId: string, body: string, opts?: { kind?: Message["kind"]; bookingId?: string }): Promise<Message>;
  subscribeToMessages(conversationId: string, cb: (m: Message) => void): () => void;
  readonly realtime: boolean;

  // Circles
  listCircles(): Promise<Circle[]>;
  createCircle(c: NewCircle): Promise<Circle>;
  joinCircle(id: string): Promise<void>;
  leaveCircle(id: string): Promise<void>;
  scheduleCircleSession(id: string, at: string): Promise<void>;
  addCircleResource(id: string, title: string, url: string): Promise<void>;

  // Trust & safety
  reportUser(subjectId: string, reason: string, details: string, bookingId?: string): Promise<void>;
  blockUser(id: string): Promise<void>;
  unblockUser(id: string): Promise<void>;
  listBlocked(): Promise<string[]>;

  /** Platform-wide same-gender setting (readable by everyone). */
  getGenderMode(): Promise<GenderMode>;

  // Admin (server enforces role — these fail for non-admins)
  adminSetGenderMode(mode: GenderMode): Promise<void>;
  adminSetGender(userId: string, gender: "male" | "female"): Promise<void>;
  adminListUsers(): Promise<Profile[]>;
  adminStats(): Promise<PlatformStats>;
  adminListReports(): Promise<Report[]>;
  adminResolveReport(id: string, status: "resolved" | "dismissed"): Promise<void>;
  adminSetSuspended(userId: string, suspended: boolean): Promise<void>;
  adminSetVerified(userId: string, verified: boolean): Promise<void>;
  adminListAllBookings(): Promise<Booking[]>;
  adminListAllTransactions(): Promise<CreditTx[]>;
  adminResolveDispute(bookingId: string, outcome: "complete" | "refund"): Promise<void>;
  adminListCategories(): Promise<{ slug: string; name: string; enabled: boolean }[]>;
  adminToggleCategory(slug: string, enabled: boolean): Promise<void>;
}

export class BackendError extends Error {}
