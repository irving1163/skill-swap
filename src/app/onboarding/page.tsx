"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { Button, cn } from "@/components/ui";
import { BasicsFields, FormatPicker, LANGUAGE_OPTIONS, MultiChips, SLOT_OPTIONS, SkillPicker } from "@/components/ProfileFields";
import { useApp } from "@/lib/store";
import type { Profile } from "@/lib/types";

const STEPS = [
  { key: "basics", title: "About you", q: "Let’s start with the basics." },
  { key: "teach", title: "Teach", q: "What skills can you teach?" },
  { key: "learn", title: "Learn", q: "What skills do you want to learn?" },
  { key: "format", title: "Format", q: "Would you prefer online or in-person exchanges?" },
  { key: "availability", title: "Availability", q: "When are you usually available?" },
  { key: "languages", title: "Languages", q: "What languages do you speak?" },
] as const;

function Wizard() {
  const { me, backend, toast, reloadMe } = useApp();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Profile>(me!);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (me) setDraft((d) => ({ ...d, avatarUrl: me.avatarUrl })); }, [me]);
  const set = (p: Partial<Profile>) => setDraft((d) => ({ ...d, ...p }));

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    const k = STEPS[step].key;
    if (k === "basics") {
      if (draft.name.trim().length < 2) e.name = "Enter your name.";
      if (!draft.city.trim()) e.city = "Add your town or city (you can hide it later).";
      if (!draft.country.trim()) e.country = "Add your country.";
      if (!draft.gender) e.gender = "Choose your gender.";
    }
    if (k === "teach" && !draft.teaches.length) e.step = "Add at least one skill you can teach — everyone knows something!";
    if (k === "learn" && !draft.learns.length) e.step = "Add at least one skill you’d like to learn.";
    if (k === "availability" && !draft.availability.length) e.step = "Pick at least one time slot.";
    if (k === "languages" && !draft.languages.length) e.step = "Pick at least one language.";
    setErrors(e);
    return !Object.keys(e).length;
  };

  const next = async () => {
    if (!validate()) return;
    if (step < STEPS.length - 1) { setStep(step + 1); window.scrollTo({ top: 0 }); return; }
    setSaving(true);
    try {
      await backend.updateMyProfile({ name: draft.name.trim(), city: draft.city.trim(), country: draft.country.trim(), bio: draft.bio.trim(), teaches: draft.teaches, learns: draft.learns, format: draft.format, availability: draft.availability, languages: draft.languages, onboarded: true, ...(me!.gender ? {} : { gender: draft.gender }) });
      await reloadMe();
      toast("Profile ready — here are your matches!");
      router.push("/matches");
    } catch (e) { toast((e as Error).message, "error"); } finally { setSaving(false); }
  };

  const s = STEPS[step];
  return (
    <div className="container-x max-w-2xl py-10">
      <div className="mb-8">
        <div className="flex gap-1.5" aria-hidden>{STEPS.map((x, i) => <div key={x.key} className={cn("h-1.5 flex-1 rounded-full transition", i <= step ? "bg-mint-400" : "bg-navy-100")} />)}</div>
        <p className="mt-3 text-sm font-medium text-navy-500">Step {step + 1} of {STEPS.length} · {s.title}</p>
        <h1 className="mt-1 text-3xl font-bold">{s.q}</h1>
        {s.key === "teach" && <p className="mt-2 text-navy-500">Languages, software, cooking, a sport, an instrument… Add your level for each.</p>}
        {s.key === "learn" && <p className="mt-2 text-navy-500">Tell us your current level so we can match you with the right teacher.</p>}
      </div>
      <div className="card p-6 sm:p-8">
        {s.key === "basics" && <BasicsFields draft={draft} set={set} errors={errors} genderLocked={!!me!.gender} />}
        {s.key === "teach" && <SkillPicker value={draft.teaches} onChange={(v) => set({ teaches: v })} levelLabel="Your experience" />}
        {s.key === "learn" && <SkillPicker value={draft.learns} onChange={(v) => set({ learns: v })} levelLabel="Your current level" exclude={draft.teaches.map((t) => t.skill)} />}
        {s.key === "format" && <FormatPicker value={draft.format} onChange={(f) => set({ format: f })} />}
        {s.key === "availability" && <MultiChips options={SLOT_OPTIONS} value={draft.availability} onChange={(v) => set({ availability: v })} />}
        {s.key === "languages" && <MultiChips options={LANGUAGE_OPTIONS} value={draft.languages} onChange={(v) => set({ languages: v })} />}
        {errors.step && <p role="alert" className="mt-4 text-sm text-coral-500">{errors.step}</p>}
      </div>
      <div className="mt-6 flex justify-between">
        <Button variant="ghost" onClick={() => setStep(step - 1)} disabled={step === 0}><ArrowLeft className="h-4 w-4" />Back</Button>
        <Button onClick={next} loading={saving}>{step === STEPS.length - 1 ? <>Finish <Check className="h-4 w-4" /></> : <>Continue <ArrowRight className="h-4 w-4" /></>}</Button>
      </div>
      <p className="mt-4 text-center text-xs text-navy-400">You can change any of these later in Settings.</p>
    </div>
  );
}

export default function OnboardingPage() {
  return <RequireAuth allowUnonboarded><Wizard /></RequireAuth>;
}
