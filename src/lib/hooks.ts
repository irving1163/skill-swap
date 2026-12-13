"use client";
import { useMemo } from "react";
import { useApp, useData } from "./store";
import { findMatches } from "./matching";
import { summarise } from "./credits";
import type { Profile } from "./types";

export function useProfiles() {
  return useData((b) => b.listProfiles());
}

export function useMatches(limit?: number) {
  const { me } = useApp();
  const { data, loading, error } = useData(async (b) => {
    const [profiles, blocked] = await Promise.all([b.listProfiles(), me ? b.listBlocked() : Promise.resolve([])]);
    return { profiles, blocked };
  }, [me?.id]);
  const matches = useMemo(() => (me && data ? findMatches(me, data.profiles, { excludeIds: data.blocked, minScore: 20, limit }) : []), [me, data, limit]);
  return { matches, loading, error, profiles: data?.profiles ?? [] };
}

export function useCredits() {
  const { session } = useApp();
  return useData(async (b) => {
    const [txs, bookings] = await Promise.all([b.listMyTransactions(), b.listMyBookings()]);
    return { txs, bookings, summary: summarise(txs, bookings, session!.userId) };
  }, [session?.userId]);
}

export function usePeople(ids: string[]) {
  const { data } = useData(async (b) => {
    const uniq = [...new Set(ids)];
    const rows = await Promise.all(uniq.map((id) => b.getProfile(id)));
    return Object.fromEntries(rows.filter(Boolean).map((p) => [p!.id, p!])) as Record<string, Profile>;
  }, [ids.slice().sort().join(",")]);
  return data ?? {};
}

export function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) {
  return new Date(iso).toLocaleString("en-GB", opts);
}

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
