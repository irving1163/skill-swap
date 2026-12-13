"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AuthLayout } from "@/components/AuthLayout";
import { Button, Field, ErrorBox } from "@/components/ui";
import { useApp } from "@/lib/store";
import { passwordSchema } from "@/lib/validation";

/** Landing page for the password-reset email link (Supabase signs the user in via the link). */
export default function UpdatePasswordPage() {
  const { backend, toast } = useApp();
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = passwordSchema.safeParse(pw);
    if (!p.success) return setErr(p.error.issues[0].message);
    setBusy(true);
    try { await backend.updatePassword(pw); toast("Password updated"); router.push("/dashboard"); }
    catch (e2) { setErr((e2 as Error).message); } finally { setBusy(false); }
  };
  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {err && <ErrorBox message={err} />}
        <Field label="New password" htmlFor="pw" hint="At least 8 characters, with a letter and a number."><input id="pw" type="password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
        <Button type="submit" loading={busy} className="w-full">Update password</Button>
      </form>
    </AuthLayout>
  );
}
