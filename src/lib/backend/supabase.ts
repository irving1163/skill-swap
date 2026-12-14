"use client";
/**
 * SUPABASE BACKEND — real authentication and Postgres persistence.
 * Uses only the public anon key; Row Level Security and the SECURITY DEFINER
 * functions in supabase/migrations/0001_init.sql enforce every rule.
 * Credits can only change through the booking RPCs.
 */
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Backend, BookingRequest, NewCircle, Session } from "./types";
import { BackendError } from "./types";
import type { GenderMode } from "../gender";
import type { Booking, Circle, Conversation, CreditTx, Message, PlatformStats, Profile, Report, Review } from "../types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const toProfile = (r: Row): Profile => ({
  id: r.id, name: r.name, avatarUrl: r.avatar_url, city: r.city ?? "", country: r.country ?? "", bio: r.bio ?? "",
  teaches: r.teaches ?? [], learns: r.learns ?? [], format: r.format, availability: r.availability ?? [], languages: r.languages ?? [],
  verified: r.verified, role: r.role, plan: r.plan, suspended: r.suspended, onboarded: r.onboarded, privacy: r.privacy,
  gender: r.gender ?? null, sameGenderOnly: !!r.same_gender_only,
  headline: r.headline ?? "", coverTheme: r.cover_theme ?? "navy", links: r.links ?? [],
  isDemo: r.is_demo, createdAt: r.created_at, ratingAvg: Number(r.rating_avg ?? 0), ratingCount: r.rating_count ?? 0,
  exchangesCompleted: r.exchanges_completed ?? 0, hoursTaught: Number(r.hours_taught ?? 0), hoursLearned: Number(r.hours_learned ?? 0),
});
const toBooking = (r: Row): Booking => ({
  id: r.id, learnerId: r.learner_id, teacherId: r.teacher_id, skill: r.skill, startsAt: r.starts_at, durationMinutes: r.duration_minutes,
  format: r.format, meetingPoint: r.meeting_point ?? undefined, note: r.note ?? undefined, status: r.status ?? "completed", credits: r.credits ?? 0,
  learnerConfirmed: !!r.learner_confirmed, teacherConfirmed: !!r.teacher_confirmed, cancelledBy: r.cancelled_by, cancelReason: r.cancel_reason,
  disputeReason: r.dispute_reason, createdAt: r.created_at ?? r.starts_at,
});
const toTx = (r: Row): CreditTx => ({ id: r.id, userId: r.user_id, bookingId: r.booking_id, type: r.type, amount: r.amount, status: r.status, description: r.description, createdAt: r.created_at });
const toMsg = (r: Row): Message => ({ id: r.id, conversationId: r.conversation_id, senderId: r.sender_id, body: r.body, kind: r.kind, bookingId: r.booking_id, createdAt: r.created_at });

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new BackendError(res.error.message);
  return res.data;
}

export class SupabaseBackend implements Backend {
  readonly mode = "supabase" as const;
  readonly realtime = true;
  private sb: SupabaseClient;

  constructor(url: string, anonKey: string) {
    this.sb = createBrowserClient(url, anonKey);
  }

  private async uid(): Promise<string> {
    const { data } = await this.sb.auth.getUser();
    if (!data.user) throw new BackendError("Please sign in first.");
    return data.user.id;
  }

  // ---------- Auth ----------
  async getSession(): Promise<Session | null> {
    const { data } = await this.sb.auth.getSession();
    const u = data.session?.user;
    return u ? { userId: u.id, email: u.email ?? "" } : null;
  }
  async accessToken() { return (await this.sb.auth.getSession()).data.session?.access_token ?? null; }
  onAuthChange(cb: (s: Session | null) => void) {
    const { data } = this.sb.auth.onAuthStateChange((_e, s) => cb(s?.user ? { userId: s.user.id, email: s.user.email ?? "" } : null));
    return () => data.subscription.unsubscribe();
  }
  async signUp(email: string, password: string, name: string) {
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    const { data, error } = await this.sb.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: `${site}/onboarding` } });
    if (error) throw new BackendError(error.message);
    return { needsEmailConfirmation: !data.session };
  }
  async signIn(email: string, password: string) {
    const { error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error) throw new BackendError(error.message === "Invalid login credentials" ? "Incorrect email or password." : error.message);
  }
  async signOut() { await this.sb.auth.signOut(); }
  async requestPasswordReset(email: string) {
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    const { error } = await this.sb.auth.resetPasswordForEmail(email, { redirectTo: `${site}/update-password` });
    if (error) throw new BackendError(error.message);
  }
  async updatePassword(pw: string) { const { error } = await this.sb.auth.updateUser({ password: pw }); if (error) throw new BackendError(error.message); }
  async updateEmail(email: string) { const { error } = await this.sb.auth.updateUser({ email }); if (error) throw new BackendError(error.message); }
  async deleteAccount() {
    // Deleting an auth user needs the service-role key, so it runs in a server route.
    const { data } = await this.sb.auth.getSession();
    const res = await fetch("/api/account/delete", { method: "POST", headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` } });
    if (!res.ok) throw new BackendError((await res.json().catch(() => ({}))).error ?? "Could not delete account.");
    await this.sb.auth.signOut();
  }

  // ---------- Profiles ----------
  async getProfile(id: string) {
    const { data } = await this.sb.from("profiles_public").select("*").eq("id", id).maybeSingle();
    return data ? toProfile(data) : null;
  }
  async listProfiles() {
    const rows = check(await this.sb.from("profiles_public").select("*").eq("onboarded", true).eq("suspended", false).limit(500));
    return (rows ?? []).map(toProfile);
  }
  async updateMyProfile(patch: Partial<Profile>) {
    const id = await this.uid();
    const map: Row = {};
    const allowed: [keyof Profile, string][] = [["name", "name"], ["avatarUrl", "avatar_url"], ["city", "city"], ["country", "country"], ["bio", "bio"], ["teaches", "teaches"], ["learns", "learns"], ["format", "format"], ["availability", "availability"], ["languages", "languages"], ["privacy", "privacy"], ["onboarded", "onboarded"], ["headline", "headline"], ["coverTheme", "cover_theme"], ["links", "links"], ["gender", "gender"], ["sameGenderOnly", "same_gender_only"]];
    for (const [k, col] of allowed) if (k in patch) map[col] = patch[k];
    check(await this.sb.from("profiles").update(map).eq("id", id));
    return (await this.getProfile(id))!;
  }
  async uploadAvatar(file: File) {
    const id = await this.uid();
    if (!file.type.startsWith("image/")) throw new BackendError("Please choose an image file.");
    if (file.size > 5 * 1024 * 1024) throw new BackendError("Images must be under 5 MB.");
    const path = `${id}/avatar-${Date.now()}.${file.name.split(".").pop() || "jpg"}`;
    check(await this.sb.storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type }));
    const url = this.sb.storage.from("avatars").getPublicUrl(path).data.publicUrl;
    await this.updateMyProfile({ avatarUrl: url });
    return url;
  }
  async listSaved() { return (check(await this.sb.from("saved_profiles").select("profile_id")) ?? []).map((r: Row) => r.profile_id); }
  async toggleSaved(pid: string) {
    const id = await this.uid();
    const saved = await this.listSaved();
    if (saved.includes(pid)) { check(await this.sb.from("saved_profiles").delete().eq("user_id", id).eq("profile_id", pid)); return false; }
    check(await this.sb.from("saved_profiles").insert({ user_id: id, profile_id: pid })); return true;
  }

  // ---------- Bookings & credits ----------
  async listMyBookings() { return (check(await this.sb.from("bookings").select("*").order("starts_at")) ?? []).map(toBooking); }
  async listBookingsFor(userId: string) { return (check(await this.sb.rpc("passport_entries", { p_user: userId })) ?? []).map(toBooking); }
  async requestBooking(r: BookingRequest) {
    const row = check(await this.sb.rpc("request_booking", { p_teacher: r.teacherId, p_skill: r.skill, p_starts_at: r.startsAt, p_minutes: r.durationMinutes, p_format: r.format, p_meeting_point: r.meetingPoint ?? null, p_note: r.note ?? null }));
    return toBooking(row as Row);
  }
  async respondToBooking(id: string, accept: boolean) { check(await this.sb.rpc("respond_booking", { p_booking: id, p_accept: accept })); }
  async cancelBooking(id: string, reason: string) { check(await this.sb.rpc("cancel_booking", { p_booking: id, p_reason: reason })); }
  async confirmCompletion(id: string) { check(await this.sb.rpc("confirm_completion", { p_booking: id })); }
  async openDispute(id: string, reason: string) { check(await this.sb.rpc("open_dispute", { p_booking: id, p_reason: reason })); }
  async listMyTransactions() { return (check(await this.sb.from("credit_transactions").select("*").order("created_at", { ascending: false })) ?? []).map(toTx); }

  // ---------- Reviews ----------
  async leaveReview(bookingId: string, rating: number, comment: string) { check(await this.sb.rpc("leave_review", { p_booking: bookingId, p_rating: rating, p_comment: comment })); }
  async listReviewsFor(userId: string): Promise<Review[]> {
    return (check(await this.sb.from("reviews").select("*").eq("subject_id", userId).order("created_at", { ascending: false })) ?? [])
      .map((r: Row) => ({ id: r.id, bookingId: r.booking_id, authorId: r.author_id, subjectId: r.subject_id, rating: r.rating, comment: r.comment, createdAt: r.created_at }));
  }
  async listMyReviewedBookingIds() { const id = await this.uid(); return (check(await this.sb.from("reviews").select("booking_id").eq("author_id", id)) ?? []).map((r: Row) => r.booking_id); }

  // ---------- Messaging ----------
  async listConversations(): Promise<Conversation[]> {
    return (check(await this.sb.from("conversations").select("*").order("last_message_at", { ascending: false })) ?? [])
      .map((r: Row) => ({ id: r.id, memberIds: [r.member_a, r.member_b], lastMessageAt: r.last_message_at, lastMessage: r.last_message }));
  }
  async listMessages(cid: string) { return (check(await this.sb.from("messages").select("*").eq("conversation_id", cid).order("created_at")) ?? []).map(toMsg); }
  async sendMessage(to: string, body: string) { return toMsg(check(await this.sb.rpc("send_message", { recipient: to, body })) as Row); }
  subscribeToMessages(cid: string, cb: (m: Message) => void) {
    const ch = this.sb.channel(`messages:${cid}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${cid}` }, (p) => cb(toMsg(p.new as Row)))
      .subscribe();
    return () => { void this.sb.removeChannel(ch); };
  }

  // ---------- Circles ----------
  async listCircles(): Promise<Circle[]> {
    const rows = check(await this.sb.from("circles").select("*, circle_members(user_id), circle_resources(*)").order("created_at", { ascending: false })) ?? [];
    return rows.map((r: Row) => ({
      id: r.id, name: r.name, description: r.description, category: r.category, skill: r.skill, format: r.format, city: r.city,
      maxMembers: r.max_members, ownerId: r.owner_id, nextSessionAt: r.next_session_at, createdAt: r.created_at,
      memberIds: (r.circle_members ?? []).map((m: Row) => m.user_id),
      resources: (r.circle_resources ?? []).map((x: Row) => ({ id: x.id, title: x.title, url: x.url, addedBy: x.added_by, createdAt: x.created_at })),
    }));
  }
  async createCircle(c: NewCircle) {
    const id = await this.uid();
    check(await this.sb.from("circles").insert({ name: c.name, description: c.description, category: c.category, skill: c.skill, format: c.format, city: c.city ?? null, max_members: c.maxMembers, owner_id: id }));
    return (await this.listCircles()).find((x) => x.ownerId === id && x.name === c.name)!;
  }
  async joinCircle(id: string) { check(await this.sb.rpc("join_circle", { p_circle: id })); }
  async leaveCircle(id: string) { const me = await this.uid(); check(await this.sb.from("circle_members").delete().eq("circle_id", id).eq("user_id", me)); }
  async scheduleCircleSession(id: string, at: string) { check(await this.sb.from("circles").update({ next_session_at: at }).eq("id", id)); }
  async addCircleResource(id: string, title: string, url: string) { const me = await this.uid(); check(await this.sb.from("circle_resources").insert({ circle_id: id, title, url, added_by: me })); }

  // ---------- Safety ----------
  async reportUser(subjectId: string, reason: string, details: string, bookingId?: string) {
    const me = await this.uid();
    check(await this.sb.from("reports").insert({ reporter_id: me, subject_id: subjectId, reason, details, booking_id: bookingId ?? null }));
  }
  async blockUser(id: string) { const me = await this.uid(); check(await this.sb.from("blocks").upsert({ blocker_id: me, blocked_id: id })); }
  async unblockUser(id: string) { const me = await this.uid(); check(await this.sb.from("blocks").delete().eq("blocker_id", me).eq("blocked_id", id)); }
  async listBlocked() { return (check(await this.sb.from("blocks").select("blocked_id")) ?? []).map((r: Row) => r.blocked_id); }

  async getGenderMode() {
    const { data } = await this.sb.from("platform_settings").select("value").eq("key", "gender_separation").maybeSingle();
    const v = Number(data?.value ?? 2);
    return (v === 0 || v === 1 ? v : 2) as GenderMode;
  }
  async adminSetGenderMode(mode: GenderMode) { check(await this.sb.rpc("admin_set_gender_mode", { p_mode: mode })); }
  async adminSetGender(userId: string, gender: "male" | "female") { check(await this.sb.rpc("admin_set_gender", { p_user: userId, p_gender: gender })); }

  // ---------- Admin (every call is re-checked by is_admin() in the database) ----------
  async adminListUsers() { return (check(await this.sb.from("profiles_public").select("*").order("created_at", { ascending: false }).limit(1000)) ?? []).map(toProfile); }
  async adminStats() { return check(await this.sb.rpc("admin_stats")) as PlatformStats; }
  async adminListReports(): Promise<Report[]> {
    return (check(await this.sb.from("reports").select("*").order("created_at", { ascending: false })) ?? [])
      .map((r: Row) => ({ id: r.id, reporterId: r.reporter_id, subjectId: r.subject_id, bookingId: r.booking_id, reason: r.reason, details: r.details, status: r.status, createdAt: r.created_at }));
  }
  async adminResolveReport(id: string, status: "resolved" | "dismissed") { check(await this.sb.from("reports").update({ status }).eq("id", id)); }
  async adminSetSuspended(userId: string, suspended: boolean) { check(await this.sb.rpc("admin_set_flags", { p_user: userId, p_suspended: suspended, p_verified: null })); }
  async adminSetVerified(userId: string, verified: boolean) { check(await this.sb.rpc("admin_set_flags", { p_user: userId, p_suspended: null, p_verified: verified })); }
  async adminListAllBookings() { return (check(await this.sb.from("bookings").select("*").order("created_at", { ascending: false }).limit(500)) ?? []).map(toBooking); }
  async adminListAllTransactions() { return (check(await this.sb.from("credit_transactions").select("*").order("created_at", { ascending: false }).limit(500)) ?? []).map(toTx); }
  async adminResolveDispute(bookingId: string, outcome: "complete" | "refund") { check(await this.sb.rpc("admin_resolve_dispute", { p_booking: bookingId, p_outcome: outcome })); }
  async adminListCategories() { return check(await this.sb.from("categories").select("*").order("name")) ?? []; }
  async adminToggleCategory(slug: string, enabled: boolean) { check(await this.sb.from("categories").update({ enabled }).eq("slug", slug)); }
}
