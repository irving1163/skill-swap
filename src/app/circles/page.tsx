"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Globe2, Link2, MapPin, Plus, Users } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Button, Card, EmptyState, ErrorBox, Field, Modal, PageHeader, Skeleton, ToggleChip, cn } from "@/components/ui";
import { useAction, useApp, useData } from "@/lib/store";
import { CATEGORIES, categoryBySlug } from "@/lib/skills";
import { fmtDate, usePeople } from "@/lib/hooks";
import type { Circle } from "@/lib/types";

function CircleDetail({ c, onClose }: { c: Circle; onClose: () => void }) {
  const { me, backend, session } = useApp();
  const router = useRouter();
  const { run, busy } = useAction();
  const people = usePeople(c.memberIds);
  const member = !!me && c.memberIds.includes(me.id);
  const full = c.memberIds.length >= c.maxMembers;
  const [when, setWhen] = useState("");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const cat = categoryBySlug(c.category);

  return (
    <Modal open onClose={onClose} title={c.name} wide>
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="chip bg-navy-50 text-navy-700">{cat?.emoji} {cat?.name}</span>
          <span className="chip bg-mint-50 text-mint-800">{c.skill}</span>
          <span className="chip bg-navy-50 text-navy-700">{c.format === "online" ? <><Globe2 className="h-3 w-3" />Online</> : <><MapPin className="h-3 w-3" />{c.city || "In person"}</>}</span>
          <span className="chip bg-navy-50 text-navy-700"><Users className="h-3 w-3" />{c.memberIds.length}/{c.maxMembers}</span>
        </div>
        <p className="text-navy-600">{c.description}</p>
        <div>
          <h3 className="mb-2 font-sans text-sm font-semibold">Members</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {c.memberIds.map((id) => (
              <li key={id}><Link href={`/profile?id=${id}`} className="flex items-center gap-2 rounded-xl p-2 hover:bg-navy-50"><Avatar id={id} url={people[id]?.avatarUrl} size={32} /><span className="text-sm font-medium">{people[id]?.name ?? "Member"}</span>{id === c.ownerId && <span className="chip ml-auto bg-sun-300/40 text-amber-900">Host</span>}</Link></li>
            ))}
            {Array.from({ length: c.maxMembers - c.memberIds.length }).map((_, i) => <li key={i} className="flex items-center gap-2 rounded-xl border border-dashed border-navy-100 p-2 text-sm text-navy-300"><span className="h-8 w-8 rounded-full bg-navy-50" />Open spot</li>)}
          </ul>
        </div>
        <div className="rounded-2xl bg-navy-50/70 p-4">
          <h3 className="flex items-center gap-2 font-sans text-sm font-semibold"><CalendarClock className="h-4 w-4 text-mint-500" />Next group session</h3>
          <p className="mt-1 text-sm text-navy-600">{c.nextSessionAt ? fmtDate(c.nextSessionAt, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "Not scheduled yet."}</p>
          {member && (
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (when) await run(() => backend.scheduleCircleSession(c.id, new Date(when).toISOString()), "Session scheduled"); }}>
              <input type="datetime-local" className="input w-auto flex-1" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Session date and time" />
              <Button size="sm" type="submit" disabled={!when} loading={busy}>Schedule</Button>
            </form>
          )}
        </div>
        <div>
          <h3 className="mb-2 font-sans text-sm font-semibold">Shared learning resources</h3>
          {member ? (
            <>
              <ul className="space-y-1.5">
                {c.resources.map((r) => <li key={r.id}><a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-2 text-sm text-navy-700 hover:underline"><Link2 className="h-4 w-4 text-mint-500" />{r.title}</a></li>)}
                {!c.resources.length && <li className="text-sm text-navy-500">No resources yet — share a useful link.</li>}
              </ul>
              <form className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]" onSubmit={async (e) => { e.preventDefault(); if (await run(() => backend.addCircleResource(c.id, title, url), "Resource shared")) { setTitle(""); setUrl(""); } }}>
                <input className="input" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required aria-label="Resource title" />
                <input className="input" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} required type="url" aria-label="Resource link" />
                <Button size="sm" type="submit" className="h-11">Add</Button>
              </form>
            </>
          ) : <p className="text-sm text-navy-500">Join the circle to see and share resources.</p>}
        </div>
        <div className="flex gap-2 border-t border-navy-50 pt-4">
          {!session ? <Button onClick={() => router.push("/login?next=/circles")}>Sign in to join</Button>
            : member ? <Button variant="outline" loading={busy} onClick={async () => { if (await run(() => backend.leaveCircle(c.id), "You left the circle")) onClose(); }}>Leave circle</Button>
              : <Button variant="accent" disabled={full} loading={busy} onClick={() => run(() => backend.joinCircle(c.id), `Welcome to ${c.name}!`)}>{full ? "Circle is full" : "Join circle"}</Button>}
        </div>
      </div>
    </Modal>
  );
}

function CreateCircle({ onClose }: { onClose: () => void }) {
  const { backend, me } = useApp();
  const { run, busy } = useAction();
  const [f, setF] = useState({ name: "", description: "", category: "languages", skill: "", format: "online" as "online" | "in_person", city: me?.city ?? "", maxMembers: 5 });
  const [err, setErr] = useState<string | null>(null);
  const skills = categoryBySlug(f.category)?.skills ?? [];
  return (
    <Modal open onClose={onClose} title="Create a SkillSwap Circle">
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        if (f.name.trim().length < 3) return setErr("Give your circle a name (3+ characters).");
        if (!f.skill) return setErr("Choose the skill your circle focuses on.");
        setErr(null);
        if (await run(() => backend.createCircle({ ...f, name: f.name.trim(), city: f.format === "in_person" ? f.city : undefined }), "Circle created!")) onClose();
      }}>
        <Field label="Circle name" htmlFor="cc-name"><input id="cc-name" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} placeholder="e.g. Spanish conversation circle" /></Field>
        <Field label="Description" htmlFor="cc-desc"><textarea id="cc-desc" className="input min-h-20" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={600} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Category" htmlFor="cc-cat"><select id="cc-cat" className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value, skill: "" })}>{CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></Field>
          <Field label="Skill" htmlFor="cc-skill"><select id="cc-skill" className="input" value={f.skill} onChange={(e) => setF({ ...f, skill: e.target.value })}><option value="">Choose…</option>{skills.map((s) => <option key={s}>{s}</option>)}</select></Field>
        </div>
        <div><span className="label">Format</span><div className="flex gap-2"><ToggleChip on={f.format === "online"} onClick={() => setF({ ...f, format: "online" })}>Online</ToggleChip><ToggleChip on={f.format === "in_person"} onClick={() => setF({ ...f, format: "in_person" })}>In person</ToggleChip></div></div>
        {f.format === "in_person" && <Field label="City" htmlFor="cc-city" hint="Meet in public places only."><input id="cc-city" className="input" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>}
        <div><span className="label">Group size (including you)</span><div className="flex gap-2">{[3, 4, 5, 6].map((n) => <ToggleChip key={n} on={f.maxMembers === n} onClick={() => setF({ ...f, maxMembers: n })}>{n}</ToggleChip>)}</div></div>
        {err && <p role="alert" className="text-sm text-coral-500">{err}</p>}
        <Button type="submit" loading={busy} className="w-full">Create circle</Button>
      </form>
    </Modal>
  );
}

export default function CirclesPage() {
  const { session, me } = useApp();
  const router = useRouter();
  const { data, loading, error } = useData((b) => b.listCircles());
  const [cat, setCat] = useState("");
  const [mine, setMine] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [create, setCreate] = useState(false);
  const list = useMemo(() => (data ?? []).filter((c) => (!cat || c.category === cat) && (!mine || (me && c.memberIds.includes(me.id)))), [data, cat, mine, me]);
  const people = usePeople((data ?? []).flatMap((c) => c.memberIds.slice(0, 4)));
  const active = data?.find((c) => c.id === open);

  return (
    <div className="container-x py-8 pb-28">
      <PageHeader title="SkillSwap Circles" subtitle="Small learning groups of 3–6 people. Practise together, share resources, stay motivated."
        action={<Button onClick={() => (session ? setCreate(true) : router.push("/login?next=/circles"))}><Plus className="h-4 w-4" />Create a circle</Button>} />
      <div className="-mx-1 mb-5 flex gap-1.5 overflow-x-auto pb-1">
        {session && <button onClick={() => setMine(!mine)} className={cn("shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold", mine ? "bg-mint-400 text-navy-950" : "bg-white text-navy-600 ring-1 ring-navy-100")}>My circles</button>}
        <button onClick={() => setCat("")} className={cn("shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold", !cat ? "bg-navy-900 text-white" : "bg-white text-navy-600 ring-1 ring-navy-100")}>All</button>
        {CATEGORIES.map((c) => <button key={c.slug} onClick={() => setCat(c.slug)} className={cn("shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold", cat === c.slug ? "bg-navy-900 text-white" : "bg-white text-navy-600 ring-1 ring-navy-100")}>{c.emoji} {c.name}</button>)}
      </div>
      {error && <ErrorBox message={error} />}
      {loading ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-56" />)}</div>
        : list.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((c) => {
              const cg = categoryBySlug(c.category);
              const full = c.memberIds.length >= c.maxMembers;
              return (
                <Card key={c.id} className="flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
                  <div className="flex items-start justify-between"><span className={cn("grid h-12 w-12 place-items-center rounded-2xl text-2xl", cg?.tint)}>{cg?.emoji}</span><span className={cn("chip", full ? "bg-navy-100 text-navy-500" : "bg-mint-50 text-mint-800")}>{full ? "Full" : `${c.maxMembers - c.memberIds.length} spot${c.maxMembers - c.memberIds.length > 1 ? "s" : ""} left`}</span></div>
                  <h2 className="mt-4 font-sans text-lg font-semibold">{c.name}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-navy-500">{c.description}</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-navy-500">
                    <span className="inline-flex items-center gap-1">{c.format === "online" ? <><Globe2 className="h-3.5 w-3.5" />Online</> : <><MapPin className="h-3.5 w-3.5" />{c.city}</>}</span>
                    {c.nextSessionAt && <span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" />{fmtDate(c.nextSessionAt, { weekday: "short", day: "numeric", month: "short" })}</span>}
                  </div>
                  <div className="mt-auto flex items-center justify-between pt-5">
                    <div className="flex -space-x-2">{c.memberIds.slice(0, 4).map((id) => <Avatar key={id} id={id} url={people[id]?.avatarUrl} size={30} ring />)}</div>
                    <Button size="sm" variant="outline" onClick={() => setOpen(c.id)}>View circle</Button>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : <EmptyState icon={<Users />} title={session ? "No circles here yet" : "Sign in to browse circles"} body={session ? "Start one and invite people learning the same skill." : "Circles are visible to members."} action={<Button size="sm" onClick={() => (session ? setCreate(true) : router.push("/login?next=/circles"))}>{session ? "Create a circle" : "Sign in"}</Button>} />}
      {active && <CircleDetail c={active} onClose={() => setOpen(null)} />}
      {create && <CreateCircle onClose={() => setCreate(false)} />}
    </div>
  );
}
