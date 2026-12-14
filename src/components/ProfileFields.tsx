"use client";
import { useMemo, useRef, useState } from "react";
import { Camera, Plus, Search, X } from "lucide-react";
import type { Format, Level, OfferedSkill, Profile, Slot } from "@/lib/types";
import { ALL_SKILLS, CATEGORIES, LANGUAGES, LEVELS, SLOTS } from "@/lib/skills";
import { Avatar } from "./Avatar";
import { Field, ToggleChip, cn } from "./ui";
import { useApp } from "@/lib/store";

export function SkillPicker({ value, onChange, levelLabel, exclude = [] }: { value: OfferedSkill[]; onChange: (v: OfferedSkill[]) => void; levelLabel: string; exclude?: string[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState(CATEGORIES[0].slug);
  const selected = new Set(value.map((v) => v.skill));
  const options = useMemo(() => {
    const base = q ? ALL_SKILLS.filter((s) => s.toLowerCase().includes(q.toLowerCase())) : CATEGORIES.find((c) => c.slug === cat)!.skills;
    return base.filter((s) => !exclude.includes(s));
  }, [q, cat, exclude]);
  const add = (skill: string) => { if (!selected.has(skill) && value.length < 8) onChange([...value, { skill, level: "intermediate" }]); };
  const custom = q.trim() && !ALL_SKILLS.some((s) => s.toLowerCase() === q.trim().toLowerCase()) ? q.trim().replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 40) : null;

  return (
    <div>
      {value.length > 0 && (
        <ul className="mb-4 space-y-2">
          {value.map((v, i) => (
            <li key={v.skill} className="flex flex-wrap items-center gap-2 rounded-2xl bg-navy-50/70 p-2 pl-4">
              <span className="flex-1 font-medium">{v.skill}</span>
              <label className="sr-only" htmlFor={`lvl-${i}`}>{levelLabel} for {v.skill}</label>
              <select id={`lvl-${i}`} value={v.level} onChange={(e) => onChange(value.map((x, j) => j === i ? { ...x, level: e.target.value as Level } : x))} className="rounded-full border border-navy-100 bg-white px-3 py-1.5 text-sm">
                {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
              <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Remove ${v.skill}`} className="rounded-full p-1.5 text-navy-400 hover:bg-white hover:text-coral-500"><X className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-navy-300" aria-hidden />
        <input className="input pl-9" placeholder="Search skills, e.g. Spanish, Excel, Guitar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search skills" />
      </div>
      {!q && (
        <div className="-mx-1 mt-3 flex gap-1 overflow-x-auto pb-1">
          {CATEGORIES.map((c) => (
            <button type="button" key={c.slug} onClick={() => setCat(c.slug)} className={cn("shrink-0 rounded-full px-3 py-1.5 text-xs font-medium", cat === c.slug ? "bg-navy-900 text-white" : "bg-white text-navy-600 ring-1 ring-navy-100")}>{c.emoji} {c.name}</button>
          ))}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((s) => (
          <button type="button" key={s} disabled={selected.has(s)} onClick={() => add(s)}
            className={cn("inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm transition", selected.has(s) ? "border-mint-300 bg-mint-50 text-mint-800" : "border-navy-100 bg-white hover:border-navy-300")}>
            {!selected.has(s) && <Plus className="h-3.5 w-3.5" />}{s}
          </button>
        ))}
        {custom && !selected.has(custom) && <button type="button" onClick={() => { add(custom); setQ(""); }} className="inline-flex items-center gap-1 rounded-full border border-dashed border-navy-300 px-3 py-1.5 text-sm"><Plus className="h-3.5 w-3.5" />Add “{custom}”</button>}
      </div>
      {value.length >= 8 && <p className="mt-2 text-xs text-navy-400">You can list up to 8 skills.</p>}
    </div>
  );
}

export function FormatPicker({ value, onChange }: { value: Format; onChange: (f: Format) => void }) {
  const opts: { v: Format; t: string; d: string }[] = [
    { v: "online", t: "Online", d: "Video calls from anywhere" },
    { v: "in_person", t: "In person", d: "Meet locally in public places" },
    { v: "both", t: "Either", d: "Happy with both" },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3" role="radiogroup">
      {opts.map((o) => (
        <button type="button" role="radio" aria-checked={value === o.v} key={o.v} onClick={() => onChange(o.v)}
          className={cn("rounded-2xl border-2 p-4 text-left transition", value === o.v ? "border-mint-400 bg-mint-50" : "border-navy-100 bg-white hover:border-navy-200")}>
          <span className="block font-semibold">{o.t}</span><span className="text-sm text-navy-500">{o.d}</span>
        </button>
      ))}
    </div>
  );
}

export function MultiChips<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T[]; onChange: (v: T[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => <ToggleChip key={o.value} on={value.includes(o.value)} onClick={() => onChange(value.includes(o.value) ? value.filter((x) => x !== o.value) : [...value, o.value])}>{o.label}</ToggleChip>)}
    </div>
  );
}

export const SLOT_OPTIONS = SLOTS.map((s) => ({ value: s.value as Slot, label: s.label }));
export const LANGUAGE_OPTIONS = LANGUAGES.map((l) => ({ value: l, label: l }));

export function BasicsFields({ draft, set, errors, genderLocked }: { draft: Profile; set: (p: Partial<Profile>) => void; errors: Record<string, string>; genderLocked?: boolean }) {
  const { backend, toast } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const upload = async (f?: File) => {
    if (!f) return;
    setUploading(true);
    try { const url = await backend.uploadAvatar(f); set({ avatarUrl: url }); toast("Photo updated"); }
    catch (e) { toast((e as Error).message, "error"); } finally { setUploading(false); }
  };
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <Avatar id={draft.id} url={draft.avatarUrl} name={draft.name} size={80} />
        <div>
          <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-full border border-navy-200 px-4 py-2 text-sm font-semibold hover:bg-navy-50" disabled={uploading}>
            <Camera className="h-4 w-4" />{uploading ? "Uploading…" : draft.avatarUrl ? "Change photo" : "Upload photo"}
          </button>
          <p className="mt-1 text-xs text-navy-400">JPG or PNG, up to 5 MB. Optional — we’ll draw you an avatar otherwise.</p>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
        </div>
      </div>
      <Field label="Name" htmlFor="pf-name" error={errors.name}><input id="pf-name" className="input" value={draft.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Town or city" htmlFor="pf-city" error={errors.city}><input id="pf-city" className="input" value={draft.city} onChange={(e) => set({ city: e.target.value })} maxLength={80} placeholder="e.g. London" /></Field>
        <Field label="Country" htmlFor="pf-country" error={errors.country}><input id="pf-country" className="input" value={draft.country} onChange={(e) => set({ country: e.target.value })} maxLength={80} placeholder="e.g. United Kingdom" /></Field>
      </div>
      <div>
        <span className="label">Gender</span>
        {genderLocked ? (
          <p className="rounded-xl bg-navy-50 px-3.5 py-2.5 text-sm text-navy-700">{draft.gender === "female" ? "Female" : "Male"} <span className="text-navy-400">· contact a moderator to change this</span></p>
        ) : (
          <div className="flex gap-2" role="radiogroup" aria-label="Gender">
            {(["female", "male"] as const).map((g) => <ToggleChip key={g} on={draft.gender === g} onClick={() => set({ gender: g })}>{g === "female" ? "Female" : "Male"}</ToggleChip>)}
          </div>
        )}
        {errors.gender ? <p className="mt-1 text-xs text-coral-500" role="alert">{errors.gender}</p> : <p className="mt-1 text-xs text-navy-400">Never shown on your profile. Used only to connect you with members of the same gender.{!genderLocked && " You can’t change it yourself later."}</p>}
      </div>
      <Field label="Short bio" htmlFor="pf-bio" hint={`${draft.bio.length}/600 · What do you love teaching? What are you curious about?`} error={errors.bio}>
        <textarea id="pf-bio" className="input min-h-28" value={draft.bio} onChange={(e) => set({ bio: e.target.value })} maxLength={600} />
      </Field>
    </div>
  );
}
