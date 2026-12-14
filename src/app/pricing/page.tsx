"use client";
import { useState } from "react";
import { Check, Minus, Sparkles } from "lucide-react";
import { Button, ButtonLink, Card, cn } from "@/components/ui";
import { useApp, IS_DEMO } from "@/lib/store";
import { CREDIT_RULES } from "@/lib/credits";
import { DemoPlanToggle } from "@/components/Premium";

const rows: { label: string; free: boolean | string; premium: boolean | string; soon?: boolean }[] = [
  { label: "Create a profile & list skills", free: true, premium: true },
  { label: "Browse and search members", free: true, premium: true },
  { label: "Skill matching with compatibility scores", free: true, premium: true },
  { label: "Full explanations of why you match", free: false, premium: true },
  { label: "Messaging", free: true, premium: true },
  { label: "Take part in skill exchanges & Circles", free: true, premium: true },
  { label: "Advanced search filters (level, distance, availability, rating, language)", free: false, premium: true },
  { label: "Priority profile visibility", free: false, premium: true },
  { label: "Learning recommendations (rule-based)", free: false, premium: true },
  { label: "Detailed learning analytics", free: false, premium: true },
  { label: "Profile customisation (headline, cover, links)", free: false, premium: true },
  { label: "Bonus learning credits", free: false, premium: `+${CREDIT_RULES.premiumMonthlyBonus}/month` },
];

const Cell = ({ v }: { v: boolean | string }) => v === true ? <Check className="mx-auto h-5 w-5 text-mint-500" aria-label="Included" /> : v === false ? <Minus className="mx-auto h-5 w-5 text-navy-200" aria-label="Not included" /> : <span className="text-sm font-medium">{v}</span>;

export default function PricingPage() {
  const { session, me, toast, backend } = useApp();
  const [busy, setBusy] = useState(false);
  const upgrade = async () => {
    if (IS_DEMO) return toast("Payments aren’t enabled in demo mode.", "error");
    setBusy(true);
    try {
      const res = await fetch("/api/stripe/checkout", { method: "POST", headers: { Authorization: `Bearer ${(await backend.accessToken()) ?? ""}` } });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Checkout unavailable");
      window.location.href = body.url;
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };

  return (
    <div className="container-x py-12 pb-28">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-mint-600">Pricing</p>
        <h1 className="mt-2 text-4xl font-bold sm:text-5xl">Free to swap. Premium to go further.</h1>
        <p className="mt-4 text-navy-600">Every core feature for exchanging skills is free, forever. Premium helps you find the right people faster.</p>
      </div>

      <div className="mx-auto mt-12 grid max-w-4xl gap-5 md:grid-cols-2">
        <Card className="flex flex-col p-8">
          <h2 className="text-2xl font-bold">Free</h2>
          <p className="mt-1 text-navy-500">Everything you need to start swapping.</p>
          <p className="mt-6"><span className="font-display text-5xl font-bold">£0</span><span className="text-navy-500"> / forever</span></p>
          <ul className="mt-6 flex-1 space-y-2.5 text-sm">{["Create a profile", "List skills", "Browse members", "Matching with scores", "Messaging", "Participate in skill exchanges"].map((f) => <li key={f} className="flex gap-2"><Check className="h-5 w-5 text-mint-500" />{f}</li>)}</ul>
          <ButtonLink href={session ? "/dashboard" : "/register"} variant="outline" className="mt-8">{session ? (me?.plan === "free" ? "Your current plan" : "Go to dashboard") : "Get started free"}</ButtonLink>
        </Card>
        <div className="relative flex flex-col overflow-hidden rounded-3xl bg-navy-900 p-8 text-white shadow-lift">
          <div aria-hidden className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-mint-400/25 blur-3xl" />
          <span className="absolute right-6 top-6 inline-flex items-center gap-1 rounded-full bg-mint-400 px-3 py-1 text-xs font-bold text-navy-950"><Sparkles className="h-3.5 w-3.5" />Most popular</span>
          <h2 className="text-2xl font-bold">Premium</h2>
          <p className="mt-1 text-navy-200">For dedicated learners and teachers.</p>
          <p className="mt-6"><span className="font-display text-5xl font-bold">£5.99</span><span className="text-navy-300"> / month</span></p>
          <ul className="relative mt-6 flex-1 space-y-2.5 text-sm">
            {["Full match explanations", "Priority profile visibility", "Advanced search filters", "Personal learning recommendations", "Detailed learning analytics", "Profile customisation", `+${CREDIT_RULES.premiumMonthlyBonus} bonus credits every month`].map((f) => <li key={f} className="flex gap-2"><Check className="h-5 w-5 text-mint-300" />{f}</li>)}
          </ul>
          <Button variant="accent" className="relative mt-8" loading={busy} onClick={session ? upgrade : () => (window.location.href = "/register")} disabled={me?.plan === "premium"}>
            {me?.plan === "premium" ? "You’re on Premium" : session ? "Upgrade to Premium" : "Start free, upgrade anytime"}
          </Button>
          <p className="relative mt-3 text-center text-xs text-navy-300">{IS_DEMO ? "Payments aren’t enabled in this preview — use the demo switch below to try Premium." : "Secure checkout by Stripe. Cancel anytime."}</p>
        </div>
      </div>

      <div className="mx-auto mt-16 max-w-4xl">
        <h2 className="text-center text-2xl font-bold">Compare plans</h2>
        <div className="mt-6 overflow-x-auto rounded-3xl bg-white shadow-card ring-1 ring-navy-900/5">
          <table className="w-full min-w-[480px] text-left">
            <thead><tr className="border-b border-navy-50 text-sm"><th className="p-4 font-semibold">Feature</th><th className="w-32 p-4 text-center font-semibold">Free</th><th className="w-32 bg-mint-50/50 p-4 text-center font-semibold">Premium</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-b border-navy-50 last:border-0">
                  <td className="p-4 text-sm">{r.label}{r.soon && <span className="chip ml-2 bg-navy-50 text-navy-500">Coming soon</span>}</td>
                  <td className="p-4 text-center"><Cell v={r.free} /></td>
                  <td className={cn("bg-mint-50/50 p-4 text-center")}><Cell v={r.premium} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-center text-xs text-navy-500">Recommendations use community statistics, not AI. Bonus credits follow the platform’s credit rules and have no cash value.</p>
        {IS_DEMO && session && <div className="mt-4 flex justify-center"><DemoPlanToggle /></div>}
      </div>
    </div>
  );
}
