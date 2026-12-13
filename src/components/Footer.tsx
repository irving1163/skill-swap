import Link from "next/link";
import { Logo } from "./Logo";

export function Footer() {
  const cols: [string, [string, string][]][] = [
    ["Product", [["/discover", "Explore skills"], ["/matches", "Smart matching"], ["/circles", "SkillSwap Circles"], ["/pricing", "Pricing"]]],
    ["Members", [["/register", "Create account"], ["/login", "Sign in"], ["/passport", "Skills Passport"], ["/credits", "How credits work"]]],
    ["Trust", [["/safety", "Community guidelines"], ["/safety#meeting", "Meeting safely"], ["/safety#privacy", "Privacy"], ["/safety#report", "Report a problem"]]],
  ];
  return (
    <footer className="mt-24 bg-navy-950 pb-24 text-navy-200 lg:pb-0">
      <div className="container-x grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm text-navy-300">Share what you know. Learn what you don’t. A community for exchanging skills — no expensive lessons required.</p>
        </div>
        {cols.map(([title, links]) => (
          <div key={title}>
            <h3 className="mb-3 font-sans text-sm font-semibold text-white">{title}</h3>
            <ul className="space-y-2 text-sm">
              {links.map(([h, l]) => <li key={h}><Link href={h} className="hover:text-mint-300">{l}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-2 py-6 text-xs text-navy-400 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} SkillSwap. SkillSwap credits have no cash value. Achievements are platform records, not accredited qualifications.</p>
          <p>Made for curious people everywhere.</p>
        </div>
      </div>
    </footer>
  );
}
