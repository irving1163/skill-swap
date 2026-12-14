"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RequireAuth } from "@/components/RequireAuth";
import { Avatar } from "@/components/Avatar";
import { BasicsFields, FormatPicker, LANGUAGE_OPTIONS, MultiChips, SLOT_OPTIONS, SkillPicker } from "@/components/ProfileFields";
import { Button, Card, ErrorBox, Field, PageHeader, Tabs, cn } from "@/components/ui";
import { useAction, useApp, useData, IS_DEMO } from "@/lib/store";
import { emailSchema, passwordSchema } from "@/lib/validation";
import { usePeople } from "@/lib/hooks";
import type { PrivacySettings, Profile } from "@/lib/types";
import { COVER_THEMES, MAX_LINKS, isPremium, validLink } from "@/lib/premium";
import { DemoPlanToggle, PremiumBadge, PremiumLock } from "@/components/Premium";
import { Plus, X, Users as UsersIcon } from "lucide-react";

type Tab = "profile" | "skills" | "privacy" | "account" | "blocked";

function Section({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return <Card className="p-6"><h2 className="font-sans text-lg font-semibold">{title}</h2>{desc && <p className="mt-0.5 text-sm text-navy-500">{desc}</p>}<div className="mt-5">{children}</div></Card>;
}

function Radio<T extends string>({ value, onChange, options, name }: { value: T; onChange: (v: T) => void; options: { v: T; label: string; desc?: string }[]; name: string }) {
  return (
    <div className="space-y-2" role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <label key={o.v} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition", value === o.v ? "border-mint-400 bg-mint-50/60" : "border-navy-100 hover:border-navy-200")}>
          <input type="radio" name={name} checked={value === o.v} onChange={() => onChange(o.v)} className="mt-1 accent-mint-500" />
          <span><span className="block text-sm font-semibold">{o.label}</span>{o.desc && <span className="text-xs text-navy-500">{o.desc}</span>}</span>
        </label>
      ))}
    </div>
  );
}

function Settings() {
  const params = useSearchParams();
  const { me, session, backend, toast, refresh } = useApp();
  const router = useRouter();
  const { run, busy } = useAction();
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) || "profile");
  const [draft, setDraft] = useState<Profile>(me!);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => { setDraft((d) => ({ ...d, avatarUrl: me!.avatarUrl })); }, [me]);
  const set = (p: Partial<Profile>) => setDraft((d) => ({ ...d, ...p }));
  const setPrivacy = (p: Partial<PrivacySettings>) => setDraft((d) => ({ ...d, privacy: { ...d.privacy, ...p } }));

  const save = async () => {
    const e: Record<string, string> = {};
    if (draft.name.trim().length < 2) e.name = "Enter your name.";
    if (!draft.teaches.length) e.skills = "Keep at least one skill you can teach.";
    if (!draft.learns.length) e.skills = "Keep at least one skill you want to learn.";
    if ((draft.links ?? []).some((l) => !validLink(l.url))) e.links = "Links must be full web addresses starting with https://";
    setErrors(e);
    if (Object.keys(e).length) return toast(Object.values(e)[0], "error");
    await run(() => backend.updateMyProfile({ name: draft.name.trim(), city: draft.city.trim(), country: draft.country.trim(), bio: draft.bio.trim(), teaches: draft.teaches, learns: draft.learns, format: draft.format, availability: draft.availability, languages: draft.languages, privacy: draft.privacy, sameGenderOnly: !!draft.sameGenderOnly,
      ...(me!.gender ? {} : draft.gender ? { gender: draft.gender } : {}),
      ...(isPremium(me) ? { headline: (draft.headline ?? "").trim(), coverTheme: draft.coverTheme ?? "navy", links: (draft.links ?? []).filter((l) => l.url.trim()) } : {}) }), "Changes saved");
  };

  const [email, setEmail] = useState(session!.email);
  const [pw, setPw] = useState("");
  const [accErr, setAccErr] = useState<string | null>(null);
  const blocked = useData((b) => b.listBlocked());
  const genderMode = useData((b) => b.getGenderMode());
  const blockedPeople = usePeople(blocked.data ?? []);

  const saveBar = (
    <div className="sticky bottom-20 z-20 mt-6 flex justify-end lg:bottom-4">
      <Button onClick={save} loading={busy} className="shadow-lift">Save changes</Button>
    </div>
  );

  return (
    <div className="container-x max-w-3xl py-8 pb-28">
      <PageHeader title="Settings" subtitle="Manage your profile, skills, privacy and account." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "profile", label: "Profile" }, { value: "skills", label: "Skills & preferences" }, { value: "privacy", label: "Privacy" }, { value: "account", label: "Account" }, { value: "blocked", label: "Blocked" }]} />

      {tab === "profile" && (
        <div className="space-y-5">
          <Section title="Your profile" desc="This is what other members see."><BasicsFields draft={draft} set={set} errors={errors} genderLocked={!!me!.gender} /></Section>
          {isPremium(me) ? (
            <Section title="Customise your profile" desc="Stand out with a headline, cover colour and portfolio links.">
              <div className="space-y-5">
                <Field label="Headline" htmlFor="pf-headline" hint={`${(draft.headline ?? "").length}/90 · Shown under your name, e.g. “Arabic tutor & aspiring brand designer”`}>
                  <input id="pf-headline" className="input" maxLength={90} value={draft.headline ?? ""} onChange={(e) => set({ headline: e.target.value })} />
                </Field>
                <div>
                  <span className="label">Cover colour</span>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cover colour">
                    {COVER_THEMES.map((t) => (
                      <button key={t.value} type="button" role="radio" aria-checked={(draft.coverTheme ?? "navy") === t.value} onClick={() => set({ coverTheme: t.value })}
                        className={cn("flex flex-col items-center gap-1 rounded-2xl p-1.5 text-xs", (draft.coverTheme ?? "navy") === t.value ? "ring-2 ring-mint-400" : "ring-1 ring-navy-100")}>
                        <span className={cn("block h-10 w-16 rounded-xl", t.cls)} />{t.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="label">Portfolio links (up to {MAX_LINKS})</span>
                  <div className="space-y-2">
                    {(draft.links ?? []).map((l, i) => (
                      <div key={i} className="grid grid-cols-[1fr_2fr_auto] gap-2">
                        <input className="input" placeholder="Label" maxLength={40} value={l.label} aria-label={`Link ${i + 1} label`} onChange={(e) => set({ links: draft.links!.map((x, j) => j === i ? { ...x, label: e.target.value } : x) })} />
                        <input className="input" placeholder="https://…" type="url" value={l.url} aria-label={`Link ${i + 1} address`} onChange={(e) => set({ links: draft.links!.map((x, j) => j === i ? { ...x, url: e.target.value } : x) })} />
                        <button type="button" aria-label="Remove link" className="rounded-full p-2 text-navy-400 hover:text-coral-500" onClick={() => set({ links: draft.links!.filter((_, j) => j !== i) })}><X className="h-4 w-4" /></button>
                      </div>
                    ))}
                    {(draft.links ?? []).length < MAX_LINKS && <Button type="button" size="sm" variant="outline" onClick={() => set({ links: [...(draft.links ?? []), { label: "", url: "" }] })}><Plus className="h-4 w-4" />Add link</Button>}
                    {errors.links && <p role="alert" className="text-xs text-coral-500">{errors.links}</p>}
                  </div>
                </div>
              </div>
            </Section>
          ) : <PremiumLock feature="customisation">Add a headline, a cover colour and up to three portfolio links to your profile.</PremiumLock>}
          {saveBar}
        </div>
      )}

      {tab === "skills" && (
        <div className="space-y-5">
          {errors.skills && <ErrorBox message={errors.skills} />}
          <Section title="Skills you can teach" desc="Add your experience level for each."><SkillPicker value={draft.teaches} onChange={(v) => set({ teaches: v })} levelLabel="Your experience" /></Section>
          <Section title="Skills you want to learn" desc="Your current level helps us match you with the right teacher."><SkillPicker value={draft.learns} onChange={(v) => set({ learns: v })} levelLabel="Your current level" exclude={draft.teaches.map((t) => t.skill)} /></Section>
          <Section title="Online or in person?"><FormatPicker value={draft.format} onChange={(f) => set({ format: f })} /></Section>
          <Section title="Availability"><MultiChips options={SLOT_OPTIONS} value={draft.availability} onChange={(v) => set({ availability: v })} /></Section>
          <Section title="Languages you speak"><MultiChips options={LANGUAGE_OPTIONS} value={draft.languages} onChange={(v) => set({ languages: v })} /></Section>
          {saveBar}
        </div>
      )}

      {tab === "privacy" && (
        <div className="space-y-5">
          {genderMode.data === 2 && (
            <div className="flex gap-3 rounded-2xl bg-mint-50 p-4 text-sm text-mint-900 ring-1 ring-mint-200"><UsersIcon className="h-5 w-5 shrink-0" />SkillSwap connects members only with others of the same gender. You’ll only see, message, book and join circles with members of your gender.</div>
          )}
          {genderMode.data === 1 && (
            <Section title="Who you connect with">
              <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-navy-100 p-4">
                <span><span className="block text-sm font-semibold">Only connect me with members of my gender</span><span className="text-xs text-navy-500">You’ll only see, message, book and join circles with members of the same gender, and they’ll only see you.</span></span>
                <input type="checkbox" role="switch" checked={!!draft.sameGenderOnly} onChange={(e) => set({ sameGenderOnly: e.target.checked })} className="mt-1 h-5 w-5 accent-mint-500" />
              </label>
            </Section>
          )}
          <Section title="Location" desc="Your exact address is never collected or shown.">
            <Radio name="Location visibility" value={draft.privacy.showLocation} onChange={(v) => setPrivacy({ showLocation: v })} options={[{ v: "city", label: "Show my city and country" }, { v: "country", label: "Show only my country" }, { v: "hidden", label: "Hide my location", desc: "Location-based matching will be less accurate." }]} />
          </Section>
          <Section title="Who can message me">
            <Radio name="Messaging" value={draft.privacy.allowMessagesFrom} onChange={(v) => setPrivacy({ allowMessagesFrom: v })} options={[{ v: "everyone", label: "Any member" }, { v: "matches", label: "Only members I match with" }, { v: "nobody", label: "Nobody", desc: "People can still send you exchange requests." }]} />
          </Section>
          <Section title="Visibility">
            <div className="space-y-3">
              {([["showProfileToGuests", "Show my profile to signed-out visitors", "Turn off to only be visible to signed-in members."], ["showPassportPublicly", "Make my Skills Passport public", "Anyone with the link can view your passport."]] as const).map(([k, l, d]) => (
                <label key={k} className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-navy-100 p-4">
                  <span><span className="block text-sm font-semibold">{l}</span><span className="text-xs text-navy-500">{d}</span></span>
                  <input type="checkbox" role="switch" checked={draft.privacy[k]} onChange={(e) => setPrivacy({ [k]: e.target.checked })} className="mt-1 h-5 w-5 accent-mint-500" />
                </label>
              ))}
            </div>
          </Section>
          <p className="px-1 text-xs text-navy-500">Your email address is never displayed to other members.</p>
          {saveBar}
        </div>
      )}

      {tab === "account" && (
        <div className="space-y-5">
          {accErr && <ErrorBox message={accErr} />}
          <Section title="Email address" desc={IS_DEMO ? undefined : "We’ll send a confirmation link to the new address."}>
            <form className="flex flex-col gap-2 sm:flex-row" onSubmit={async (e) => { e.preventDefault(); const r = emailSchema.safeParse(email); if (!r.success) return setAccErr(r.error.issues[0].message); setAccErr(null); await run(() => backend.updateEmail(r.data), IS_DEMO ? "Email updated" : "Check your new inbox to confirm"); }}>
              <input className="input flex-1" type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" autoComplete="email" />
              <Button type="submit" variant="outline" loading={busy}>Update email</Button>
            </form>
          </Section>
          <Section title="Change password">
            <form className="flex flex-col gap-2 sm:flex-row" onSubmit={async (e) => { e.preventDefault(); const r = passwordSchema.safeParse(pw); if (!r.success) return setAccErr(r.error.issues[0].message); setAccErr(null); if (await run(() => backend.updatePassword(pw), "Password updated")) setPw(""); }}>
              <input className="input flex-1" type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" aria-label="New password" autoComplete="new-password" />
              <Button type="submit" variant="outline" loading={busy}>Update password</Button>
            </form>
          </Section>
          <Section title="Membership">
            <p className="flex items-center gap-2 text-sm text-navy-600">You’re on the <strong>{isPremium(me) ? "Premium" : "Free"}</strong> plan.{isPremium(me) && <PremiumBadge />}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {isPremium(me) && !IS_DEMO
                ? <Button variant="outline" loading={busy} onClick={() => run(async () => {
                    const res = await fetch("/api/stripe/portal", { method: "POST", headers: { Authorization: `Bearer ${(await backend.accessToken()) ?? ""}` } });
                    const body = await res.json();
                    if (!res.ok) throw new Error(body.error ?? "Couldn’t open billing");
                    window.location.href = body.url;
                  })}>Manage subscription & billing</Button>
                : <Button variant="soft" onClick={() => router.push("/pricing")}>View plans</Button>}
              <DemoPlanToggle />
            </div>
            {isPremium(me) && !IS_DEMO && <p className="mt-2 text-xs text-navy-400">Update your card, download invoices or cancel anytime in Stripe’s secure billing portal.</p>}
          </Section>
          <Section title="Delete account" desc="Permanently delete your profile, messages and credit history. This can’t be undone.">
            <Button variant="danger" onClick={async () => { if (prompt("Type DELETE to permanently delete your account") === "DELETE") { if (await run(() => backend.deleteAccount(), "Account deleted")) { refresh(); router.push("/"); } } }}>Delete my account</Button>
          </Section>
        </div>
      )}

      {tab === "blocked" && (
        <Section title="Blocked members" desc="Blocked members can’t message you, book you or see your profile.">
          <ul className="space-y-2">
            {(blocked.data ?? []).map((id) => (
              <li key={id} className="flex items-center gap-3 rounded-2xl bg-navy-50/60 p-3">
                <Avatar id={id} url={blockedPeople[id]?.avatarUrl} size={36} /><span className="flex-1 text-sm font-medium">{blockedPeople[id]?.name ?? "Member"}</span>
                <Button size="sm" variant="outline" onClick={() => run(() => backend.unblockUser(id), "Unblocked")}>Unblock</Button>
              </li>
            ))}
            {!blocked.data?.length && <li className="text-sm text-navy-500">You haven’t blocked anyone.</li>}
          </ul>
        </Section>
      )}
    </div>
  );
}

export default function SettingsPage() {
  return <RequireAuth><Suspense><Settings /></Suspense></RequireAuth>;
}
