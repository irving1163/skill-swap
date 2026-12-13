"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarClock, CalendarPlus, FlaskConical, MessageCircle, Send, ShieldAlert } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { Avatar } from "@/components/Avatar";
import { BookingModal } from "@/components/BookingModal";
import { EmptyState, Skeleton, cn } from "@/components/ui";
import { useAction, useApp, useData, IS_DEMO } from "@/lib/store";
import { fmtDate, timeAgo, usePeople } from "@/lib/hooks";
import type { Message } from "@/lib/types";

function Thread({ cid, otherId, onBack }: { cid: string; otherId: string; onBack: () => void }) {
  const { me, backend } = useApp();
  const { run, busy } = useAction();
  const { data, loading } = useData((b) => b.listMessages(cid), [cid]);
  const [live, setLive] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [book, setBook] = useState(false);
  const people = usePeople([otherId]);
  const other = people[otherId];
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { setLive([]); return backend.subscribeToMessages(cid, (m) => setLive((l) => [...l, m])); }, [backend, cid]);
  const msgs = useMemo(() => { const seen = new Set<string>(); return [...(data ?? []), ...live].filter((m) => !seen.has(m.id) && seen.add(m.id)); }, [data, live]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs.length]);

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!text.trim()) return;
    const body = text;
    setText("");
    const ok = await run(() => backend.sendMessage(otherId, body));
    if (!ok) setText(body);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-navy-50 px-4 py-3">
        <button onClick={onBack} className="rounded-full p-1.5 hover:bg-navy-50 md:hidden" aria-label="Back to conversations"><ArrowLeft className="h-5 w-5" /></button>
        <Avatar id={otherId} url={other?.avatarUrl} size={40} />
        <div className="min-w-0 flex-1"><Link href={`/profile?id=${otherId}`} className="block truncate font-semibold hover:underline">{other?.name ?? "Member"}</Link><p className="truncate text-xs text-navy-500">{other?.teaches.map((t) => t.skill).slice(0, 3).join(" · ")}</p></div>
        {other && other.teaches.length > 0 && <button onClick={() => setBook(true)} className="inline-flex items-center gap-1.5 rounded-full bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-800"><CalendarPlus className="h-4 w-4" /><span className="hidden sm:inline">Request exchange</span></button>}
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto bg-[#F9FAFC] px-4 py-5" aria-live="polite">
        {loading && <Skeleton className="h-16 w-2/3" />}
        {msgs.map((m) => {
          const mine = m.senderId === me!.id;
          if (m.kind !== "text") return (
            <div key={m.id} className="mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs text-navy-600 ring-1 ring-navy-100">
              <CalendarClock className="h-4 w-4 shrink-0 text-mint-500" /><span className="flex-1">{m.body}</span>{m.bookingId && <Link href="/bookings?tab=pending" className="font-semibold text-navy-900 underline">View</Link>}
            </div>
          );
          return (
            <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[80%] rounded-3xl px-4 py-2.5 text-sm shadow-sm", mine ? "rounded-br-md bg-navy-900 text-white" : "rounded-bl-md bg-white text-navy-900 ring-1 ring-navy-100")}>
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={cn("mt-1 text-[10px]", mine ? "text-navy-300" : "text-navy-400")}>{fmtDate(m.createdAt, { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" })}</p>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <div className="border-t border-navy-50 p-3">
        {IS_DEMO && <p className="mb-2 flex items-center gap-1.5 text-[11px] text-amber-800"><FlaskConical className="h-3.5 w-3.5 shrink-0" />Demo mode — messages are saved in this browser only and are not delivered to anyone. Real-time delivery needs the Supabase backend.</p>}
        <div className="mb-2 flex gap-1.5 overflow-x-auto">
          {["Does this week work for you?", "Shall we do 60 minutes online?", "Can we meet at a café near you?"].map((t) => <button key={t} onClick={() => setText(t)} className="shrink-0 rounded-full bg-navy-50 px-3 py-1 text-xs text-navy-600 hover:bg-navy-100">{t}</button>)}
        </div>
        <form onSubmit={send} className="flex items-end gap-2">
          <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} rows={1} maxLength={2000} placeholder="Write a message…" aria-label="Message" className="input max-h-32 min-h-11 flex-1 resize-none rounded-3xl" />
          <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-mint-400 text-navy-950 transition hover:bg-mint-300 disabled:opacity-40"><Send className="h-5 w-5" /></button>
        </form>
      </div>
      {book && other && <BookingModal open teacher={other} onClose={() => setBook(false)} />}
    </div>
  );
}

function Messages() {
  const params = useSearchParams();
  const router = useRouter();
  const { me } = useApp();
  const { data, loading } = useData((b) => b.listConversations());
  const people = usePeople((data ?? []).flatMap((c) => c.memberIds));
  const [active, setActive] = useState<string | null>(params.get("c"));
  useEffect(() => { if (!active && data?.length && window.innerWidth >= 768) setActive(data[0].id); }, [data, active]);
  const convo = data?.find((c) => c.id === active);

  return (
    <div className="container-x py-4 pb-24 lg:py-6">
      <div className="card grid h-[calc(100dvh-15rem)] min-h-[440px] lg:h-[calc(100vh-11rem)] lg:min-h-[520px] overflow-hidden md:grid-cols-[320px_1fr]">
        <div className={cn("flex min-w-0 flex-col border-r border-navy-50", active && "hidden md:flex")}>
          <div className="border-b border-navy-50 px-5 py-4"><h1 className="text-xl font-bold">Messages</h1></div>
          <ul className="flex-1 overflow-y-auto">
            {loading && <li className="p-4"><Skeleton className="h-14" /></li>}
            {(data ?? []).map((c) => {
              const other = c.memberIds.find((x) => x !== me!.id)!;
              return (
                <li key={c.id}>
                  <button onClick={() => { setActive(c.id); router.replace(`/messages?c=${c.id}`); }} className={cn("flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-navy-50", active === c.id && "bg-mint-50")}>
                    <Avatar id={other} url={people[other]?.avatarUrl} size={44} />
                    <div className="min-w-0 flex-1"><p className="flex justify-between gap-2 text-sm font-semibold"><span className="truncate">{people[other]?.name ?? "Member"}</span><span className="shrink-0 text-[11px] font-normal text-navy-400">{timeAgo(c.lastMessageAt)}</span></p><p className="truncate text-xs text-navy-500">{c.lastMessage}</p></div>
                  </button>
                </li>
              );
            })}
            {data && !data.length && <li className="p-6"><EmptyState icon={<MessageCircle />} title="No conversations yet" body="Message someone from their profile to start discussing an exchange." action={<Link href="/matches" className="font-semibold underline">Find a match</Link>} /></li>}
          </ul>
          <p className="flex items-start gap-2 border-t border-navy-50 px-4 py-3 text-[11px] text-navy-500"><ShieldAlert className="h-4 w-4 shrink-0 text-mint-500" />Never send money or bank details. Report anything that feels wrong.</p>
        </div>
        <div className={cn("min-h-0 min-w-0", !active && "hidden md:block")}>
          {convo ? <Thread key={convo.id} cid={convo.id} otherId={convo.memberIds.find((x) => x !== me!.id)!} onBack={() => { setActive(null); router.replace("/messages"); }} />
            : <div className="grid h-full place-items-center p-6"><EmptyState icon={<MessageCircle />} title="Select a conversation" /></div>}
        </div>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return <RequireAuth><Suspense><Messages /></Suspense></RequireAuth>;
}
