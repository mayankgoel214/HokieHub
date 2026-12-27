import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { AshlarCover } from "@/components/ashlar-cover";
import { Icon, type IconName } from "@/components/icon";
import { MessageButton } from "@/components/chat/message-button";
import { Gallery } from "@/components/photos/gallery";
import { PhotoManager } from "@/components/photos/photo-manager";
import { ListingControls } from "@/components/listing-controls";
import { ReportListingLink } from "@/components/safety/report-listing-link";
import { WakingUp } from "@/components/waking-up";
import { controls } from "@/lib/my-listings";
import { listing as getListing } from "@/lib/api";
import { currentMember } from "@/lib/session";
import { agoPhrase, bigDate, departureParts, dollars, LANE_LABEL, memberSince, priceParts, stayLength, stayMonths } from "@/lib/format";
import type { Listing } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ListingPage({ params }: PageProps<"/listings/[id]">) {
  return (
    <Suspense fallback={<div className="h-[270px] animate-pulse bg-stone-200" aria-busy="true" />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: Pick<PageProps<"/listings/[id]">, "params">) {
  await connection(); // live data, and "posted 3h ago" reads the clock
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [result, me] = await Promise.all([getListing(id), currentMember()]);
  if (!result.ok) {
    if (result.reason === "not-found") notFound();
    if (result.reason === "unreachable") return <WakingUp />;
    throw new Error("The listings service did not answer.");
  }
  const l = result.data;
  const price = priceParts(l);
  const firstName = l.owner.displayName.split(" ")[0];

  return (
    <main className="pb-[110px]">
      <div className="relative h-[270px]">
        {l.photos.length > 0 ? (
          <div className="absolute inset-0">
            <Gallery photos={l.photos} title={l.title} />
          </div>
        ) : (
          <AshlarCover seed={l.id} width={390} height={270} scale={1.6} className="absolute inset-0 h-full w-full" />
        )}
        <Link
          href="/"
          aria-label="Back to the feed"
          className="absolute left-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-surface text-ink shadow-[0_2px_8px_-2px_rgba(31,26,28,.3)]"
        >
          <Icon name="back" />
        </Link>
        <span className="pointer-events-none absolute bottom-9 left-4 rounded-full bg-surface px-2.5 py-[5px] text-xs font-semibold text-ink">
          {l.photos.length === 0 ? "No photos yet · stone cover" : l.photos.length === 1 ? "1 photo" : `${l.photos.length} photos · swipe`}
        </span>
      </div>

      <article className="relative -mt-[22px] rounded-t-[22px] bg-bg px-4 pb-6 pt-[18px]">
        <p className="text-xs font-bold uppercase tracking-[.07em] text-ink-muted">{eyebrow(l)}</p>
        <h1 className="mt-1.5 font-display text-[29px] font-bold leading-[1.08] tracking-[-0.03em] text-ink" style={{ fontVariationSettings: '"opsz" 48' }}>
          {l.title}
        </h1>
        <p className="mt-2 flex items-baseline gap-2">
          <b className="font-display text-[26px] font-extrabold tracking-[-0.02em] text-maroon">
            {price.amount}
            {l.kind === "SUBLET" && "/mo"}
          </b>
          <span className="text-sm text-ink-muted">{priceNote(l)}</span>
        </p>

        {l.status === "PENDING" && (
          <p className="mt-3 rounded-[var(--radius-card)] bg-stone-200 p-3 text-[13.5px] leading-snug text-ink">
            <b>Pending.</b> {me?.id === l.owner.id ? "You are holding this for someone, so it is off the feed." : `${firstName} is holding this for someone. You can still ask in case it falls through.`}
          </p>
        )}
        <When listing={l} />
        <Facts listing={l} />

        {l.body && <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-ink">{l.body}</p>}

        <div className="mt-4 flex items-center gap-3 rounded-[var(--radius-card)] border border-stone-200 bg-surface p-3">
          <AshlarCover seed={l.owner.id} width={52} height={52} scale={0.6} className="h-[52px] w-[52px] flex-none rounded-full" />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-base font-semibold text-ink">
              {l.owner.displayName}
              {l.owner.verifiedVt && (
                <span className="inline-flex items-center gap-1 rounded-full bg-maroon py-[3px] pl-1.5 pr-2 text-[11.5px] font-bold text-white">
                  <Icon name="check" className="h-[13px] w-[13px]" strokeWidth={2.6} />
                  Verified Hokie
                </span>
              )}
            </p>
            <p className="mt-[3px] text-[13px] text-ink-muted">@vt.edu email confirmed · Member since {memberSince(l.owner.memberSince)}</p>
          </div>
        </div>

        {me?.id === l.owner.id && l.status !== "CLOSED" && <PhotoManager listingId={l.id} title={l.title} photos={l.photos} />}
        <Safety listing={l} />
        {me?.id !== l.owner.id && <ReportListingLink listingId={l.id} />}
        <p className="mt-5 text-center text-[12.5px] text-ink-muted">Posted {agoPhrase(l.createdAt)} · Not affiliated with Virginia Tech.</p>
      </article>

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-surface pb-[max(env(safe-area-inset-bottom),16px)] pt-3">
        <div className="mx-auto max-w-[480px] px-4">
          {me?.id === l.owner.id && l.status !== "CLOSED" ? (
            <ListingControls listingId={l.id} title={l.title} controls={controls(l)} wide />
          ) : me?.id === l.owner.id ? (
            <p className="flex h-[52px] items-center justify-center rounded-[14px] border border-stone-300 text-[15px] font-semibold text-ink-muted">
              You closed this listing
            </p>
          ) : l.status === "CLOSED" ? (
            <p className="flex h-[52px] items-center justify-center rounded-[14px] border border-stone-300 text-[15px] font-semibold text-ink-muted">
              This listing is closed
            </p>
          ) : (
            <MessageButton listingId={l.id} name={firstName} />
          )}
        </div>
      </div>
    </main>
  );
}

function eyebrow(l: Listing): string {
  switch (l.kind) {
    case "SUBLET":
      return [LANE_LABEL.SUBLET, `${l.details.bedrooms} ${l.details.bedrooms === 1 ? "bedroom" : "bedrooms"}`, l.details.furnished ? "Furnished" : "Unfurnished"].join(" · ");
    case "TICKET":
      return [LANE_LABEL.TICKET, SPORT[l.details.sport], "Student"].join(" · ");
    case "RIDE":
      return [LANE_LABEL.RIDE, l.details.role === "OFFERING" ? "Offering" : "Looking", `${l.details.seats} ${l.details.seats === 1 ? "seat" : "seats"}`].join(" · ");
    case "ITEM":
      return [LANE_LABEL.ITEM, CONDITION[l.details.condition] ?? "Service"].filter(Boolean).join(" · ");
  }
}

function priceNote(l: Listing): string {
  switch (l.kind) {
    case "SUBLET":
      return "rent, paid to the leaseholder";
    case "TICKET":
      return l.priceCents === l.details.faceValueCents ? "face value" : `face value ${dollars(l.details.faceValueCents)}`;
    case "RIDE":
      return l.details.role === "OFFERING" ? "per seat, gas share" : "offered toward gas";
    case "ITEM":
      return priceParts(l).unit === "/hr" ? "per hour" : "";
  }
}

const SPORT = { FOOTBALL: "Football", MENS_BASKETBALL: "Men's basketball", WOMENS_BASKETBALL: "Women's basketball" } as const;
const CONDITION: Record<string, string | undefined> = { NEW: "New", LIKE_NEW: "Like new", GOOD: "Good condition", FAIR: "Fair condition" };

/** The card that answers "when?", in orange. Market items have no when. */
function When({ listing: l }: { listing: Listing }) {
  if (l.kind === "SUBLET") {
    const from = bigDate(l.details.startsOn);
    const to = bigDate(l.details.endsOn);
    const [m1, m2] = stayMonths(l.details.startsOn, l.details.endsOn);
    return (
      <WhenCard label="Dates">
        <div className="grid grid-cols-[1fr_28px_1fr] items-end">
          <BigWhen label="Move in" big={from.big} sub={from.sub} />
          <span className="pb-[26px] text-stone-500"><Icon name="arrow" className="h-5 w-5" /></span>
          <BigWhen label="Move out" big={to.big} sub={to.sub} />
        </div>
        <div className="relative mt-3.5 h-2 overflow-hidden rounded bg-stone-200">
          <i className="absolute inset-0 rounded bg-orange" />
        </div>
        <div className="mt-1.5 flex justify-between text-[11.5px] font-semibold text-ink-muted">
          <span>{m1}</span>
          <span>{m2}</span>
        </div>
        <p className="mt-2 text-[13px] font-semibold text-ink">{stayLength(l.details.startsOn, l.details.endsOn)}.</p>
      </WhenCard>
    );
  }
  if (l.kind === "RIDE") {
    const t = departureParts(l.details.departsAt);
    return (
      <WhenCard label="Departure">
        <div className="grid grid-cols-[1fr_28px_1fr] items-end">
          <BigWhen label="Leaves" big={`${t.time} ${t.meridiem}`} sub={t.day} />
          <span className="pb-[26px] text-stone-500"><Icon name="arrow" className="h-5 w-5" /></span>
          <div>
            <span className="block text-xs font-semibold text-ink-muted">To</span>
            <p className="mt-0.5 font-display text-[22px] font-bold leading-[1.1] tracking-[-0.02em] text-ink">{l.details.destination}</p>
            <p className="mt-px text-[13px] text-ink-muted">from {l.details.origin}</p>
          </div>
        </div>
      </WhenCard>
    );
  }
  if (l.kind === "TICKET") {
    const d = bigDate(l.details.gameOn);
    return (
      <WhenCard label="Game">
        <div className="grid grid-cols-[1fr_28px_1fr] items-end">
          <BigWhen label="Game day" big={d.big} sub={d.sub} />
          <span />
          <div>
            <span className="block text-xs font-semibold text-ink-muted">Opponent</span>
            <p className="mt-0.5 font-display text-[22px] font-bold leading-[1.1] tracking-[-0.02em] text-ink">vs {l.details.opponent}</p>
            <p className="mt-px text-[13px] text-ink-muted">{l.details.sport === "FOOTBALL" ? "Lane Stadium" : "Cassell Coliseum"}</p>
          </div>
        </div>
      </WhenCard>
    );
  }
  return null;
}

function WhenCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="mt-4 rounded-[var(--radius-card)] border border-stone-200 bg-surface px-3.5 pb-3 pt-3.5">
      {children}
    </section>
  );
}

function BigWhen({ label, big, sub }: { label: string; big: string; sub: string }) {
  return (
    <div>
      <span className="block text-xs font-semibold text-ink-muted">{label}</span>
      <p className="mt-0.5 font-display text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] text-orange-text" style={{ fontVariationSettings: '"opsz" 72' }}>
        {big}
      </p>
      <p className="mt-px text-[13px] text-ink-muted">{sub}</p>
    </div>
  );
}

function Facts({ listing: l }: { listing: Listing }) {
  const rows: { icon: IconName; title: string; body: string }[] = (() => {
    switch (l.kind) {
      case "SUBLET":
        return [
          { icon: "pin", title: l.details.area, body: "The exact address is never posted publicly. Ask the leaseholder when you message." },
          { icon: "bed", title: `${l.details.bedrooms} ${l.details.bedrooms === 1 ? "bedroom" : "bedrooms"}, ${l.details.furnished ? "furnished" : "unfurnished"}`, body: "Check with the landlord that subletting is allowed on this lease." },
        ];
      case "TICKET":
        return [
          { icon: "ticket", title: `Face value ${dollars(l.details.faceValueCents)}`, body: "Student tickets can never be listed above face value on HokieHub. Virginia Tech does not allow it." },
          { icon: "check", title: "Transferred through HokieSports", body: "The seller sends it from the official app and you have 48 hours to accept. You need your Hokie Passport at the gate." },
        ];
      case "RIDE":
        return [
          { icon: "car", title: `${l.details.origin} to ${l.details.destination}`, body: l.details.role === "OFFERING" ? `${l.details.seats} ${l.details.seats === 1 ? "seat" : "seats"} open. Agree the pickup spot in chat.` : `Needs ${l.details.seats} ${l.details.seats === 1 ? "seat" : "seats"}.` },
        ];
      case "ITEM":
        return [{ icon: "tag", title: l.details.category === "SERVICES" ? "Service" : (CONDITION[l.details.condition] ?? "Item"), body: "Meet somewhere public to hand it over." }];
    }
  })();
  return (
    <div className="mt-4 border-t border-stone-200">
      {rows.map((r) => (
        <div key={r.title} className="grid grid-cols-[36px_1fr] items-start gap-2.5 border-b border-stone-200 py-[13px]">
          <span className="grid h-9 w-9 place-items-center rounded-[10px] border border-stone-200 bg-surface text-maroon">
            <Icon name={r.icon} className="h-[19px] w-[19px]" />
          </span>
          <div>
            <b className="block text-[15px] font-semibold text-ink">{r.title}</b>
            <p className="mt-0.5 text-[13.5px] leading-[1.4] text-ink-muted">{r.body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

/** The warning that matters for this kind, where the scam would start (research 01). */
function Safety({ listing: l }: { listing: Listing }) {
  const note = {
    SUBLET: ["Never pay a deposit before you have seen the place.", "Tour it in person first. Swap keys at the VTPD Exchange Zone on Sterrett Drive if you can."],
    TICKET: ["Never pay before the transfer arrives.", "Accept the ticket in HokieSports first. A screenshot will not get you through the gate."],
    RIDE: ["Share your trip with a friend.", "Agree the cost share and pickup spot before you leave, and meet somewhere public."],
    ITEM: ["Meet at the VTPD Exchange Zone.", "330 Sterrett Drive: three video-recorded spots, free, and an officer can be asked to stand by."],
  }[l.kind];
  return (
    <div className="mt-3 flex gap-3 rounded-[var(--radius-card)] bg-stone-200 p-3.5">
      <span className="text-maroon"><Icon name="shield" className="h-6 w-6" /></span>
      <div>
        <b className="block text-[15px] font-bold leading-[1.3] text-ink">{note[0]}</b>
        <p className="mt-1 text-[13.5px] leading-[1.4] text-ink">{note[1]}</p>
      </div>
    </div>
  );
}
