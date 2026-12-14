"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthLayout } from "@/components/AuthLayout";
import { Button, Field, ErrorBox } from "@/components/ui";
import { useApp, IS_DEMO } from "@/lib/store";
import { loginSchema, fieldErrors } from "@/lib/validation";
import { DEMO_LOGINS, DEMO_PASSWORD } from "@/lib/backend/demo";
import { Avatar } from "@/components/Avatar";

function LoginForm() {
  const { backend, session, me } = useApp();
  const router = useRouter();
  const next = useSearchParams().get("next") || "/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session && me) router.replace(me.onboarded && me.gender ? (next.startsWith("/") ? next : "/dashboard") : "/onboarding");
  }, [session, me, next, router]);

  const submit = async (e: React.FormEvent, creds?: { email: string; password: string }) => {
    e.preventDefault();
    const parsed = loginSchema.safeParse(creds ?? { email, password });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({}); setFormError(null); setBusy(true);
    try { await backend.signIn(parsed.data.email, parsed.data.password); }
    catch (err) { setFormError((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to continue swapping skills.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {formError && <ErrorBox message={formError} />}
        <Field label="Email" htmlFor="email" error={errors.email}>
          <input id="email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <input id="password" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <div className="text-right text-sm"><Link href="/reset-password" className="font-medium text-navy-600 hover:text-mint-600">Forgot password?</Link></div>
        <Button type="submit" loading={busy} className="w-full">Sign in</Button>
      </form>
      {IS_DEMO && (
        <div className="mt-6 border-t border-navy-50 pt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Demo mode · try a demonstration account</p>
          <div className="mt-3 space-y-2">
            {DEMO_LOGINS.map((d) => (
              <button key={d.email} disabled={busy} onClick={(e) => submit(e, { email: d.email, password: DEMO_PASSWORD })}
                className="flex w-full items-center gap-3 rounded-2xl border border-navy-100 p-3 text-left transition hover:border-mint-300 hover:bg-mint-50">
                <Avatar id={d.userId} size={36} />
                <span className="min-w-0"><span className="block text-sm font-semibold">Continue as {d.name}</span><span className="block truncate text-xs text-navy-500">{d.note}</span></span>
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="mt-6 text-center text-sm text-navy-500">New to SkillSwap? <Link href="/register" className="font-semibold text-navy-900 hover:text-mint-600">Create an account</Link></p>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
