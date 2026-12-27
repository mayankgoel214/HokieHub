import { Suspense } from "react";
import { AshlarCover } from "@/components/ashlar-cover";
import { SignIn } from "@/components/auth/sign-in";
import { Icon } from "@/components/icon";
import { TabBar } from "@/components/tab-bar";
import { UnblockButton } from "@/components/safety/unblock-button";
import Link from "next/link";
import { ListingControls } from "@/components/listing-controls";
import { ListingPhoto } from "@/components/photos/listing-photo";
import { LANE_LABEL, priceParts } from "@/lib/format";
import { WakingUp } from "@/components/waking-up";
import { asMember, myListings } from "@/lib/member-api";
import { controls, ended, shelve } from "@/lib/my-listings";
import type { Listing } from "@/lib/types";
import { currentMember } from "@/lib/session";
import { signOut } from "./actions";

export const metadata = { title: "You · HokieHub" };

export default function You({ searchParams }: PageProps<"/you">) {
  return (
    <main className="px-4 pb-28 pt-6">
      <Suspense fallback={<div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-stone-200" aria-busy="true" />}>
        <Account searchParams={searchParams} />
      </Suspense>
      <TabBar active="you" />
    </main>
  );
}

async function Account({ searchParams }: Pick<PageProps<"/you">, "searchParams">) {
  const [member, params] = await Promise.all([currentMember(), searchParams]);
  const next = typeof params.next === "string" ? params.next : undefined;

  if (!member) {
    return (
      <>
        <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.03em] text-ink">Sign in</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
          {next === "/post" ? "Sign in to post. " : ""}HokieHub is only for Virginia Tech students, so every person you meet here has proved they own a @vt.edu inbox.
        </p>
        <SignIn next={next} />
        <p className="mt-6 text-center text-xs text-ink-muted">Student project. Not affiliated with Virginia Tech.</p>
      </>
    );
  }

  return (
    <>
      <div className="flex items-center gap-3">
        <AshlarCover seed={member.id} width={64} height={64} scale={0.6} className="h-16 w-16 flex-none rounded-full" />
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-bold tracking-[-0.02em] text-ink">{member.email}</h1>
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-maroon py-[3px] pl-1.5 pr-2 text-[11.5px] font-bold text-white">
            <Icon name="check" className="h-[13px] w-[13px]" strokeWidth={2.6} />
            Verified Hokie
          </span>
        </div>
      </div>
      <p className="mt-5 rounded-[var(--radius-card)] bg-stone-200 p-3.5 text-[13.5px] leading-snug text-ink">
        Your @vt.edu address is never shown to other students. They see your first name and last initial.
      </p>
      <Suspense fallback={<div className="mt-6 h-24 animate-pulse rounded-[var(--radius-card)] bg-stone-200" aria-busy="true" />}>
        <Standing />
      </Suspense>
      <Suspense fallback={null}>
        <Blocked />
      </Suspense>
      <form action={signOut} className="mt-6">
        <button type="submit" className="h-12 w-full rounded-[14px] border border-stone-300 bg-surface text-[15px] font-semibold text-ink">
          Sign out
        </button>
      </form>
    </>
  );
}

type BlockedPerson = { id: string; displayName: string; blockedAt: string };

async function Blocked() {
  const result = await asMember<BlockedPerson[]>("/api/blocks");
  if (!result.ok || result.data.length === 0) return null;
  return (
    <section className="mt-6" aria-labelledby="blocked-heading">
      <h2 id="blocked-heading" className="font-display text-lg font-bold tracking-[-0.02em] text-ink">Blocked</h2>
      <p className="mt-1 text-[13px] text-ink-muted">Neither of you can message the other.</p>
      <ul className="mt-3 overflow-hidden rounded-[var(--radius-card)] border border-stone-200 bg-surface">
        {result.data.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 border-b border-stone-200 px-3.5 py-3 last:border-b-0">
            <span className="flex min-w-0 items-center gap-2.5">
              <AshlarCover seed={p.id} width={36} height={36} scale={0.5} className="h-9 w-9 flex-none rounded-full" />
              <span className="truncate text-[15px] font-semibold text-ink">{p.displayName}</span>
            </span>
            <UnblockButton memberId={p.id} name={p.displayName} />
          </li>
        ))}
      </ul>
    </section>
  );
}

type Me = { paused: boolean; moderator: boolean };

/** Whether this student is paused, then their listings (which link nowhere while paused). */
async function Standing() {
  const me = await asMember<Me>("/api/me");
  if (!me.ok && me.reason === "unreachable") return <WakingUp />;
  const paused = me.ok && me.data.paused;
  return (
    <>
      {paused && (
        <p role="note" className="mt-5 rounded-[var(--radius-card)] border border-maroon bg-surface p-3.5 text-[13.5px] leading-snug text-ink">
          <b className="text-maroon">Your account is paused.</b> Several students reported it, so you cannot post or start new chats, and your listings are hidden. Your existing chats still work. Write to the HokieHub team to have it reviewed.
        </p>
      )}
      {me.ok && me.data.moderator && (
        <Link href="/moderation" className="mt-5 flex h-12 items-center justify-center rounded-[14px] border border-maroon text-[15px] font-semibold text-maroon">
          Review reports
        </Link>
      )}
      <MyListings paused={paused} />
    </>
  );
}

async function MyListings({ paused }: { paused: boolean }) {
  const result = await myListings();
  if (!result.ok) {
    return <p className="mt-6 text-[13.5px] text-ink-muted">Your listings could not be loaded. Try again in a minute.</p>;
  }
  const { live, closed } = shelve(result.data);
  return (
    <section id="your-listings" className="mt-6 scroll-mt-4" aria-labelledby="listings-heading">
      <h2 id="listings-heading" className="font-display text-lg font-bold tracking-[-0.02em] text-ink">Your listings</h2>
      {live.length === 0 ? (
        <p className="mt-1 text-[13.5px] text-ink-muted">
          Nothing up right now.{" "}
          {!paused && <Link href="/post" className="font-semibold text-maroon underline underline-offset-2">Post something</Link>}
        </p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {live.map((l) => <Mine key={l.id} listing={l} paused={paused} />)}
        </ul>
      )}
      {closed.length > 0 && (
        <details className="mt-3 group">
          <summary className="cursor-pointer list-none text-[13.5px] font-semibold text-ink-muted">
            <span className="group-open:hidden">Show {closed.length} closed</span>
            <span className="hidden group-open:inline">Hide closed</span>
          </summary>
          <ul className="mt-2.5 space-y-2.5">
            {closed.map((l) => <Mine key={l.id} listing={l} paused={paused} />)}
          </ul>
        </details>
      )}
    </section>
  );
}

const STATUS_CHIP = {
  OPEN: { text: "On the feed", className: "bg-maroon text-white" },
  PENDING: { text: "Pending", className: "bg-stone-200 text-ink" },
  CLOSED: { text: "Closed", className: "bg-stone-200 text-ink-muted" },
} as const;

function Mine({ listing: l, paused }: { listing: Listing; paused: boolean }) {
  const held = l.held && l.status !== "CLOSED"; // once closed, the hold no longer matters to the owner
  const chip = held ? { text: "Hidden", className: "bg-ink text-white" } : STATUS_CHIP[l.status];
  const price = priceParts(l);
  return (
    <li className="rounded-[var(--radius-card)] border border-stone-200 bg-surface p-3">
      <div className="flex items-start gap-3">
        {l.photos[0] ? (
          <ListingPhoto photo={l.photos[0]} alt="" className="h-14 w-14 flex-none rounded-[10px] object-cover" />
        ) : (
          <AshlarCover seed={l.id} width={56} height={56} scale={0.6} className="h-14 w-14 flex-none rounded-[10px]" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-bold uppercase tracking-[.07em] text-ink-muted">
            {LANE_LABEL[l.kind]} · {price.amount}
            {price.unit}
          </p>
          {l.held || paused ? ( // a held listing, or any listing of a paused owner, has no page for anyone
            <p className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug text-ink">{l.title}</p>
          ) : (
            <Link href={`/listings/${l.id}`} className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug text-ink underline-offset-2 active:underline">
              {l.title}
            </Link>
          )}
        </div>
        <span className={`flex-none rounded-full px-2 py-[3px] text-[11.5px] font-bold ${chip.className}`}>{chip.text}</span>
      </div>
      {held && (
        <p className="mt-2.5 rounded-[10px] bg-stone-50 p-2.5 text-[13px] leading-snug text-ink">
          Other students reported this listing, so it is hidden while the HokieHub team reviews it. You can still close it.
        </p>
      )}
      {l.status !== "CLOSED" && !l.held && ended(l) && (
        <p className="mt-2.5 text-[13px] font-semibold text-orange-text">This has already happened. Close it so nobody asks about it.</p>
      )}
      {l.status !== "CLOSED" && (
        <div className="mt-2.5">
          <ListingControls listingId={l.id} title={l.title} controls={held ? controls(l).filter((c) => c.to === "CLOSED") : controls(l)} />
        </div>
      )}
    </li>
  );
}
