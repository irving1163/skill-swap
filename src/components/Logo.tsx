import Link from "next/link";
import { cn } from "@/lib/cn";

/** Two interlocking rounded links that swap colour — an exchange of skills. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <rect width="40" height="40" rx="12" fill="#08142A" />
      <path d="M11 22.5a6.5 6.5 0 0 1 6.5-6.5H24" stroke="#1FC99A" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M21 11.5l4.5 4.5-4.5 4.5" stroke="#1FC99A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M29 17.5a6.5 6.5 0 0 1-6.5 6.5H16" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M19 28.5L14.5 24l4.5-4.5" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2.5", className)} aria-label="SkillSwap home">
      <LogoMark className="h-9 w-9" />
      <span className={cn("font-display text-xl font-bold tracking-tight", light ? "text-white" : "text-navy-900")}>
        Skill<span className="text-mint-500">Swap</span>
      </span>
    </Link>
  );
}
