"use client";
import { useState } from "react";
import { Button, Field, Modal } from "./ui";
import { useAction, useApp } from "@/lib/store";

export const REPORT_REASONS = ["Inappropriate behaviour", "Harassment", "Spam or scam", "No-show", "Fake profile", "Asked for money or contact details", "Safety concern", "Other"];

export function ReportModal({ subjectId, name, open, onClose, bookingId }: { subjectId: string; name: string; open: boolean; onClose: () => void; bookingId?: string }) {
  const { backend } = useApp();
  const { run, busy } = useAction();
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  return (
    <Modal open={open} onClose={onClose} title={`Report ${name}`}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => backend.reportUser(subjectId, reason, details, bookingId), "Report sent to our moderators. Thank you.")) onClose(); }}>
        <Field label="Reason" htmlFor="rp-reason"><select id="rp-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)}>{REPORT_REASONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
        <Field label="What happened?" htmlFor="rp-details" hint="Reports are confidential — the member won’t see who reported them."><textarea id="rp-details" className="input min-h-28" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={2000} required /></Field>
        <p className="text-xs text-navy-500">If you’re in immediate danger, contact the emergency services (999 in the UK) first.</p>
        <Button type="submit" variant="danger" loading={busy} className="w-full">Send report</Button>
      </form>
    </Modal>
  );
}

