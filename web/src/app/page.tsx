import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AshlarCover } from "@/components/ashlar-cover";
import { Icon } from "@/components/icon";
import { ListingCard } from "@/components/listing-card";
import { RideRow } from "@/components/ride-row";
import { TabBar } from "@/components/tab-bar";
import { WakingUp } from "@/components/waking-up";
import { feed } from "@/lib/api";
import { byDeparture, frontPage, isRide, type Ride } from "@/lib/front-page";
import type { Kind, Listing } from "@/lib/types";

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
    <div className="pb-24">
      <Suspense fallback={<FeedSkeleton />}>
        <Feed searchParams={searchParams} />
      </Suspense>
      <TabBar active="home" />
    </div>
  );
}

async function Feed({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  await connection(); // the feed is live data and reads the clock ("2h ago", "leaving soon")
  const params = await searchParams;
  const lane = typeof params.lane === "string" && KINDS.has(params.lane) ? (params.lane as Kind) : undefined;
  const q = typeof params.q === "string" && params.q.trim() ? params.q.trim().slice(0, 100) : undefined;
  const front = !lane && !q;

  // The front page asks for rides separately, so a busy market never pushes tonight's rides out.
  const [main, rides] = await Promise.all([
    feed({ kind: lane, q, size: 40 }),
    front ? feed({ kind: "RIDE", size: 50 }) : Promise.resolve(null),
  ]);

  return (
    <main>
      <Header q={q} lane={lane} />
      {!main.ok && main.reason === "unreachable" ? (
        <WakingUp />
      ) : !main.ok ? (
        <Empty title="Can't reach HokieHub right now" body="The listings service did not answer. Try again in a minute." />
      ) : front ? (
        <FrontPage {...frontPage(main.data, rides?.ok ? rides.data : [], requestTime())} />
      ) : (
        <Results listings={main.data} q={q} lane={lane} />
      )}
      <p className="px-4 pb-7 pt-1 text-center text-[12.5px] text-ink-muted">Not affiliated with Virginia Tech.</p>
    </main>
  );
}

/** Read once per request, so the whole page agrees on "now". Only called after connection(). */
function requestTime(): number {
  return new Date().getTime();
}

function FrontPage({ soon, rest, fresh }: { soon: Ride[]; rest: Listing[]; fresh: boolean }) {
  if (soon.length === 0 && rest.length === 0) {
    return <Empty title="Nothing here yet" body="Be the first: post something with the orange button." />;
  }
  return (
    <>
      {soon.length > 0 && (
        <>
          <Section title="Leaving soon" link={{ href: "/?lane=RIDE", label: "All rides" }} />
          <ul className="flex flex-col gap-2 px-4">
            {soon.map((r) => (
              <li key={r.id}>
                <RideRow listing={r} />
              </li>
            ))}
          </ul>
        </>
      )}
      {rest.length > 0 && (
        <>
          <Section title={fresh ? "Fresh today" : "Latest"} />
          <Grid listings={rest} />
          <p className="px-4 pb-4 text-center text-[12.5px] text-ink-muted">You are all caught up.</p>
        </>
      )}
    </>
  );
}

/** A lane or a search: rides as a timetable by departure, everything else as cards. */
function Results({ listings, q, lane }: { listings: Listing[]; q?: string; lane?: Kind }) {
  if (listings.length === 0) {
    return <Empty title={q ? `Nothing for "${q}" yet` : "Nothing here yet"} body="Be the first: post something with the orange button." />;
  }
  const rides = listings.filter(isRide).sort(byDeparture);
  const rest = listings.filter((l) => !isRide(l));
  const label = LANES.find((l) => l.kind === lane)?.label ?? "Results";
  return (
    <>
      {rides.length > 0 && (
        <>
          <Section title={lane === "RIDE" ? "By departure" : "Rides"} />
          <ul className="flex flex-col gap-2 px-4 pb-2">
            {rides.map((r) => (
              <li key={r.id}>
                <RideRow listing={r} />
              </li>
            ))}
          </ul>
        </>
      )}
      {rest.length > 0 && (
        <>
          <Section title={q ? `${label} for "${q}"` : label} />
          <Grid listings={rest} />
        </>
      )}
    </>
  );
}

function Header({ q, lane }: { q?: string; lane?: Kind }) {
  return (
    <>
      <header className="flex items-center justify-between px-4 pb-2.5 pt-3">
        <Link href="/" className="font-display text-[27px] font-extrabold leading-none tracking-[-0.035em] text-maroon" style={{ fontVariationSettings: '"opsz" 96' }}>
          Hokie<span className="text-ink">Hub</span>
        </Link>
        <Link href="/you" aria-label="Sign in" className="h-9 w-9 overflow-hidden rounded-full shadow-[0_0_0_2px_var(--color-surface),0_0_0_3px_var(--color-stone-200)]">
          <AshlarCover seed="signed-out" width={36} height={36} scale={0.55} className="h-full w-full" />
        </Link>
      </header>

      <form action="/" role="search" className="mx-4 flex h-12 items-center gap-2.5 rounded-xl border border-stone-200 bg-surface px-3.5 focus-within:border-maroon">
        {lane && <input type="hidden" name="lane" value={lane} />}
        <Icon name="search" className="h-[22px] w-[22px] text-ink-muted" />
        <label className="sr-only" htmlFor="q">Search</label>
        <input
          id="q"
          name="q"
          type="search"
          enterKeyHint="search"
          defaultValue={q}
          placeholder="Search sublets, tickets, rides, stuff"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-muted focus:outline-none"
        />
      </form>

      <nav className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1 pt-3.5" aria-label="Lanes">
        {LANES.map(({ kind, label }) => {
          const active = kind === lane;
          return (
            <Link
              key={label}
              href={{ pathname: "/", query: { ...(kind && { lane: kind }), ...(q && { q }) } }}
              aria-current={active ? "page" : undefined}
              className={`flex h-10 flex-none items-center rounded-full border px-4 text-sm font-semibold ${
                active ? "border-maroon bg-maroon text-white" : "border-stone-200 bg-surface text-ink"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

function Section({ title, link }: { title: string; link?: { href: string; label: string } }) {
  return (
    <div className="flex items-baseline justify-between px-4 pb-2.5 pt-[18px]">
      <h2 className="font-display text-xl font-bold tracking-[-0.02em] text-ink">{title}</h2>
      {link && (
        <Link href={link.href} className="text-sm font-semibold text-maroon">
          {link.label}
        </Link>
      )}
    </div>
  );
}

function Grid({ listings }: { listings: Listing[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 px-4 pb-5">
      {listings.map((l) => (
        <li key={l.id}>
          <ListingCard listing={l} />
        </li>
      ))}
    </ul>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-4 mt-5 rounded-[var(--radius-card)] border border-stone-200 bg-surface px-5 py-10 text-center">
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
      <header className="flex items-center px-4 pb-2.5 pt-3">
        <span className="font-display text-[27px] font-extrabold leading-none tracking-[-0.035em] text-maroon">
          Hokie<span className="text-ink">Hub</span>
        </span>
      </header>
      <div className="mx-4 h-12 rounded-xl bg-stone-200" />
      <div className="mt-16 flex flex-col gap-2 px-4">
        <div className="h-[74px] animate-pulse rounded-[var(--radius-card)] bg-stone-200" />
        <div className="h-[74px] animate-pulse rounded-[var(--radius-card)] bg-stone-200" />
      </div>
      <ul className="mt-12 grid grid-cols-2 gap-3 px-4">
        {[0, 1].map((i) => (
          <li key={i} className="h-[260px] animate-pulse rounded-[var(--radius-card)] bg-stone-200" />
        ))}
      </ul>
    </main>
  );
}
