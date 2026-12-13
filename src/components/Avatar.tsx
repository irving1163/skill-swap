/* Deterministic illustrated avatars — no stock photos of real people are used. */
import { cn } from "@/lib/cn";

const BGS = ["#C6F5E6", "#D9E1EE", "#FFE6C7", "#FDE2E4", "#E4DCFB", "#D7F0FF", "#FFF1B8", "#E2F3D8"];
const SKIN = ["#F6D3B3", "#E8B48F", "#C98B5E", "#A86B43", "#7A4A2C", "#F1C6A0"];
const HAIR = ["#1D1A17", "#3B2416", "#6B3F22", "#B8823F", "#2F2F38", "#8C3B2A", "#D9C27A"];
const SHIRT = ["#0D1E3B", "#0EAD83", "#F96A47", "#2D4A7E", "#7C5CD6", "#E2A21B", "#14627E"];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

export function IllustratedFace({ seed, className }: { seed: string; className?: string }) {
  const h = hash(seed);
  const pick = <T,>(arr: T[], n: number) => arr[Math.floor(h / n) % arr.length];
  const bg = pick(BGS, 1), skin = pick(SKIN, 7), hair = pick(HAIR, 13), shirt = pick(SHIRT, 29);
  const style = Math.floor(h / 53) % 5;
  const glasses = Math.floor(h / 97) % 4 === 0;
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <rect width="80" height="80" fill={bg} />
      {style === 2 && <path d="M18 44c0-22 10-30 22-30s22 8 22 30v18H18z" fill={hair} />}
      <path d="M12 80c2-15 13-22 28-22s26 7 28 22z" fill={shirt} />
      <rect x="34" y="48" width="12" height="12" rx="5" fill={skin} />
      <ellipse cx="40" cy="38" rx="14" ry="16" fill={skin} />
      {style === 0 && <path d="M25 36c0-12 7-18 15-18s16 5 15 18c-3-6-8-9-15-9s-12 3-15 9z" fill={hair} />}
      {style === 1 && <path d="M25 34c1-11 8-16 15-16 9 0 15 6 15 14-5-1-9-4-11-8-4 6-11 9-19 10z" fill={hair} />}
      {style === 2 && <path d="M26 35c1-10 7-15 14-15s14 5 14 15c-4-5-9-7-14-7s-10 2-14 7z" fill={hair} />}
      {style === 3 && <><circle cx="40" cy="20" r="7" fill={hair} /><path d="M26 34c1-10 7-14 14-14s13 4 14 14c-4-4-9-6-14-6s-10 2-14 6z" fill={hair} /></>}
      {style === 4 && <path d="M27 31c2-7 7-10 13-10s11 3 13 10c-4-2-8-3-13-3s-9 1-13 3z" fill={hair} />}
      <circle cx="34.5" cy="39" r="1.6" fill="#1D1A17" />
      <circle cx="45.5" cy="39" r="1.6" fill="#1D1A17" />
      <path d="M35.5 46c2.5 2.2 6.5 2.2 9 0" stroke="#1D1A17" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <circle cx="31" cy="44" r="2.2" fill="#F96A47" opacity=".18" /><circle cx="49" cy="44" r="2.2" fill="#F96A47" opacity=".18" />
      {glasses && <g stroke="#1D1A17" strokeWidth="1.3" fill="none"><circle cx="34.5" cy="39" r="4.2" /><circle cx="45.5" cy="39" r="4.2" /><path d="M38.7 39h2.6" /></g>}
    </svg>
  );
}

export function Avatar({ id, name, url, size = 48, className, ring }: { id: string; name?: string; url?: string | null; size?: number; className?: string; ring?: boolean }) {
  return (
    <span className={cn("relative inline-block shrink-0 overflow-hidden rounded-full bg-navy-50", ring && "ring-4 ring-white", className)} style={{ width: size, height: size }}>
      {url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={url} alt={name ? `${name}'s profile photo` : ""} className="h-full w-full object-cover" />
        : <IllustratedFace seed={id} className="h-full w-full" />}
    </span>
  );
}
