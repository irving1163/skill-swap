"use client";
import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { Spinner } from "./ui";

/**
 * Client-side route guard (UX only). Real protection is server-side:
 * Row Level Security means signed-out or unauthorised requests get no data.
 */
export function RequireAuth({ children, admin, allowUnonboarded }: { children: ReactNode; admin?: boolean; allowUnonboarded?: boolean }) {
  const { session, me, ready } = useApp();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (!ready) return;
    if (!session) router.replace(`/login?next=${encodeURIComponent(path)}`);
    else if (me && (!me.onboarded || !me.gender) && !allowUnonboarded) router.replace("/onboarding");
    else if (admin && me && me.role !== "admin") router.replace("/dashboard");
  }, [ready, session, me, admin, allowUnonboarded, router, path]);
  if (!ready || !session || !me) return <Spinner />;
  if (((!me.onboarded || !me.gender) && !allowUnonboarded) || (admin && me.role !== "admin")) return <Spinner />;
  if (me.suspended) return <div className="container-x py-20 text-center"><h1 className="text-2xl font-bold">Account suspended</h1><p className="mt-2 text-navy-500">Your account has been suspended by a moderator. Please contact support.</p></div>;
  return <>{children}</>;
}
