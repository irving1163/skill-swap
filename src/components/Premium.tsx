"use client";
import Link from "next/link";
import { useState } from "react";
import { Crown, FlaskConical, Lock } from "lucide-react";
import { useApp } from "@/lib/store";
import { isPremium, PREMIUM_FEATURES, type PremiumFeature } from "@/lib/premium";
import { Button, cn } from "./ui";

export function PremiumBadge({ className }: { className?: string }) {
  return <span className={cn("chip bg-gradient-to-r from-sun-300 to-amber-300 text-amber-950", className)}><Crown className="h-3 w-3" />Premium</span>;
}

/** Demo-only switch to preview Premium without paying. Hidden when a real backend is connected. */
export function DemoPlanToggle({ compact }: { compact?: boolean }) {
  const { demo, me, reloadMe, toast } = useApp();
  const [busy, setBusy] = useState(false);
  if (!demo || !me) return null;
  const on = isPremium(me);
  const flip = async () => {
    setBusy(true);
    await demo.demoSetPlan(on ? "free" : "premium");
    await reloadMe();
    toast(on ? "Back on the Free plan (demo)" : "Premium switched on — demo only, no payment taken");
    setBusy(false);
  };
  return (
    <button onClick={flip} disabled={busy} className={cn("inline-flex items-center gap-1.5 rounded-full border border-dashed border-amber-400 bg-amber-50 font-semibold text-amber-900 transition hover:bg-amber-100", compact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm")}>
      <FlaskConical className="h-4 w-4" />{on ? "Switch back to Free (demo)" : "Try Premium free (demo only)"}
    </button>
  );
}

/** Shown in place of a Premium feature for Free members. */
export function PremiumLock({ feature, children, className }: { feature: PremiumFeature; children?: React.ReactNode; className?: string }) {
  const { me } = useApp();
  if (isPremium(me)) return null;
  return (
    <div className={cn("relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-900 to-navy-700 p-6 text-white", className)}>
      <div aria-hidden className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-sun-400/20 blur-2xl" />
      <div className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold"><Lock className="h-3.5 w-3.5" />Premium feature</span>
        <h3 className="mt-3 font-sans text-lg font-semibold">{PREMIUM_FEATURES[feature]}</h3>
        {children && <p className="mt-1 text-sm text-navy-200">{children}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/pricing" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-sun-400 px-4 text-sm font-semibold text-navy-950 hover:bg-sun-300"><Crown className="h-4 w-4" />Upgrade — £5.99/month</Link>
          <DemoPlanToggle compact />
        </div>
      </div>
    </div>
  );
}

/** Tiny inline lock for individual controls. */
export function LockedHint({ label = "Premium" }: { label?: string }) {
  return <Link href="/pricing" className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-sun-300/50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900"><Lock className="h-2.5 w-2.5" />{label}</Link>;
}

export function UpgradeButton({ className }: { className?: string }) {
  return <Button className={className} variant="accent" onClick={() => (window.location.href = "/pricing")}><Crown className="h-4 w-4" />Upgrade</Button>;
}
