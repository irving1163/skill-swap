"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X, Compass } from "lucide-react";
import { ProfileCard } from "@/components/Cards";
import { Button, EmptyState, ErrorBox, PageHeader, Skeleton, ToggleChip, cn } from "@/components/ui";
import { useAction, useApp, useData } from "@/lib/store";
import { CATEGORIES, LANGUAGES, LEVELS, SLOTS, categoryOf, levelRank } from "@/lib/skills";
import { ruleBasedScorer } from "@/lib/matching";
import type { Level, Slot } from "@/lib/types";
import { isPremium } from "@/lib/premium";
import { LockedHint, DemoPlanToggle } from "@/components/Premium";
import Link from "next/link";

type Distance = "any" | "country" | "city";
type Mode = "any" | "online" | "in_person";

function Discover() {
  const params = useSearchParams();
  const { me, backend, session } = useApp();
  const { run } = useAction();
  const { data, loading, error } = useData((b) => b.listProfiles());
  const saved = useData((b) => (session ? b.listSaved() : Promise.resolve([] as string[])), [session?.userId]);
  const blocked = useData((b) => (session ? b.listBlocked() : Promise.resolve([] as string[])), [session?.userId]);

  const [q, setQ] = useState(params.get("q") ?? "");
  const [category, setCategory] = useState(params.get("category") ?? "");
  const [level, setLevel] = useState<Level | "">("");
  const [distance, setDistance] = useState<Distance>("any");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [minRating, setMinRating] = useState(0);
  const [language, setLanguage] = useState("");
  const [mode, setMode] = useState<Mode>("any");
  const [sort, setSort] = useState<"match" | "rating" | "new">(me ? "match" : "rating");
  const [showFilters, setShowFilters] = useState(false);

  const premium0 = isPremium(me);
  const results = useMemo(() => {
    const premium = premium0;
    const list = (data ?? []).filter((p) => p.id !== me?.id && !(blocked.data ?? []).includes(p.id));
    const term = q.trim().toLowerCase();
    const filtered = list.filter((p) => {
      if (term) {
        const hay = [p.name, p.city, p.country, p.bio, ...p.teaches.map((t) => t.skill), ...p.learns.map((t) => t.skill)].join(" ").toLowerCase();
        if (!hay.includes(term)) return false;
      }
      if (category && !p.teaches.some((t) => categoryOf(t.skill) === category)) return false;
      if (!premium) return !(mode === "online" && p.format === "in_person") && !(mode === "in_person" && p.format === "online");
      if (level && !p.teaches.some((t) => levelRank(t.level) >= levelRank(level) && (!category || categoryOf(t.skill) === category))) return false;
      if (mode === "online" && p.format === "in_person") return false;
      if (mode === "in_person" && p.format === "online") return false;
      if (distance !== "any" && me) {
        if (!p.country || p.country.toLowerCase() !== me.country.toLowerCase()) return false;
        if (distance === "city" && p.city.toLowerCase() !== me.city.toLowerCase()) return false;
      }
      if (slots.length && !slots.some((s) => p.availability.includes(s))) return false;
      if (minRating && (p.ratingCount === 0 || p.ratingAvg < minRating)) return false;
      if (language && !p.languages.includes(language)) return false;
      return true;
    });
    const scored = filtered.map((p) => ({ p, score: me ? ruleBasedScorer.score(me, p)?.score : undefined }));
    scored.sort((a, b) =>
      sort === "match" ? (b.score ?? -1) - (a.score ?? -1) || Number(b.p.plan === "premium") - Number(a.p.plan === "premium") || b.p.ratingAvg - a.p.ratingAvg
        : sort === "rating" ? b.p.ratingAvg - a.p.ratingAvg || Number(b.p.plan === "premium") - Number(a.p.plan === "premium") || b.p.ratingCount - a.p.ratingCount
          : b.p.createdAt.localeCompare(a.p.createdAt));
    return scored;
  }, [data, me, blocked.data, q, category, level, mode, distance, slots, minRating, language, sort, premium0]);

  const premium = isPremium(me);
  const activeCount = [category, mode !== "any", ...(premium ? [level, distance !== "any", slots.length, minRating, language] : [])].filter(Boolean).length;
  const clear = () => { setCategory(""); setLevel(""); setDistance("any"); setSlots([]); setMinRating(0); setLanguage(""); setMode("any"); };

  const filters = (
    <div className="space-y-5">
      <div><p className="label">Category</p>
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>{CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.emoji} {c.name}</option>)}
        </select></div>
      <div><p className="label">Online / in person</p>
        <div className="flex flex-wrap gap-2">{(["any", "online", "in_person"] as Mode[]).map((m) => <ToggleChip key={m} on={mode === m} onClick={() => setMode(m)}>{m === "any" ? "Any" : m === "online" ? "Online" : "In person"}</ToggleChip>)}</div></div>
      <fieldset disabled={!premium} className={!premium ? "space-y-5 opacity-60" : "space-y-5"} aria-describedby="adv-note">
        <legend className="mb-3 flex items-center text-xs font-semibold uppercase tracking-wide text-navy-400">Advanced filters{!premium && <LockedHint />}</legend>
      <div><p className="label">Teacher’s experience (at least)</p>
        <select className="input" value={level} onChange={(e) => setLevel(e.target.value as Level | "")} aria-label="Experience level">
          <option value="">Any level</option>{LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
        </select></div>
      <div><p className="label">Distance</p>
        <div className="flex flex-wrap gap-2">{(["any", "country", "city"] as Distance[]).map((d) => <ToggleChip key={d} on={distance === d} onClick={() => setDistance(d)}>{d === "any" ? "Anywhere" : d === "country" ? "My country" : "My city"}</ToggleChip>)}</div>
        {!me && distance !== "any" && <p className="mt-1 text-xs text-navy-400">Sign in to filter by your location.</p>}</div>
      <div><p className="label">Availability</p>
        <div className="flex flex-wrap gap-2">{SLOTS.map((s) => <ToggleChip key={s.value} on={slots.includes(s.value)} onClick={() => setSlots(slots.includes(s.value) ? slots.filter((x) => x !== s.value) : [...slots, s.value])}>{s.label}</ToggleChip>)}</div></div>
      <div><p className="label">Minimum rating</p>
        <div className="flex flex-wrap gap-2">{[0, 4, 4.5, 4.8].map((r) => <ToggleChip key={r} on={minRating === r} onClick={() => setMinRating(r)}>{r ? `${r}+ ★` : "Any"}</ToggleChip>)}</div></div>
      <div><p className="label">Speaks</p>
        <select className="input" value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language"><option value="">Any language</option>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></div>
      </fieldset>
      {!premium && <div id="adv-note" className="rounded-2xl bg-sun-300/20 p-3 text-xs text-amber-950">Filter by experience, distance, availability, rating and language with <Link href="/pricing" className="font-semibold underline">Premium</Link>.<div className="mt-2"><DemoPlanToggle compact /></div></div>}
      {activeCount > 0 && <button onClick={clear} className="text-sm font-semibold text-coral-500">Clear all filters</button>}
    </div>
  );

  return (
    <div className="container-x py-8 pb-28">
      <PageHeader title="Discover" subtitle="Find people, skills and places to learn — online or near you." />
      <div className="sticky top-16 z-30 -mx-4 mb-6 bg-[#F6F8FB]/90 px-4 py-3 backdrop-blur sm:mx-0 sm:px-0">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-3.5 h-5 w-5 text-navy-300" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search skills, people or locations…" aria-label="Search" className="h-12 w-full rounded-full border border-navy-100 bg-white pl-12 pr-10 text-sm shadow-card focus:border-mint-400 focus:outline-none focus:ring-4 focus:ring-mint-100" />
            {q && <button onClick={() => setQ("")} aria-label="Clear search" className="absolute right-3 top-3 rounded-full p-1 text-navy-400 hover:bg-navy-50"><X className="h-4 w-4" /></button>}
          </div>
          <Button variant="outline" className="h-12 lg:hidden" onClick={() => setShowFilters(true)} aria-label="Filters"><SlidersHorizontal className="h-4 w-4" />{activeCount > 0 && <span className="rounded-full bg-navy-900 px-1.5 text-xs text-white">{activeCount}</span>}</Button>
        </div>
        <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto pb-1">
          <button onClick={() => setCategory("")} className={cn("shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold", !category ? "bg-navy-900 text-white" : "bg-white text-navy-600 ring-1 ring-navy-100")}>All</button>
          {CATEGORIES.map((c) => <button key={c.slug} onClick={() => setCategory(category === c.slug ? "" : c.slug)} className={cn("shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold", category === c.slug ? "bg-navy-900 text-white" : "bg-white text-navy-600 ring-1 ring-navy-100")}>{c.emoji} {c.name}</button>)}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block"><div className="card sticky top-48 p-5">{filters}</div></aside>
        <div>
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-sm text-navy-500" aria-live="polite">{loading ? "Loading members…" : `${results.length} member${results.length === 1 ? "" : "s"}`}</p>
            <label className="flex items-center gap-2 text-sm text-navy-500">Sort
              <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="rounded-full border border-navy-100 bg-white px-3 py-1.5 text-sm text-navy-800">
                {me && <option value="match">Best match</option>}<option value="rating">Top rated</option><option value="new">Newest</option>
              </select>
            </label>
          </div>
          {error && <ErrorBox message={error} />}
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-64" />)}</div>
          ) : results.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {results.map(({ p, score }) => (
                <ProfileCard key={p.id} p={p} score={score} saved={(saved.data ?? []).includes(p.id)} onSave={session ? () => run(() => backend.toggleSaved(p.id)) : undefined} />
              ))}
            </div>
          ) : (
            !session ? <EmptyState icon={<Compass />} title="Sign in to browse members" body="Create a free account to see members and find your matches." action={<Link href="/register" className="font-semibold text-navy-900 underline">Create an account</Link>} /> :
            <EmptyState icon={<Compass />} title="No one matches those filters" body="Try a broader search or clear some filters." action={<Button variant="outline" size="sm" onClick={() => { clear(); setQ(""); }}>Reset search</Button>} />
          )}
        </div>
      </div>

      {showFilters && (
        <div className="fixed inset-0 z-[80] flex items-end bg-navy-950/40 lg:hidden" onClick={(e) => e.target === e.currentTarget && setShowFilters(false)}>
          <div role="dialog" aria-label="Filters" className="max-h-[85vh] w-full animate-fade-up overflow-y-auto rounded-t-4xl bg-white p-6">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-semibold">Filters</h2><button onClick={() => setShowFilters(false)} aria-label="Close filters"><X /></button></div>
            {filters}
            <Button className="mt-6 w-full" onClick={() => setShowFilters(false)}>Show {results.length} results</Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DiscoverPage() {
  return <Suspense><Discover /></Suspense>;
}
