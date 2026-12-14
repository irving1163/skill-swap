"use client";
/**
 * DEMO BACKEND — everything lives in this browser's localStorage.
 * Nothing is sent to a server, no emails are delivered, and because the data
 * is in the browser it can be edited by the user: this is for previewing the
 * product only. Production uses SupabaseBackend + the SQL functions in
 * supabase/migrations, where credits can only move server-side.
 */
import type { Backend, BookingRequest, NewCircle, Session } from "./types";
import { BackendError } from "./types";
import type { Booking, Circle, Conversation, CreditTx, Message, PlatformStats, Profile, Report, Review } from "../types";
import { buildDemoWorld, DEFAULT_PRIVACY } from "./demo-data";
import { CREDIT_RULES, balanceOf, canMarkComplete, rowsOnAccept, rowsOnCancel, rowsOnComplete, sessionCost, validateBookingTime, type LedgerRow } from "../credits";
import { CATEGORIES } from "../skills";
import { canInteract, DEFAULT_GENDER_MODE, type GenderMode } from "../gender";

const KEY = "skillswap-demo-v2"; // bumped: demo data now includes genders
const SESSION_KEY = "skillswap-demo-session";

interface Account { email: string; password: string; userId: string }
interface World extends ReturnType<typeof buildDemoWorld> {
  accounts: Account[];
  saved: Record<string, string[]>;
  blocked: Record<string, string[]>;
  reports: Report[];
  categories: { slug: string; name: string; enabled: boolean }[];
  genderMode: GenderMode;
}

export const DEMO_PASSWORD = "demo1234";
export const DEMO_LOGINS = [
  { email: "amira@demo.skillswap", name: "Amira", note: "Teaches Arabic · wants Graphic Design & Figma", userId: "demo-amira" },
  { email: "leo@demo.skillswap", name: "Leo", note: "Teaches Graphic Design · wants Python", userId: "demo-leo" },
  { email: "admin@demo.skillswap", name: "Morgan", note: "Moderator (admin) account", userId: "demo-admin" },
];

const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 10)}`;
const now = () => new Date().toISOString();
const wait = (ms = 120) => new Promise((r) => setTimeout(r, ms)); // makes loading states visible

function fresh(): World {
  const w = buildDemoWorld();
  return {
    ...w,
    accounts: DEMO_LOGINS.map((l) => ({ email: l.email, password: DEMO_PASSWORD, userId: l.userId })),
    saved: {},
    blocked: {},
    reports: [{ id: "rep1", reporterId: "demo-tom", subjectId: "demo-marcus", reason: "No-show", details: "Didn't turn up to our session and didn't message. (Demo report.)", status: "open", createdAt: now() }],
    categories: CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, enabled: true })),
    genderMode: DEFAULT_GENDER_MODE,
  };
}

export class DemoBackend implements Backend {
  readonly mode = "demo" as const;
  readonly realtime = false;
  private w: World;
  private session: Session | null = null;
  private actAs: string | null = null;
  private authListeners = new Set<(s: Session | null) => void>();
  private changeListeners = new Set<() => void>();

  constructor() {
    this.w = this.load();
    try {
      const s = localStorage.getItem(SESSION_KEY);
      this.session = s ? JSON.parse(s) : null;
    } catch { this.session = null; }
  }

  private load(): World {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw) as World;
    } catch { /* storage unavailable */ }
    const w = fresh();
    this.persist(w);
    return w;
  }
  private persist(w = this.w) {
    try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* ignore quota */ }
  }
  private commit() {
    this.persist();
    this.changeListeners.forEach((l) => l());
  }
  onChange(cb: () => void) { this.changeListeners.add(cb); return () => { this.changeListeners.delete(cb); }; }

  /** Demo-only: run an action as another (demo) member, e.g. to accept a request you sent. */
  async simulateAs<T>(userId: string, fn: () => Promise<T>): Promise<T> {
    this.actAs = userId;
    try { return await fn(); } finally { this.actAs = null; }
  }

  /** Demo-only: move an accepted session into the past so the completion flow can be tried immediately. */
  async demoFastForward(bookingId: string) {
    const b = this.booking(bookingId);
    const me = this.me();
    if (b.learnerId !== me && b.teacherId !== me) throw new BackendError("Not your booking.");
    b.startsAt = new Date(Date.now() - 65 * 60e3).toISOString();
    this.commit();
  }

  /** Demo-only: switch the signed-in member between Free and Premium without payment, to preview Premium features. */
  async demoSetPlan(plan: "free" | "premium") {
    const p = this.w.profiles.find((x) => x.id === this.me())!;
    p.plan = plan;
    this.commit();
  }

  resetDemo() {
    this.w = fresh();
    this.commit();
  }

  private me(): string {
    const id = this.actAs ?? this.session?.userId;
    if (!id) throw new BackendError("Please sign in first.");
    const p = this.w.profiles.find((x) => x.id === id);
    if (p?.suspended) throw new BackendError("This account is suspended.");
    return id;
  }
  private viewerId(): string | null { return this.actAs ?? this.session?.userId ?? null; }
  private raw(id: string | null) { return id ? this.w.profiles.find((x) => x.id === id) ?? null : null; }
  /** Same-gender rule (mirrors public.can_interact in SQL). Admins see everyone for moderation. */
  private allowed(viewer: string | null, targetId: string) {
    const v = this.raw(viewer);
    if (v?.role === "admin") return true;
    return canInteract(v, this.raw(targetId), this.w.genderMode ?? DEFAULT_GENDER_MODE);
  }
  private assertAllowed(a: string, b: string, msg: string) {
    if (!canInteract(this.raw(a), this.raw(b), this.w.genderMode ?? DEFAULT_GENDER_MODE)) throw new BackendError(msg);
  }

  private isAdmin() {
    const p = this.w.profiles.find((x) => x.id === this.me());
    if (p?.role !== "admin") throw new BackendError("Admins only.");
  }
  private profileWithStats(p: Profile): Profile {
    const reviews = this.w.reviews.filter((r) => r.subjectId === p.id);
    const done = this.w.bookings.filter((b) => b.status === "completed" && (b.learnerId === p.id || b.teacherId === p.id));
    const hrs = (arr: Booking[]) => Math.round(arr.reduce((s, b) => s + b.durationMinutes, 0) / 6) / 10;
    // Mirror the privacy masking done by the profiles_public view in production
    const self = p.id === (this.actAs ?? this.session?.userId);
    const viewerIsAdmin = this.raw(this.viewerId())?.role === "admin";
    const loc = p.privacy?.showLocation ?? "city";
    return {
      ...p,
      city: self || loc === "city" ? p.city : "",
      country: self || loc !== "hidden" ? p.country : "",
      gender: self || viewerIsAdmin ? p.gender ?? null : null,
      sameGenderOnly: self || viewerIsAdmin ? !!p.sameGenderOnly : false,
      ratingCount: reviews.length,
      ratingAvg: reviews.length ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10 : 0,
      exchangesCompleted: done.length,
      hoursTaught: hrs(done.filter((b) => b.teacherId === p.id)),
      hoursLearned: hrs(done.filter((b) => b.learnerId === p.id)),
    };
  }
  private addRows(rows: LedgerRow[]) {
    rows.forEach((r) => this.w.txs.push({ id: uid("t"), status: "completed", createdAt: now(), ...r }));
  }
  private booking(id: string) {
    const b = this.w.bookings.find((x) => x.id === id);
    if (!b) throw new BackendError("Booking not found.");
    return b;
  }

  // ---------- Auth ----------
  async getSession() { return this.session; }
  async accessToken() { return null; }
  onAuthChange(cb: (s: Session | null) => void) { this.authListeners.add(cb); return () => { this.authListeners.delete(cb); }; }
  private setSession(s: Session | null) {
    this.session = s;
    try { s ? localStorage.setItem(SESSION_KEY, JSON.stringify(s)) : localStorage.removeItem(SESSION_KEY); } catch { /* */ }
    this.authListeners.forEach((l) => l(s));
  }
  async signUp(email: string, password: string, name: string) {
    await wait(300);
    email = email.trim().toLowerCase();
    if (this.w.accounts.some((a) => a.email === email)) throw new BackendError("An account with this email already exists.");
    const id = uid("user");
    this.w.accounts.push({ email, password, userId: id });
    this.w.profiles.push({
      id, name, city: "", country: "", bio: "", teaches: [], learns: [], format: "both", availability: [], languages: [],
      verified: false, role: "member", plan: "free", suspended: false, onboarded: false, privacy: { ...DEFAULT_PRIVACY },
      isDemo: false, createdAt: now(), ratingAvg: 0, ratingCount: 0, exchangesCompleted: 0, hoursTaught: 0, hoursLearned: 0,
    });
    this.w.txs.push({ id: uid("t"), userId: id, type: "welcome_bonus", amount: CREDIT_RULES.welcomeBonus, status: "completed", description: "Welcome to SkillSwap", createdAt: now() });
    this.commit();
    this.setSession({ userId: id, email });
    return { needsEmailConfirmation: false };
  }
  async signIn(email: string, password: string) {
    await wait(300);
    const a = this.w.accounts.find((x) => x.email === email.trim().toLowerCase());
    if (!a || a.password !== password) throw new BackendError("Incorrect email or password.");
    this.setSession({ userId: a.userId, email: a.email });
  }
  async signOut() { this.setSession(null); }
  async requestPasswordReset(email: string) {
    await wait(300);
    void email; // Demo: no email is sent. The UI explains this.
  }
  async updatePassword(pw: string) {
    const a = this.w.accounts.find((x) => x.userId === this.me());
    if (a) { a.password = pw; this.commit(); }
  }
  /** Demo-only: reset a password without email (since no email can be sent). */
  async demoResetPassword(email: string, pw: string) {
    const a = this.w.accounts.find((x) => x.email === email.trim().toLowerCase());
    if (!a) throw new BackendError("No demo account with that email.");
    a.password = pw;
    this.commit();
  }
  async updateEmail(newEmail: string) {
    const a = this.w.accounts.find((x) => x.userId === this.me());
    if (!a) return;
    a.email = newEmail.trim().toLowerCase();
    this.commit();
    this.setSession({ userId: a.userId, email: a.email });
  }
  async deleteAccount() {
    const id = this.me();
    this.w.accounts = this.w.accounts.filter((a) => a.userId !== id);
    this.w.profiles = this.w.profiles.filter((p) => p.id !== id);
    this.commit();
    this.setSession(null);
  }

  // ---------- Profiles ----------
  async getProfile(id: string) {
    await wait(60);
    const p = this.w.profiles.find((x) => x.id === id);
    if (!p || !this.allowed(this.viewerId(), p.id)) return null;
    return this.profileWithStats(p);
  }
  async listProfiles() {
    await wait(80);
    const viewer = this.viewerId();
    return this.w.profiles.filter((p) => p.onboarded && !p.suspended && this.allowed(viewer, p.id)).map((p) => this.profileWithStats(p));
  }
  async updateMyProfile(patch: Partial<Profile>) {
    const id = this.me();
    const p = this.w.profiles.find((x) => x.id === id)!;
    // Fields a member may never change themselves (server enforces the same in production)
    const { role, plan, verified, suspended, isDemo, ratingAvg, ratingCount, exchangesCompleted, hoursTaught, hoursLearned, id: _id, createdAt, ...safe } = patch;
    void role; void plan; void verified; void suspended; void isDemo; void ratingAvg; void ratingCount; void exchangesCompleted; void hoursTaught; void hoursLearned; void _id; void createdAt;
    // Gender can be set once; only admins change it afterwards (same rule as the database trigger)
    if (p.gender && "gender" in safe && safe.gender !== p.gender) delete safe.gender;
    if (safe.gender && safe.gender !== "male" && safe.gender !== "female") delete safe.gender;
    // Premium-only customisation (the database trigger enforces the same rule in production)
    if (p.plan !== "premium" && ("headline" in safe || "coverTheme" in safe || "links" in safe)) {
      delete safe.headline; delete safe.coverTheme; delete safe.links;
    }
    if (safe.links) safe.links = safe.links.slice(0, 3).filter((l) => /^https?:\/\//i.test(l.url)).map((l) => ({ label: l.label.slice(0, 40), url: l.url.slice(0, 300) }));
    if (safe.headline !== undefined) safe.headline = safe.headline.slice(0, 90);
    Object.assign(p, safe);
    this.commit();
    return this.profileWithStats(p);
  }
  async uploadAvatar(file: File) {
    if (!file.type.startsWith("image/")) throw new BackendError("Please choose an image file.");
    if (file.size > 5 * 1024 * 1024) throw new BackendError("Images must be under 5 MB.");
    const url = await resizeToDataUrl(file, 320);
    await this.updateMyProfile({ avatarUrl: url });
    return url;
  }
  async listSaved() { return this.w.saved[this.me()] ?? []; }
  async toggleSaved(pid: string) {
    const me = this.me();
    const list = new Set(this.w.saved[me] ?? []);
    const on = !list.has(pid);
    on ? list.add(pid) : list.delete(pid);
    this.w.saved[me] = [...list];
    this.commit();
    return on;
  }

  // ---------- Bookings & credits ----------
  async listMyBookings() {
    await wait(60);
    const me = this.me();
    return this.w.bookings.filter((b) => b.learnerId === me || b.teacherId === me).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }
  async listBookingsFor(userId: string) {
    return this.w.bookings.filter((b) => b.status === "completed" && (b.learnerId === userId || b.teacherId === userId));
  }
  async requestBooking(req: BookingRequest) {
    await wait(250);
    const me = this.me();
    if (req.teacherId === me) throw new BackendError("You can't book yourself.");
    const teacher = this.w.profiles.find((p) => p.id === req.teacherId);
    if (!teacher || teacher.suspended) throw new BackendError("This member isn't available.");
    if ((this.w.blocked[req.teacherId] ?? []).includes(me) || (this.w.blocked[me] ?? []).includes(req.teacherId)) throw new BackendError("You can't book this member.");
    this.assertAllowed(me, req.teacherId, "You can't book this member.");
    if (!teacher.teaches.some((t) => t.skill === req.skill)) throw new BackendError(`${teacher.name} doesn't teach ${req.skill}.`);
    const timeErr = validateBookingTime(new Date(req.startsAt));
    if (timeErr) throw new BackendError(timeErr);
    const credits = sessionCost(req.durationMinutes); // never trust a client-supplied amount
    const available = balanceOf(this.w.txs.filter((t) => t.userId === me));
    const pendingAsk = this.w.bookings.filter((b) => b.learnerId === me && b.status === "pending").reduce((s, b) => s + b.credits, 0);
    if (available - pendingAsk < credits) throw new BackendError(`You need ${credits} credits but have ${available - pendingAsk} available. Teach a session to earn more.`);
    const b: Booking = {
      id: uid("bk"), learnerId: me, teacherId: req.teacherId, skill: req.skill, startsAt: req.startsAt,
      durationMinutes: req.durationMinutes, format: req.format, meetingPoint: req.meetingPoint, note: req.note,
      status: "pending", credits, learnerConfirmed: false, teacherConfirmed: false, createdAt: now(),
    };
    this.w.bookings.push(b);
    this.pushMessage(me, req.teacherId, `Exchange request: ${req.skill}, ${req.durationMinutes} min on ${new Date(req.startsAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`, "exchange_request", b.id);
    this.commit();
    return b;
  }
  async respondToBooking(id: string, accept: boolean) {
    await wait(200);
    const me = this.me();
    const b = this.booking(id);
    if (b.teacherId !== me) throw new BackendError("Only the teacher can respond to this request.");
    if (b.status !== "pending") throw new BackendError("This request has already been handled.");
    if (accept) {
      this.assertAllowed(b.learnerId, b.teacherId, "You can't accept this request.");
      const available = balanceOf(this.w.txs.filter((t) => t.userId === b.learnerId));
      if (available < b.credits) throw new BackendError("The learner no longer has enough credits.");
      b.status = "accepted";
      this.addRows(rowsOnAccept(b));
    } else b.status = "declined";
    this.pushMessage(me, b.learnerId, accept ? `Accepted your ${b.skill} session request.` : `Declined your ${b.skill} session request.`, "system", b.id);
    this.commit();
  }
  async cancelBooking(id: string, reason: string) {
    await wait(200);
    const me = this.me();
    const b = this.booking(id);
    if (b.learnerId !== me && b.teacherId !== me) throw new BackendError("Not your booking.");
    if (b.status !== "pending" && b.status !== "accepted") throw new BackendError("This booking can't be cancelled.");
    if (new Date(b.startsAt) < new Date()) throw new BackendError("This session has already started — mark it completed or open a dispute instead.");
    this.addRows(rowsOnCancel(b, me));
    b.status = "cancelled"; b.cancelledBy = me; b.cancelReason = reason;
    this.commit();
  }
  async confirmCompletion(id: string) {
    await wait(200);
    const me = this.me();
    const b = this.booking(id);
    if (b.learnerId !== me && b.teacherId !== me) throw new BackendError("Not your booking.");
    if (!canMarkComplete(b)) throw new BackendError("You can confirm completion once the session has started.");
    if (b.learnerId === me) b.learnerConfirmed = true; else b.teacherConfirmed = true;
    // Credits move only when BOTH people confirm (production also auto-completes after 72h if one side confirmed and nobody disputed).
    if (b.learnerConfirmed && b.teacherConfirmed) {
      b.status = "completed";
      this.addRows(rowsOnComplete(b));
    }
    this.commit();
  }
  async openDispute(id: string, reason: string) {
    const me = this.me();
    const b = this.booking(id);
    if (b.learnerId !== me && b.teacherId !== me) throw new BackendError("Not your booking.");
    if (b.status !== "accepted") throw new BackendError("Only active sessions can be disputed.");
    b.status = "disputed"; b.disputeReason = reason;
    this.w.reports.push({ id: uid("rep"), reporterId: me, subjectId: b.learnerId === me ? b.teacherId : b.learnerId, bookingId: b.id, reason: "Session dispute", details: reason, status: "open", createdAt: now() });
    this.commit();
  }
  async listMyTransactions() {
    await wait(60);
    const me = this.me();
    return this.w.txs.filter((t) => t.userId === me).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  // ---------- Reviews ----------
  async leaveReview(bookingId: string, rating: number, comment: string) {
    const me = this.me();
    const b = this.booking(bookingId);
    if (b.status !== "completed") throw new BackendError("You can review after the session is completed.");
    if (b.learnerId !== me && b.teacherId !== me) throw new BackendError("Not your booking.");
    if (this.w.reviews.some((r) => r.bookingId === bookingId && r.authorId === me)) throw new BackendError("You've already reviewed this session.");
    if (!(rating >= 1 && rating <= 5)) throw new BackendError("Rating must be 1–5.");
    this.w.reviews.push({ id: uid("r"), bookingId, authorId: me, subjectId: b.learnerId === me ? b.teacherId : b.learnerId, rating: Math.round(rating), comment: comment.slice(0, 1000), createdAt: now() });
    this.commit();
  }
  async listReviewsFor(userId: string) { return this.w.reviews.filter((r) => r.subjectId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
  async listMyReviewedBookingIds() { const me = this.me(); return this.w.reviews.filter((r) => r.authorId === me).map((r) => r.bookingId); }

  // ---------- Messaging ----------
  private convoWith(a: string, b: string) {
    let c = this.w.conversations.find((x) => x.memberIds.includes(a) && x.memberIds.includes(b));
    if (!c) { c = { id: uid("c"), memberIds: [a, b], lastMessageAt: now() }; this.w.conversations.push(c); }
    return c;
  }
  private pushMessage(from: string, to: string, body: string, kind: Message["kind"], bookingId?: string) {
    const c = this.convoWith(from, to);
    const m: Message = { id: uid("m"), conversationId: c.id, senderId: from, body, kind, bookingId: bookingId ?? null, createdAt: now() };
    this.w.messages.push(m);
    c.lastMessageAt = m.createdAt; c.lastMessage = body;
    return m;
  }
  async listConversations() {
    await wait(60);
    const me = this.me();
    const blocked = this.w.blocked[me] ?? [];
    return this.w.conversations.filter((c) => c.memberIds.includes(me) && !c.memberIds.some((id) => blocked.includes(id))).sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  }
  async listMessages(cid: string) {
    const me = this.me();
    const c = this.w.conversations.find((x) => x.id === cid);
    if (!c || !c.memberIds.includes(me)) throw new BackendError("Conversation not found.");
    return this.w.messages.filter((m) => m.conversationId === cid).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  async sendMessage(to: string, body: string, opts?: { kind?: Message["kind"]; bookingId?: string }) {
    const me = this.me();
    body = body.trim();
    if (!body) throw new BackendError("Message is empty.");
    if (body.length > 2000) throw new BackendError("Messages are limited to 2,000 characters.");
    if ((this.w.blocked[to] ?? []).includes(me) || (this.w.blocked[me] ?? []).includes(to)) throw new BackendError("You can't message this member.");
    this.assertAllowed(me, to, "You can't message this member.");
    const m = this.pushMessage(me, to, body, opts?.kind ?? "text", opts?.bookingId);
    this.commit();
    return m;
  }
  subscribeToMessages() { return () => {}; }

  // ---------- Circles ----------
  async listCircles() {
    await wait(60);
    const v = this.viewerId();
    return this.w.circles.filter((c) => (v && c.memberIds.includes(v)) || this.allowed(v, c.ownerId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  private circle(id: string) { const c = this.w.circles.find((x) => x.id === id); if (!c) throw new BackendError("Circle not found."); return c; }
  async createCircle(nc: NewCircle) {
    const me = this.me();
    if (nc.maxMembers < 3 || nc.maxMembers > 6) throw new BackendError("Circles have 3–6 members.");
    if (nc.name.trim().length < 3) throw new BackendError("Give your circle a name.");
    const c: Circle = { id: uid("circle"), ...nc, ownerId: me, memberIds: [me], resources: [], nextSessionAt: null, createdAt: now() };
    this.w.circles.push(c);
    this.commit();
    return c;
  }
  async joinCircle(id: string) {
    const me = this.me(); const c = this.circle(id);
    if (c.memberIds.includes(me)) return;
    if (c.memberIds.some((m) => !canInteract(this.raw(me), this.raw(m), this.w.genderMode))) throw new BackendError("You can't join this circle.");
    if (c.memberIds.length >= c.maxMembers) throw new BackendError("This circle is full.");
    c.memberIds.push(me); this.commit();
  }
  async leaveCircle(id: string) {
    const me = this.me(); const c = this.circle(id);
    if (c.ownerId === me && c.memberIds.length > 1) throw new BackendError("Hand over or remove members before the owner leaves.");
    c.memberIds = c.memberIds.filter((m) => m !== me);
    if (!c.memberIds.length) this.w.circles = this.w.circles.filter((x) => x.id !== id);
    this.commit();
  }
  async scheduleCircleSession(id: string, at: string) {
    const me = this.me(); const c = this.circle(id);
    if (!c.memberIds.includes(me)) throw new BackendError("Join the circle first.");
    if (new Date(at) < new Date()) throw new BackendError("Pick a future time.");
    c.nextSessionAt = at; this.commit();
  }
  async addCircleResource(id: string, title: string, url: string) {
    const me = this.me(); const c = this.circle(id);
    if (!c.memberIds.includes(me)) throw new BackendError("Join the circle first.");
    if (!/^https?:\/\//i.test(url)) throw new BackendError("Links must start with http:// or https://");
    c.resources.push({ id: uid("res"), title: title.slice(0, 120), url, addedBy: me, createdAt: now() });
    this.commit();
  }

  // ---------- Safety ----------
  async reportUser(subjectId: string, reason: string, details: string, bookingId?: string) {
    const me = this.me();
    this.w.reports.push({ id: uid("rep"), reporterId: me, subjectId, reason, details: details.slice(0, 2000), bookingId: bookingId ?? null, status: "open", createdAt: now() });
    this.commit();
  }
  async blockUser(id: string) { const me = this.me(); this.w.blocked[me] = [...new Set([...(this.w.blocked[me] ?? []), id])]; this.commit(); }
  async unblockUser(id: string) { const me = this.me(); this.w.blocked[me] = (this.w.blocked[me] ?? []).filter((x) => x !== id); this.commit(); }
  async listBlocked() { return this.w.blocked[this.me()] ?? []; }

  // ---------- Admin ----------
  async getGenderMode() { return this.w.genderMode ?? DEFAULT_GENDER_MODE; }
  async adminSetGenderMode(mode: GenderMode) { this.isAdmin(); this.w.genderMode = mode; this.commit(); }
  async adminSetGender(userId: string, gender: "male" | "female") { this.isAdmin(); const p = this.raw(userId); if (p) p.gender = gender; this.commit(); }
  async adminListUsers() { this.isAdmin(); return this.w.profiles.map((p) => this.profileWithStats(p)); }
  async adminStats(): Promise<PlatformStats> {
    this.isAdmin();
    const since = Date.now() - 30 * 864e5;
    const active = new Set(this.w.bookings.filter((b) => new Date(b.createdAt).getTime() > since).flatMap((b) => [b.learnerId, b.teacherId]));
    return {
      users: this.w.profiles.length, activeUsers: active.size,
      premium: this.w.profiles.filter((p) => p.plan === "premium").length,
      bookings: this.w.bookings.length, completed: this.w.bookings.filter((b) => b.status === "completed").length,
      openReports: this.w.reports.filter((r) => r.status === "open").length,
      creditsInCirculation: balanceOf(this.w.txs),
    };
  }
  async adminListReports() { this.isAdmin(); return [...this.w.reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
  async adminResolveReport(id: string, status: "resolved" | "dismissed") { this.isAdmin(); const r = this.w.reports.find((x) => x.id === id); if (r) r.status = status; this.commit(); }
  async adminSetSuspended(userId: string, suspended: boolean) { this.isAdmin(); const p = this.w.profiles.find((x) => x.id === userId); if (p) p.suspended = suspended; this.commit(); }
  async adminSetVerified(userId: string, verified: boolean) { this.isAdmin(); const p = this.w.profiles.find((x) => x.id === userId); if (p) p.verified = verified; this.commit(); }
  async adminListAllBookings() { this.isAdmin(); return [...this.w.bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
  async adminListAllTransactions() { this.isAdmin(); return [...this.w.txs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
  async adminResolveDispute(bookingId: string, outcome: "complete" | "refund") {
    this.isAdmin();
    const b = this.booking(bookingId);
    if (b.status !== "disputed") throw new BackendError("Booking is not in dispute.");
    if (outcome === "complete") { b.status = "completed"; this.addRows(rowsOnComplete(b)); }
    else { this.addRows([{ userId: b.learnerId, bookingId: b.id, type: "hold_release", amount: b.credits, description: `Refund after dispute — ${b.skill}` }]); b.status = "cancelled"; b.cancelReason = "Refunded by moderator"; }
    this.commit();
  }
  async adminListCategories() { this.isAdmin(); return this.w.categories; }
  async adminToggleCategory(slug: string, enabled: boolean) { this.isAdmin(); const c = this.w.categories.find((x) => x.slug === slug); if (c) c.enabled = enabled; this.commit(); }
}

async function resizeToDataUrl(file: File, size: number): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.max(size / bmp.width, size / bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const w = bmp.width * scale, h = bmp.height * scale;
  ctx.drawImage(bmp, (size - w) / 2, (size - h) / 2, w, h);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export type { Booking, Circle, Conversation, CreditTx, Message, Profile, Review };
