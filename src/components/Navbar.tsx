"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, Bell, CalendarDays, Coins, Compass, Home, LogOut, Menu, MessageCircle, Settings, Shield, Sparkles, Users, Award, X, FlaskConical, RotateCcw } from "lucide-react";
import { Logo } from "./Logo";
import { Avatar } from "./Avatar";
import { ButtonLink, cn } from "./ui";
import { useApp, useData, IS_DEMO } from "@/lib/store";
import { summarise } from "@/lib/credits";

const APP_LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: Home },
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/matches", label: "Matches", icon: Sparkles },
  { href: "/bookings", label: "Sessions", icon: CalendarDays },
  { href: "/messages", label: "Messages", icon: MessageCircle },
  { href: "/circles", label: "Circles", icon: Users },
];

export function DemoBanner() {
  const { demo, toast } = useApp();
  if (!IS_DEMO) return null;
  return (
    <div className="bg-amber-50 text-amber-900 ring-1 ring-amber-200">
      <div className="container-x flex items-center justify-between gap-x-4 py-2 text-xs sm:text-sm">
        <p className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 shrink-0" aria-hidden />
          <span><strong>Demo mode.</strong> <span className="sm:hidden">Data stays in this browser. Demo profiles aren’t real people.</span><span className="hidden sm:inline">Accounts, credits and messages are stored only in this browser — nothing is sent to anyone. Profiles marked “Demo account” are not real people.</span></span>
        </p>
        {demo && (
          <button className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline" onClick={() => { if (confirm("Reset all demo data in this browser?")) { demo.resetDemo(); void demo.signOut(); toast("Demo data reset"); } }}>
            <RotateCcw className="h-3.5 w-3.5" /> <span className="whitespace-nowrap">Reset<span className="hidden sm:inline"> demo</span></span>
          </button>
        )}
      </div>
    </div>
  );
}

function CreditPill() {
  const { session } = useApp();
  const { data } = useData(async (b) => {
    if (!session) return null;
    const [tx, bk] = await Promise.all([b.listMyTransactions(), b.listMyBookings()]);
    return summarise(tx, bk, session.userId);
  }, [session?.userId]);
  return (
    <Link href="/credits" className="inline-flex items-center gap-1.5 rounded-full bg-mint-50 px-3 py-1.5 text-sm font-semibold text-mint-800 ring-1 ring-mint-200 hover:bg-mint-100" aria-label="Credit balance">
      <Coins className="h-4 w-4" aria-hidden /> {data ? data.available : "–"}
    </Link>
  );
}

export function Navbar() {
  const { session, me, backend } = useApp();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => { setOpen(false); setMenu(false); }, [path]);
  const authed = !!session && !!me;

  return (
    <header className="sticky top-0 z-50 border-b border-navy-900/5 bg-white/85 backdrop-blur-xl">
      <nav className="container-x flex h-16 items-center justify-between gap-4" aria-label="Main">
        <Logo />
        {authed ? (
          <div className="hidden items-center gap-1 lg:flex">
            {APP_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={cn("rounded-full px-3.5 py-2 text-sm font-medium transition", path.startsWith(l.href) ? "bg-navy-900 text-white" : "text-navy-600 hover:bg-navy-50")}>{l.label}</Link>
            ))}
          </div>
        ) : (
          <div className="hidden items-center gap-1 md:flex">
            <Link href="/#how" className="rounded-full px-3.5 py-2 text-sm font-medium text-navy-600 hover:bg-navy-50">How it works</Link>
            <Link href="/discover" className="rounded-full px-3.5 py-2 text-sm font-medium text-navy-600 hover:bg-navy-50">Explore skills</Link>
            <Link href="/circles" className="rounded-full px-3.5 py-2 text-sm font-medium text-navy-600 hover:bg-navy-50">Circles</Link>
            <Link href="/pricing" className="rounded-full px-3.5 py-2 text-sm font-medium text-navy-600 hover:bg-navy-50">Pricing</Link>
            <Link href="/safety" className="rounded-full px-3.5 py-2 text-sm font-medium text-navy-600 hover:bg-navy-50">Safety</Link>
          </div>
        )}
        <div className="flex items-center gap-2">
          {authed ? (
            <>
              <CreditPill />
              <Link href="/bookings" className="hidden rounded-full p-2 text-navy-500 hover:bg-navy-50 sm:inline-flex" aria-label="Session requests"><Bell className="h-5 w-5" /></Link>
              <div className="relative">
                <button onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu} aria-label="Account menu" className="rounded-full ring-2 ring-transparent transition hover:ring-mint-200">
                  <Avatar id={me!.id} url={me!.avatarUrl} name={me!.name} size={38} />
                </button>
                {menu && (
                  <div role="menu" className="absolute right-0 mt-2 w-56 animate-fade-up overflow-hidden rounded-2xl bg-white py-1.5 shadow-lift ring-1 ring-navy-900/5">
                    <div className="border-b border-navy-50 px-4 py-2.5">
                      <p className="truncate text-sm font-semibold">{me!.name || "Your account"}</p>
                      <p className="truncate text-xs text-navy-400">{session!.email}</p>
                    </div>
                    {[
                      { href: `/profile?id=${me!.id}`, label: "My profile", icon: Users },
                      { href: "/passport", label: "Skills Passport", icon: Award },
                      { href: "/analytics", label: me!.plan === "premium" ? "Analytics" : "Analytics (Premium)", icon: BarChart3 },
                      { href: "/circles", label: "Circles", icon: Users },
                      { href: "/credits", label: "Credits", icon: Coins },
                      { href: "/settings", label: "Settings & privacy", icon: Settings },
                      ...(me!.role === "admin" ? [{ href: "/admin", label: "Admin", icon: Shield }] : []),
                    ].map((i) => (
                      <Link key={i.href} role="menuitem" href={i.href} className="flex items-center gap-2.5 px-4 py-2 text-sm text-navy-700 hover:bg-navy-50"><i.icon className="h-4 w-4 text-navy-400" />{i.label}</Link>
                    ))}
                    <button role="menuitem" onClick={async () => { await backend.signOut(); router.push("/"); }} className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-coral-500 hover:bg-navy-50"><LogOut className="h-4 w-4" />Sign out</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link href="/login" className="hidden rounded-full px-4 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 sm:inline-flex">Sign in</Link>
              <ButtonLink href="/register" size="sm" className="hidden sm:inline-flex">Get started</ButtonLink>
              <button className="rounded-full p-2 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Open menu" aria-expanded={open}>{open ? <X /> : <Menu />}</button>
            </>
          )}
        </div>
      </nav>
      {!authed && open && (
        <div className="border-t border-navy-50 bg-white md:hidden">
          <div className="container-x flex flex-col gap-1 py-3">
            {[["/#how", "How it works"], ["/discover", "Explore skills"], ["/circles", "Circles"], ["/pricing", "Pricing"], ["/safety", "Safety"], ["/login", "Sign in"]].map(([h, l]) => (
              <Link key={h} href={h} className="rounded-xl px-3 py-2.5 font-medium text-navy-700 hover:bg-navy-50">{l}</Link>
            ))}
            <ButtonLink href="/register" className="mt-2">Get started — it’s free</ButtonLink>
          </div>
        </div>
      )}
    </header>
  );
}

/** Bottom tab bar for signed-in members on phones. */
export function MobileTabBar() {
  const { session, me } = useApp();
  const path = usePathname();
  if (!session || !me) return null;
  const tabs = APP_LINKS.filter((l) => l.href !== "/circles");
  return (
    <nav aria-label="App" className="fixed inset-x-0 bottom-0 z-50 border-t border-navy-900/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
      <div className="grid grid-cols-5">
        {tabs.map((t) => {
          const active = path.startsWith(t.href);
          return (
            <Link key={t.href} href={t.href} className={cn("flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium", active ? "text-navy-900" : "text-navy-400")}>
              <t.icon className={cn("h-5 w-5", active && "text-mint-500")} aria-hidden />{t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
