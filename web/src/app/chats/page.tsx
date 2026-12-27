import Link from "next/link";
import { Suspense } from "react";
import { AshlarCover } from "@/components/ashlar-cover";
import { TabBar } from "@/components/tab-bar";
import { WakingUp } from "@/components/waking-up";
import { ago, LANE_LABEL } from "@/lib/format";
import { conversations } from "@/lib/member-api";

export const metadata = { title: "Chats · HokieHub" };

export default function Chats() {
  return (
    <main className="pb-28 pt-3">
      <h1 className="px-4 font-display text-[28px] font-bold tracking-[-0.03em] text-ink">Chats</h1>
      <Suspense fallback={<div className="m-4 h-40 animate-pulse rounded-[var(--radius-card)] bg-stone-200" aria-busy="true" />}>
        <List />
      </Suspense>
      <TabBar active="chats" />
    </main>
  );
}

async function List() {
  const result = await conversations();
  if (!result.ok) {
    if (result.reason === "signed-out") {
      return (
        <div className="px-4">
          <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">Sign in to message other students about their listings.</p>
          <Link href="/you?next=/chats" className="mt-5 flex h-[52px] items-center justify-center rounded-[14px] bg-maroon text-base font-bold text-white">
            Sign in with @vt.edu
          </Link>
        </div>
      );
    }
    if (result.reason === "unreachable") return <WakingUp />;
    return <p className="px-4 pt-3 text-[15px] text-ink-muted">Chats could not load. Try again in a minute.</p>;
  }
  if (result.data.length === 0) {
    return (
      <p className="mx-4 mt-4 rounded-[var(--radius-card)] border border-stone-200 bg-surface px-5 py-8 text-center text-[15px] text-ink-muted">
        No chats yet. Tap Message on any listing to ask about it.
      </p>
    );
  }
  return (
    <ul className="mt-3 border-t border-stone-200">
      {result.data.map((c) => (
        <li key={c.id}>
          <Link href={`/chats/${c.id}`} className="flex items-center gap-3 border-b border-stone-200 px-4 py-3 active:bg-stone-50">
            <span className="relative flex-none">
              <AshlarCover seed={c.listing.id} width={48} height={48} scale={0.5} className="h-12 w-12 rounded-xl" />
              {c.unread && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-orange ring-2 ring-bg" aria-label="Unread" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className={`truncate text-[15px] text-ink ${c.unread ? "font-bold" : "font-semibold"}`}>{c.other.displayName}</span>
                <span className="flex-none text-xs text-ink-muted">{ago(c.lastMessage?.sentAt ?? c.createdAt)}</span>
              </span>
              <span className="block truncate text-[12.5px] text-ink-muted">
                {LANE_LABEL[c.listing.kind]} · {c.listing.title}
              </span>
              <span className={`block truncate text-[13.5px] ${c.unread ? "font-semibold text-ink" : "text-ink-muted"}`}>
                {c.lastMessage ? `${c.lastMessage.mine ? "You: " : ""}${c.lastMessage.body}` : "No messages yet"}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
