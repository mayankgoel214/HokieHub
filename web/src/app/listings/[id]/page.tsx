import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AshlarCover } from "@/components/ashlar-cover";
import { listing as getListing } from "@/lib/api";
import { ago, departure, dollars, LANE_LABEL, priceLabel, shortDate } from "@/lib/format";
import type { Listing } from "@/lib/types";

export default function ListingPage({ params }: PageProps<"/listings/[id]">) {
  return (
    <Suspense fallback={<div className="h-[300px] animate-pulse bg-stone-200" aria-busy="true" />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: Pick<PageProps<"/listings/[id]">, "params">) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const result = await getListing(id);
  if (!result.ok) {
    if (result.reason === "not-found") notFound();
    throw new Error("The listings service did not answer.");
  }
  const l = result.data;

  return (
    <main>
      <div className="relative">
        <AshlarCover seed={l.id} width={390} height={300} className="h-[300px] w-full" />
        <Link href="/" className="absolute left-3 top-3 rounded-full bg-surface px-3 py-1.5 text-sm text-ink" aria-label="Back to the feed">
          Back
        </Link>
      </div>

      <article className="px-4 pt-4">
        <p className="text-sm text-ink-muted">{LANE_LABEL[l.kind]} · posted {ago(l.createdAt)}</p>
        <h1 className="mt-1 font-display text-[28px] font-semibold leading-tight text-ink">{l.title}</h1>
        <p className="mt-2 font-display text-2xl font-semibold text-maroon tabular">{priceLabel(l)}</p>

        <Facts listing={l} />

        {l.body && <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-ink">{l.body}</p>}

        <div className="mt-5 flex items-center gap-3 rounded-[var(--radius-card)] border border-stone-200 bg-surface p-3">
          <AshlarCover seed={l.owner.id} width={44} height={44} className="h-11 w-11 rounded-full" />
          <div>
            <p className="text-[15px] text-ink">{l.owner.displayName}</p>
            {l.owner.verifiedVt && <p className="text-xs text-maroon">Confirmed @vt.edu address</p>}
          </div>
        </div>

        <SafetyNote listing={l} />

        <Link
          href="/you"
          className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-maroon text-[15px] font-semibold text-white active:bg-maroon-deep"
        >
          Message {l.owner.displayName.split(" ")[0]}
        </Link>
      </article>
    </main>
  );
}

function Facts({ listing: l }: { listing: Listing }) {
  const rows: [string, string][] = (() => {
    switch (l.kind) {
      case "SUBLET":
        return [
          ["Dates", `${shortDate(l.details.startsOn)} to ${shortDate(l.details.endsOn)}`],
          ["Area", l.details.area],
          ["Bedrooms", String(l.details.bedrooms)],
          ["Furnished", l.details.furnished ? "Yes" : "No"],
        ];
      case "TICKET":
        return [
          ["Game", `vs ${l.details.opponent}`],
          ["Date", shortDate(l.details.gameOn)],
          ["Face value", dollars(l.details.faceValueCents)],
        ];
      case "RIDE":
        return [
          ["From", l.details.origin],
          ["To", l.details.destination],
          ["Leaves", departure(l.details.departsAt)],
          [l.details.role === "OFFERING" ? "Seats" : "Needs", String(l.details.seats)],
        ];
      case "ITEM":
        return [["Category", l.details.category.charAt(0) + l.details.category.slice(1).toLowerCase().replace("_", " ")]];
    }
  })();
  return (
    <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-stone-200 bg-stone-200">
      {rows.map(([k, v]) => (
        <div key={k} className="bg-surface p-3">
          <dt className="text-xs text-ink-muted">{k}</dt>
          <dd className="mt-0.5 text-[15px] text-ink tabular">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The warning that matters for this kind, shown where the scam would start (research 01). */
function SafetyNote({ listing: l }: { listing: Listing }) {
  const note = {
    SUBLET: "Never pay a deposit before you have seen the place and met the person.",
    TICKET: "Get the ticket through the official HokieSports transfer before you pay. Screenshots do not get you in.",
    RIDE: "Share your trip with a friend, and agree the cost share before you leave.",
    ITEM: "Meet at the VT Police Exchange Zone, 330 Sterrett Drive. It is recorded and open all day.",
  }[l.kind];
  return <p className="mt-4 rounded-[var(--radius-card)] bg-stone-50 p-3 text-sm text-ink">{note}</p>;
}
