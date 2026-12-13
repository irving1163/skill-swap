"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MailCheck } from "lucide-react";
import { AuthLayout } from "@/components/AuthLayout";
import { Button, Field, ErrorBox } from "@/components/ui";
import { useApp, IS_DEMO } from "@/lib/store";
import { registerSchema, fieldErrors } from "@/lib/validation";
import { CREDIT_RULES } from "@/lib/credits";

export default function RegisterPage() {
  const { backend, session } = useApp();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", agree: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);

  useEffect(() => { if (session) router.replace("/onboarding"); }, [session, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({}); setFormError(null); setBusy(true);
    try {
      const r = await backend.signUp(parsed.data.email, parsed.data.password, parsed.data.name);
      if (r.needsEmailConfirmation) setCheckEmail(true);
    } catch (err) { setFormError((err as Error).message); }
    finally { setBusy(false); }
  };

  if (checkEmail) return (
    <AuthLayout title="Check your inbox">
      <div className="text-center"><MailCheck className="mx-auto h-10 w-10 text-mint-500" /><p className="mt-3 text-navy-600">We’ve sent a confirmation link to <strong>{form.email}</strong>. Click it to activate your account and set up your profile.</p></div>
    </AuthLayout>
  );

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: k === "agree" ? e.target.checked : e.target.value }));

  return (
    <AuthLayout title="Join SkillSwap" subtitle={`Free forever. Start with ${CREDIT_RULES.welcomeBonus} welcome credits.`}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {formError && <ErrorBox message={formError} />}
        {IS_DEMO && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">Demo mode: your account is stored only in this browser. Don’t reuse a real password.</p>}
        <Field label="Full name" htmlFor="name" error={errors.name}><input id="name" autoComplete="name" className="input" value={form.name} onChange={set("name")} /></Field>
        <Field label="Email" htmlFor="email" error={errors.email}><input id="email" type="email" autoComplete="email" className="input" value={form.email} onChange={set("email")} /></Field>
        <Field label="Password" htmlFor="password" error={errors.password} hint="At least 8 characters, with a letter and a number."><input id="password" type="password" autoComplete="new-password" className="input" value={form.password} onChange={set("password")} /></Field>
        <div>
          <label className="flex items-start gap-2.5 text-sm text-navy-600">
            <input type="checkbox" className="mt-0.5 h-4 w-4 rounded accent-mint-500" checked={form.agree} onChange={set("agree")} />
            <span>I agree to the <Link href="/safety" className="font-semibold text-navy-900 underline-offset-2 hover:underline" target="_blank">community guidelines</Link> and understand credits have no cash value.</span>
          </label>
          {errors.agree && <p className="mt-1 text-xs text-coral-500" role="alert">{errors.agree}</p>}
        </div>
        <Button type="submit" loading={busy} className="w-full">Create my account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-navy-500">Already a member? <Link href="/login" className="font-semibold text-navy-900 hover:text-mint-600">Sign in</Link></p>
    </AuthLayout>
  );
}
