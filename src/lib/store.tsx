"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Backend, Session } from "./backend/types";
import { DemoBackend } from "./backend/demo";
import { SupabaseBackend } from "./backend/supabase";
import type { Profile } from "./types";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const IS_DEMO = !(SUPABASE_URL && SUPABASE_ANON);

interface AppState {
  backend: Backend;
  demo: DemoBackend | null;
  session: Session | null;
  me: Profile | null;
  ready: boolean;
  /** bump to make pages re-fetch after a mutation */
  version: number;
  refresh: () => void;
  /** Re-fetch the signed-in member's profile and wait for it (use before navigating after profile changes). */
  reloadMe: () => Promise<void>;
  toast: (msg: string, tone?: "ok" | "error") => void;
}

const Ctx = createContext<AppState | null>(null);

let singleton: Backend | null = null;
function getBackend(): Backend {
  if (!singleton) singleton = IS_DEMO ? new DemoBackend() : new SupabaseBackend(SUPABASE_URL!, SUPABASE_ANON!);
  return singleton;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [backend, setBackend] = useState<Backend | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState(0);
  const [toasts, setToasts] = useState<{ id: number; msg: string; tone: "ok" | "error" }[]>([]);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const toast = useCallback((msg: string, tone: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  useEffect(() => {
    const b = getBackend();
    setBackend(b);
    b.getSession().then((s) => { setSession(s); if (!s) setReady(true); });
    const off = b.onAuthChange((s) => { setSession(s); if (!s) setMe(null); });
    const offChange = b instanceof DemoBackend ? b.onChange(() => setVersion((v) => v + 1)) : () => {};
    return () => { off(); offChange(); };
  }, []);

  useEffect(() => {
    if (!backend || !session) return;
    let live = true;
    backend.getProfile(session.userId).then((p) => { if (live) { setMe(p); setReady(true); } }).catch(() => live && setReady(true));
    return () => { live = false; };
  }, [backend, session, version]);

  const reloadMe = useCallback(async () => {
    if (!backend || !session) return;
    setMe(await backend.getProfile(session.userId));
    setVersion((v) => v + 1);
  }, [backend, session]);

  const value = useMemo<AppState | null>(() => backend && {
    backend, demo: backend instanceof DemoBackend ? backend : null, session, me, ready, version, refresh, reloadMe, toast,
  }, [backend, session, me, ready, version, refresh, reloadMe, toast]);

  if (!value) return <div className="min-h-screen" aria-busy="true" />;
  return (
    <Ctx.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={`pointer-events-auto animate-fade-up rounded-2xl px-4 py-3 text-sm font-medium shadow-lift ${t.tone === "error" ? "bg-coral-500 text-white" : "bg-navy-900 text-white"}`}>
            {t.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp outside provider");
  return c;
}

/** Fetch helper with loading/error state that re-runs when data changes. */
export function useData<T>(fn: (b: Backend) => Promise<T>, deps: unknown[] = []) {
  const { backend, version } = useApp();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let live = true;
    setLoading((l) => l || data === null);
    fn(backend)
      .then((d) => { if (live) { setData(d); setError(null); } })
      .catch((e: Error) => { if (live) setError(e.message || "Something went wrong."); })
      .finally(() => live && setLoading(false));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend, version, ...deps]);
  return { data, error, loading };
}

/** Wrap a mutation: shows a toast on error, refreshes data on success. */
export function useAction() {
  const { toast, refresh } = useApp();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try {
      await fn();
      if (success) toast(success);
      refresh();
      return true;
    } catch (e) {
      toast((e as Error).message || "Something went wrong.", "error");
      return false;
    } finally {
      setBusy(false);
    }
  }, [toast, refresh]);
  return { run, busy };
}
