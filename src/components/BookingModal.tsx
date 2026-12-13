"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, ShieldCheck } from "lucide-react";
import type { Profile } from "@/lib/types";
import { CREDIT_RULES, sessionCost, validateBookingTime } from "@/lib/credits";
import { useAction, useApp } from "@/lib/store";
import { Button, Field, Modal, ToggleChip } from "./ui";

function defaultDate() {
  const d = new Date(Date.now() + 3 * 864e5);
  return d.toISOString().slice(0, 10);
}

export function BookingModal({ teacher, open, onClose, initialSkill }: { teacher: Profile; open: boolean; onClose: () => void; initialSkill?: string }) {
  const { backend, session } = useApp();
  const router = useRouter();
  const { run, busy } = useAction();
  const [skill, setSkill] = useState(initialSkill ?? teacher.teaches[0]?.skill ?? "");
  const [date, setDate] = useState(defaultDate());
  const [time, setTime] = useState("18:00");
  const [mins, setMins] = useState(60);
  const canInPerson = teacher.format !== "online";
  const [format, setFormat] = useState<"online" | "in_person">(teacher.format === "in_person" ? "in_person" : "online");
  const [meetingPoint, setMeetingPoint] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const cost = useMemo(() => sessionCost(mins), [mins]);

  if (!session) {
    return (
      <Modal open={open} onClose={onClose} title="Sign in to request an exchange">
        <p className="text-navy-600">Create a free account to book sessions with {teacher.name}. New members get {CREDIT_RULES.welcomeBonus} welcome credits.</p>
        <div className="mt-5 flex gap-2"><Button onClick={() => router.push("/register")}>Create account</Button><Button variant="outline" onClick={() => router.push("/login")}>Sign in</Button></div>
      </Modal>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const startsAt = new Date(`${date}T${time}`);
    const v = validateBookingTime(startsAt);
    if (!skill) return setErr("Choose a skill.");
    if (v) return setErr(v);
    if (format === "in_person" && meetingPoint.trim().length < 3) return setErr("Suggest a public meeting place (e.g. a café or library).");
    setErr(null);
    const ok = await run(() => backend.requestBooking({ teacherId: teacher.id, skill, startsAt: startsAt.toISOString(), durationMinutes: mins, format, meetingPoint: format === "in_person" ? meetingPoint : undefined, note }), `Request sent to ${teacher.name.split(" ")[0]}`);
    if (ok) { onClose(); router.push("/bookings?tab=pending"); }
  };

  return (
    <Modal open={open} onClose={onClose} title={`Request a session with ${teacher.name.split(" ")[0]}`}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Skill" htmlFor="bk-skill">
          <select id="bk-skill" className="input" value={skill} onChange={(e) => setSkill(e.target.value)}>
            {teacher.teaches.map((t) => <option key={t.skill} value={t.skill}>{t.skill}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" htmlFor="bk-date"><input id="bk-date" type="date" className="input" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} required /></Field>
          <Field label="Time" htmlFor="bk-time"><input id="bk-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} required /></Field>
        </div>
        <div>
          <span className="label">Length</span>
          <div className="flex flex-wrap gap-2">{CREDIT_RULES.allowedDurations.map((d) => <ToggleChip key={d} on={mins === d} onClick={() => setMins(d)}>{d} min</ToggleChip>)}</div>
        </div>
        <div>
          <span className="label">Format</span>
          <div className="flex flex-wrap gap-2">
            {teacher.format !== "in_person" && <ToggleChip on={format === "online"} onClick={() => setFormat("online")}>Online</ToggleChip>}
            {canInPerson && <ToggleChip on={format === "in_person"} onClick={() => setFormat("in_person")}>In person</ToggleChip>}
          </div>
        </div>
        {format === "in_person" && (
          <Field label="Suggested public meeting place" htmlFor="bk-place" hint="Meet somewhere public — a café, library or community centre. Never share your home address.">
            <div className="relative"><MapPin className="absolute left-3 top-3 h-4 w-4 text-navy-300" /><input id="bk-place" className="input pl-9" value={meetingPoint} onChange={(e) => setMeetingPoint(e.target.value)} placeholder="e.g. British Library café, Euston Road" maxLength={200} /></div>
          </Field>
        )}
        <Field label="Message (optional)" htmlFor="bk-note"><textarea id="bk-note" className="input min-h-20" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="What would you like to focus on?" /></Field>
        <div className="rounded-2xl bg-navy-50 p-4 text-sm">
          <div className="flex justify-between font-semibold"><span>Session cost</span><span>{cost} credits</span></div>
          <p className="mt-1 flex gap-1.5 text-xs text-navy-500"><ShieldCheck className="h-4 w-4 shrink-0 text-mint-600" />Credits are reserved only when {teacher.name.split(" ")[0]} accepts, and transferred only after you both confirm the session happened. Free cancellation up to {CREDIT_RULES.freeCancellationHours}h before.</p>
        </div>
        {err && <p role="alert" className="text-sm text-coral-500">{err}</p>}
        <Button type="submit" loading={busy} className="w-full">Send request</Button>
      </form>
    </Modal>
  );
}
