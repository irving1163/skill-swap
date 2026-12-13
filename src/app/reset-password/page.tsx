"use client";
import Link from "next/link";
import { useState } from "react";
import { AuthLayout } from "@/components/AuthLayout";
import { Button, Field, ErrorBox } from "@/components/ui";
import { useApp, IS_DEMO } from "@/lib/store";
import { emailSchema, passwordSchema } from "@/lib/validation";

export default function ResetPasswordPage() {
  const { backend, demo } = useApp();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = emailSchema.safeParse(email);
    if (!ok.success) return setErr(ok.error.issues[0].message);
    if (IS_DEMO) { const p = passwordSchema.safeParse(pw); if (!p.success) return setErr(p.error.issues[0].message); }
    setErr(null); setBusy(true);
    try {
      if (demo) await demo.demoResetPassword(email, pw);
      else await backend.requestPasswordReset(email);
      setDone(true);
    } catch (e2) { setErr((e2 as Error).message); } finally { setBusy(false); }
  };

  return (
    <AuthLayout title="Reset your password" subtitle={IS_DEMO ? "Demo mode can’t send emails, so you can set a new password directly." : "We’ll email you a secure link to choose a new password."}>
      {done ? (
        <div className="text-center">
          <p className="text-navy-600">{IS_DEMO ? "Password updated for this demo account." : "If an account exists for that email, a reset link is on its way. It expires in 1 hour."}</p>
          <Link href="/login" className="mt-4 inline-block font-semibold text-navy-900 hover:text-mint-600">Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {err && <ErrorBox message={err} />}
          <Field label="Email" htmlFor="email"><input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
          {IS_DEMO && <Field label="New password" htmlFor="pw"><input id="pw" type="password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>}
          <Button type="submit" loading={busy} className="w-full">{IS_DEMO ? "Set new password" : "Send reset link"}</Button>
        </form>
      )}
    </AuthLayout>
  );
}
