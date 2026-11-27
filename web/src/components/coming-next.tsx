import Link from "next/link";
import { TabBar } from "@/components/tab-bar";

/** An honest placeholder: says what is missing and why, instead of a fake screen. */
export function ComingNext({ title, body, tab }: { title: string; body: string; tab: "chats" | "you" }) {
  return (
    <main className="px-4 pb-24 pt-6">
      <h1 className="font-display text-[28px] font-semibold text-ink">{title}</h1>
      <p className="mt-2 text-[15px] text-ink-muted">{body}</p>
      <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-full border border-stone-300 bg-surface px-5 text-sm text-ink">
        Back to the feed
      </Link>
      <TabBar active={tab} />
    </main>
  );
}
