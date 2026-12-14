import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, EyeOff, Flag, HeartHandshake, MapPin, MessageSquareWarning, ShieldBan, Star } from "lucide-react";

export const metadata: Metadata = { title: "Trust, safety & community guidelines", description: "How SkillSwap keeps members safe: guidelines, meeting safely, privacy controls, reporting and moderation." };

const guidelines = [
  ["Be respectful", "Treat every member with kindness and patience. Harassment, hate speech and discrimination are never allowed."],
  ["Be honest about your skills", "List your real experience level. Don’t claim qualifications you don’t hold."],
  ["Turn up — or cancel early", "Respect people’s time. Cancel at least 24 hours ahead whenever you can."],
  ["Keep it about learning", "SkillSwap is not a dating or sales platform. No unsolicited promotion or romantic advances."],
  ["Never ask for money", "Exchanges use credits only. Requests for cash, gift cards or bank details are a red flag — report them."],
  ["Protect each other’s privacy", "Don’t share another member’s personal details, photos or messages without permission."],
];

export default function SafetyPage() {
  return (
    <div className="container-x max-w-4xl py-12 pb-28">
      <p className="text-sm font-semibold uppercase tracking-widest text-mint-600">Trust & safety</p>
      <h1 className="mt-2 text-4xl font-bold sm:text-5xl">Safe exchanges between strangers who become friends.</h1>
      <p className="mt-4 text-lg text-navy-600">SkillSwap connects people who haven’t met before. These guidelines and tools help everyone learn with confidence.</p>

      <section id="guidelines" className="mt-12 scroll-mt-24">
        <h2 className="text-2xl font-bold">Community guidelines</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {guidelines.map(([t, b]) => <div key={t} className="card p-5"><h3 className="font-sans font-semibold">{t}</h3><p className="mt-1 text-sm text-navy-600">{b}</p></div>)}
        </div>
      </section>

      <section id="meeting" className="mt-12 scroll-mt-24 rounded-4xl bg-navy-900 p-6 text-white sm:p-10">
        <h2 className="flex items-center gap-2 text-2xl font-bold"><MapPin className="h-6 w-6 text-mint-300" />Meeting in person</h2>
        <ul className="mt-5 grid gap-3 text-navy-100 sm:grid-cols-2">
          {["Always meet in a busy public place — a café, library, community centre or co-working space.", "Never meet at someone’s home for a first session, and never share your home address.", "Tell a friend where you’re going and when you expect to be back.", "Chat on SkillSwap first, and consider an online session before meeting.", "Arrange your own travel and leave whenever you feel uncomfortable.", "Trust your instincts. If something feels wrong, end the session and report it."].map((t) => <li key={t} className="flex gap-2 rounded-2xl bg-white/5 p-4 text-sm"><HeartHandshake className="h-5 w-5 shrink-0 text-mint-300" />{t}</li>)}
        </ul>
        <p className="mt-5 text-sm text-navy-200">In an emergency, call 999 (UK) or your local emergency number first.</p>
      </section>

      <section id="privacy" className="mt-12 scroll-mt-24">
        <h2 className="text-2xl font-bold">Your privacy, your controls</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {[
            [EyeOff, "Private by default", "Your email and contact details are never shown on your profile."],
            [MapPin, "Location control", "Show your city, only your country, or hide your location entirely."],
            [MessageSquareWarning, "Message control", "Choose whether everyone, only matches or nobody can message you."],
            [HeartHandshake, "Same-gender connections", "Members are connected only with others of the same gender. Your gender is never shown on your profile."],
          ].map(([I, t, b]) => { const Icon = I as typeof EyeOff; return <div key={t as string} className="card p-5"><Icon className="h-5 w-5 text-mint-500" /><h3 className="mt-3 font-sans font-semibold">{t as string}</h3><p className="mt-1 text-sm text-navy-600">{b as string}</p></div>; })}
        </div>
        <p className="mt-4 text-sm text-navy-500">Change these in <Link href="/settings" className="font-semibold underline">Settings → Privacy</Link>.</p>
      </section>

      <section id="report" className="mt-12 scroll-mt-24">
        <h2 className="text-2xl font-bold">Tools that keep the community safe</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {[
            [Flag, "Report a member", "Use “Report” on any profile. Reports are confidential and reviewed by our moderators."],
            [ShieldBan, "Block a member", "Blocked members can’t see your profile, message you or book sessions with you."],
            [BadgeCheck, "Verification status", "Verified members have had their identity checked. Profiles show whether someone is verified."],
            [Star, "Reviews after exchanges", "Only members who completed a session together can review each other."],
          ].map(([I, t, b]) => { const Icon = I as typeof Flag; return <div key={t as string} className="card flex gap-4 p-5"><Icon className="h-6 w-6 shrink-0 text-mint-500" /><div><h3 className="font-sans font-semibold">{t as string}</h3><p className="mt-1 text-sm text-navy-600">{b as string}</p></div></div>; })}
        </div>
        <p className="mt-5 text-sm text-navy-600">If a session didn’t go as agreed, open a dispute from <Link href="/bookings" className="font-semibold underline">Sessions</Link>. Credits are frozen until a moderator reviews both sides. Moderators can warn, suspend or remove accounts that break these guidelines.</p>
      </section>
    </div>
  );
}
