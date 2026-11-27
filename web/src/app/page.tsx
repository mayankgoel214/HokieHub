import Link from "next/link";
import { Suspense } from "react";
import { ListingCard } from "@/components/listing-card";
import { feed } from "@/lib/api";
import type { Kind } from "@/lib/types";

const LANES: { kind?: Kind; label: string }[] = [
  { label: "All" },
  { kind: "SUBLET", label: "Sublets" },
  { kind: "TICKET", label: "Tickets" },
  { kind: "RIDE", label: "Rides" },
  { kind: "ITEM", label: "Market" },
];

const KINDS = new Set<string>(["SUBLET", "TICKET", "RIDE", "ITEM"]);

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <Feed searchParams={searchParams} />
    </Suspense>
  );
}

async function Feed({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams;
  const lane = typeof params.lane === "string" && KINDS.has(params.lane) ? (params.lane as Kind) : undefined;
  const q = typeof params.q === "string" ? params.q.slice(0, 100) : undefined;
  const result = await feed({ kind: lane, q });

  return (
    <main>
      <header className="flex h-14 items-center justify-between px-4">
        <h1 className="font-display text-[22px] font-bold tracking-tight text-maroon">HokieHub</h1>
        <Link href="/you" className="rounded-full border border-stone-300 px-3 py-1 text-sm text-ink">
          Sign in
        </Link>
      </header>

      <form action="/" className="px-4">
        {lane && <input type="hidden" name="lane" value={lane} />}
        <label className="sr-only" htmlFor="q">Search</label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Sublets, tickets, rides, stuff"
          className="h-11 w-full rounded-[var(--radius-field)] border border-stone-200 bg-stone-50 px-3 text-[15px] text-ink placeholder:text-ink-muted focus:border-maroon focus:outline-none"
        />
      </form>

      <nav className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4" aria-label="Lanes">
        {LANES.map(({ kind, label }) => {
          const active = kind === lane;
          const href = { pathname: "/", query: { ...(kind && { lane: kind }), ...(q && { q }) } };
          return (
            <Link
              key={label}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm ${active ? "bg-maroon text-white" : "border border-stone-300 bg-surface text-ink"}`}
            >
              {label}
            </Link>
          );
        })}
      </nav>

      <section className="mt-4 px-4">
        {!result.ok ? (
          <Empty title="Can't reach HokieHub right now" body="The listings service did not answer. Try again in a minute." />
        ) : result.data.length === 0 ? (
          <Empty title={q ? `Nothing for "${q}" yet` : "Nothing here yet"} body="Be the first: post something with the orange button." />
        ) : (
          <ul className="grid grid-cols-2 gap-3">
            {result.data.map((l) => (
              <li key={l.id}>
                <ListingCard listing={l} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-8 px-4 text-center text-xs text-ink-muted">Not affiliated with Virginia Tech.</p>
    </main>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-stone-200 bg-surface px-5 py-10 text-center">
      <svg viewBox="0 0 120 40" className="mx-auto h-10 w-32" aria-hidden="true">
        <path d="M0 40 L22 18 L36 28 L58 6 L78 24 L92 14 L120 36 V40 Z" fill="var(--color-stone-300)" />
        <path d="M0 40 L30 26 L50 34 L74 20 L100 32 L120 28 V40 Z" fill="var(--color-stone-200)" />
      </svg>
      <p className="mt-3 font-display text-lg font-semibold text-ink">{title}</p>
      <p className="mt-1 text-sm text-ink-muted">{body}</p>
    </div>
  );
}

/** Stone blocks, not grey bars, while the feed loads. */
function FeedSkeleton() {
  return (
    <main aria-busy="true">
      <header className="flex h-14 items-center px-4">
        <span className="font-display text-[22px] font-bold tracking-tight text-maroon">HokieHub</span>
      </header>
      <div className="mx-4 h-11 rounded-[var(--radius-field)] bg-stone-200" />
      <ul className="mt-14 grid grid-cols-2 gap-3 px-4">
        {[0, 1, 2, 3].map((i) => (
          <li key={i} className="aspect-[4/6] animate-pulse rounded-[var(--radius-card)] bg-stone-200" />
        ))}
      </ul>
    </main>
  );
}
