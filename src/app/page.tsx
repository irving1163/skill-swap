import Link from "next/link";
import { ArrowRight, BadgeCheck, Briefcase, Clock, FolderHeart, HandCoins, Handshake, Quote, Search, Sparkles, UserPlus, Users, Wallet, GraduationCap } from "lucide-react";
import { HeroVisual } from "@/components/HeroVisual";
import { ButtonLink } from "@/components/ui";
import { ProfileCard } from "@/components/Cards";
import { CATEGORIES } from "@/lib/skills";
import { demoProfilesWithStats } from "@/lib/backend/demo-data";

const steps = [
  { icon: UserPlus, title: "Create your profile", body: "Tell us what you can teach and what you want to learn." },
  { icon: Search, title: "Find your match", body: "Discover people with complementary skills and interests." },
  { icon: Handshake, title: "Exchange knowledge", body: "Arrange online or in-person sessions." },
  { icon: GraduationCap, title: "Grow together", body: "Earn credits, learn new skills and build your reputation." },
];

const why = [
  { icon: Wallet, title: "Learn without expensive lessons", body: "Pay with time and knowledge, not money. Teach an hour, learn an hour." },
  { icon: HandCoins, title: "Teach skills you already have", body: "That language you grew up speaking or your Excel wizardry is valuable to someone." },
  { icon: Users, title: "Meet interesting people", body: "Connect with curious, generous people in your city and around the world." },
  { icon: Briefcase, title: "Improve career opportunities", body: "Pick up in-demand skills and practise explaining what you know." },
  { icon: Clock, title: "Learn at your own pace", body: "Book 30 minutes or two hours, weekly or whenever suits you." },
  { icon: FolderHeart, title: "Build a portfolio of skills", body: "Your Skills Passport records every exchange, hour and achievement." },
];

const testimonials = [
  { quote: "I swapped Arabic conversation for Figma lessons. Six weeks in, I designed the logo for my own tutoring business.", name: "Illustrative example", role: "Language teacher → learning design" },
  { quote: "Teaching Python made me realise how much I knew. Learning Spanish in return made my commute the best part of my day.", name: "Illustrative example", role: "Developer → learning Spanish" },
  { quote: "The circles are my favourite part — five of us meet every Sunday to practise photography in different parts of the city.", name: "Illustrative example", role: "Photography circle member" },
];

export default function Home() {
  const featured = demoProfilesWithStats().filter((p) => ["demo-amira", "demo-leo", "demo-kwame", "demo-priya"].includes(p.id));
  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-mint-200/40 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -left-32 top-40 h-[380px] w-[380px] rounded-full bg-sky-200/40 blur-3xl" />
        <div className="container-x relative grid items-center gap-12 pb-16 pt-12 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-20">
          <div className="animate-fade-up">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-navy-700 shadow-card ring-1 ring-navy-900/5">
              <Sparkles className="h-3.5 w-3.5 text-mint-500" /> Share what you know. Learn what you don’t.
            </p>
            <h1 className="text-[2.6rem] font-extrabold leading-[1.02] text-navy-950 sm:text-6xl lg:text-7xl">
              Your skills are worth <span className="relative whitespace-nowrap text-mint-600">more<svg viewBox="0 0 200 20" className="absolute -bottom-2 left-0 w-full" aria-hidden><path d="M3 14 C 50 4, 150 4, 197 12" stroke="#1FC99A" strokeWidth="6" fill="none" strokeLinecap="round" /></svg></span> than you think.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-navy-600">Teach what you know. Learn what you’ve always wanted. Connect with people who help you grow.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/register" size="lg">Get Started – It’s Free <ArrowRight className="h-4 w-4" /></ButtonLink>
              <ButtonLink href="/discover" size="lg" variant="outline">Explore Skills</ButtonLink>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-navy-500">
              <span className="inline-flex items-center gap-1.5"><BadgeCheck className="h-4 w-4 text-mint-500" /> Free to join</span>
              <span className="inline-flex items-center gap-1.5"><BadgeCheck className="h-4 w-4 text-mint-500" /> 40 welcome credits</span>
              <span className="inline-flex items-center gap-1.5"><BadgeCheck className="h-4 w-4 text-mint-500" /> Online or in person</span>
            </div>
          </div>
          <HeroVisual />
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="scroll-mt-20 py-16 sm:py-24">
        <div className="container-x">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-widest text-mint-600">How it works</p>
            <h2 className="mt-2 text-3xl font-bold sm:text-5xl">Four steps from “I wish I could” to “I can”.</h2>
          </div>
          <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="card relative overflow-hidden p-6">
                <span className="absolute -right-2 -top-6 font-display text-[7rem] font-extrabold leading-none text-navy-50">{i + 1}</span>
                <div className="relative">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-navy-900 text-mint-300"><s.icon className="h-6 w-6" /></div>
                  <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-navy-400">Step {i + 1}</p>
                  <h3 className="mt-1 text-xl font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm text-navy-600">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* POPULAR SKILLS */}
      <section className="bg-white py-16 sm:py-24">
        <div className="container-x">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-semibold uppercase tracking-widest text-mint-600">Popular skills</p>
              <h2 className="mt-2 text-3xl font-bold sm:text-5xl">What will you swap?</h2>
            </div>
            <Link href="/discover" className="inline-flex items-center gap-1 font-semibold text-navy-700 hover:text-mint-600">Browse everything <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
            {CATEGORIES.map((c) => (
              <Link key={c.slug} href={`/discover?category=${c.slug}`} className={`group rounded-3xl ${c.tint} p-5 ring-1 ring-navy-900/5 transition hover:-translate-y-0.5 hover:shadow-card`}>
                <span className="text-3xl" aria-hidden>{c.emoji}</span>
                <h3 className="mt-3 font-sans text-base font-semibold">{c.name}</h3>
                <p className="mt-0.5 text-sm text-navy-500">{c.blurb}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-navy-700 opacity-0 transition group-hover:opacity-100">Explore <ArrowRight className="h-3 w-3" /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* WHY */}
      <section className="py-16 sm:py-24">
        <div className="container-x grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="text-sm font-semibold uppercase tracking-widest text-mint-600">Why SkillSwap?</p>
            <h2 className="mt-2 text-3xl font-bold sm:text-5xl">Learning shouldn’t depend on your bank balance.</h2>
            <p className="mt-4 text-navy-600">Everyone is an expert in something. SkillSwap turns what you already know into a way to learn everything else.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {why.map((w) => (
              <div key={w.title} className="card p-6">
                <w.icon className="h-6 w-6 text-mint-500" />
                <h3 className="mt-4 font-sans text-lg font-semibold">{w.title}</h3>
                <p className="mt-1.5 text-sm text-navy-600">{w.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURED MEMBERS */}
      <section className="bg-white py-16 sm:py-24">
        <div className="container-x">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-widest text-mint-600">Featured community members</p>
              <h2 className="mt-2 text-3xl font-bold sm:text-5xl">Meet the swappers.</h2>
            </div>
            <p className="max-w-sm rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">These are <strong>demonstration profiles</strong> showing how SkillSwap works. Real members will appear here once they join.</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((p) => <ProfileCard key={p.id} p={p} />)}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="py-16 sm:py-24">
        <div className="container-x">
          <h2 className="text-center text-3xl font-bold sm:text-5xl">What a great swap feels like</h2>
          <p className="mx-auto mt-3 max-w-lg text-center text-sm text-navy-500">Illustrative examples of the experience we’re building — not real customer reviews.</p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {testimonials.map((t, i) => (
              <figure key={i} className={`card p-7 ${i === 1 ? "md:-translate-y-4 bg-navy-900 text-white ring-0" : ""}`}>
                <Quote className={`h-8 w-8 ${i === 1 ? "text-mint-300" : "text-mint-400"}`} aria-hidden />
                <blockquote className="mt-4 text-lg leading-relaxed">“{t.quote}”</blockquote>
                <figcaption className={`mt-6 text-sm ${i === 1 ? "text-navy-200" : "text-navy-500"}`}><span className="font-semibold">{t.name}</span> · {t.role}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="container-x">
        <div className="grain relative overflow-hidden rounded-[2.5rem] bg-navy-900 px-6 py-16 text-center text-white sm:px-16 sm:py-20">
          <div aria-hidden className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-mint-400/20 blur-3xl" />
          <div aria-hidden className="absolute -bottom-24 -right-10 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl" />
          <h2 className="relative mx-auto max-w-3xl text-3xl font-bold sm:text-6xl">One skill can change your future. <span className="text-mint-300">What’s yours?</span></h2>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink href="/register" size="lg" variant="accent">Get Started – It’s Free</ButtonLink>
            <ButtonLink href="/discover" size="lg" className="bg-white/10 text-white hover:bg-white/20">Explore Skills</ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
