"use client";
import { useMemo, useState } from "react";
import { Info, Sparkles } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { MatchCard } from "@/components/Cards";
import { BookingModal } from "@/components/BookingModal";
import { ButtonLink, EmptyState, ErrorBox, PageHeader, Skeleton, Tabs } from "@/components/ui";
import { useMatches } from "@/lib/hooks";
import type { Profile } from "@/lib/types";

function Matches() {
  const { matches, loading, error } = useMatches();
  const [tab, setTab] = useState<"all" | "mutual" | "teachers" | "students">("all");
  const [booking, setBooking] = useState<{ p: Profile; skill: string } | null>(null);
  const list = useMemo(() => matches.filter((m) =>
    tab === "all" ? true : tab === "mutual" ? m.mutual : tab === "teachers" ? m.theyTeachYou.length > 0 : m.youTeachThem.length > 0), [matches, tab]);

  return (
    <div className="container-x py-8 pb-28">
      <PageHeader title="Your matches" subtitle="Members whose skills complement yours, ranked by compatibility." />
      <details className="mb-6 rounded-2xl bg-white p-4 text-sm text-navy-600 ring-1 ring-navy-900/5">
        <summary className="flex cursor-pointer items-center gap-2 font-semibold text-navy-800"><Info className="h-4 w-4 text-mint-500" />How is the score calculated?</summary>
        <p className="mt-3">Scores come from a transparent, rule-based algorithm (not AI). We look at: skills you can teach each other (up to 50 pts — exact matches count most, related skills in the same category count a little), whether the teacher is ahead of the learner’s level (10), online/in-person compatibility (10), location (10), overlapping availability (10) and a shared language (10). Without a shared language, scores are capped at 40%.</p>
      </details>
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: "all", label: "All", count: matches.length },
        { value: "mutual", label: "Perfect swaps", count: matches.filter((m) => m.mutual).length },
        { value: "teachers", label: "Can teach me", count: matches.filter((m) => m.theyTeachYou.length).length },
        { value: "students", label: "Want my skills", count: matches.filter((m) => m.youTeachThem.length).length },
      ]} />
      {error && <ErrorBox message={error} />}
      {loading ? <div className="grid gap-4 md:grid-cols-2">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-56" />)}</div>
        : list.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {list.map((m) => <MatchCard key={m.profile.id} m={m} onBook={() => setBooking({ p: m.profile, skill: m.theyTeachYou[0] })} />)}
          </div>
        ) : <EmptyState icon={<Sparkles />} title="No matches in this view" body="Try adding more skills you can teach or want to learn — every extra skill opens up new matches." action={<ButtonLink href="/settings" size="sm">Update my skills</ButtonLink>} />}
      {booking && <BookingModal open teacher={booking.p} initialSkill={booking.skill} onClose={() => setBooking(null)} />}
    </div>
  );
}

export default function MatchesPage() {
  return <RequireAuth><Matches /></RequireAuth>;
}
