import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DecisionForm } from "@/components/moderation/decision-form";
import { agoPhrase, dollars, LANE_LABEL, memberSince } from "@/lib/format";
import { asMember } from "@/lib/member-api";
import type { Kind, Status } from "@/lib/types";

export const metadata = { title: "Reports · HokieHub", robots: { index: false } };

// Mirrors ModerationService in the API. Reporters are never included, not even here.
type Report = { reason: string; note: string; createdAt: string };
type Person = { id: string; displayName: string; memberSince: string };
type HeldListing = { id: string; title: string; kind: Kind; status: Status; body: string; priceCents: number; heldAt: string; owner: Person; reports: Report[]; photos: string[] };
type PausedMember = { id: string; displayName: string; memberSince: string; pausedAt: string; reports: Report[] };
type Queue = { listings: HeldListing[]; members: PausedMember[] };
type Entry = { action: string; target: string; reason: string; moderator: string; createdAt: string };

const REASON: Record<string, string> = {
  SCAM: "Scam", FAKE_SUBLET: "Fake sublet", ABOVE_FACE_VALUE: "Above face value", PROHIBITED: "Not allowed",
  HARASSMENT: "Harassment", IMPERSONATION: "Pretending to be someone", OTHER: "Other",
};
const ACTION: Record<string, string> = {
  RELEASE_LISTING: "Put back", CLOSE_LISTING: "Closed", LIFT_PAUSE: "Pause lifted", UPHOLD_PAUSE: "Pause kept",
};

export default function Moderation() {
  return (
    <main className="mx-auto max-w-[640px] px-4 pb-16 pt-5">
      <Link href="/you" className="text-[13.5px] font-semibold text-ink-muted">Back to your profile</Link>
      <h1 className="mt-2 font-display text-[28px] font-bold tracking-[-0.03em] text-ink">Reports</h1>
      <p className="mt-1 text-[13.5px] leading-snug text-ink-muted">
        Read only what each report is about. Never tell anyone who reported them.
      </p>
      <Suspense fallback={<div className="mt-5 h-48 animate-pulse rounded-[var(--radius-card)] bg-stone-200" aria-busy="true" />}>
        <Cases />
      </Suspense>
    </main>
  );
}

async function Cases() {
  const [queue, log] = await Promise.all([asMember<Queue>("/api/moderation/queue"), asMember<Entry[]>("/api/moderation/log")]);
  if (!queue.ok) {
    if (queue.reason === "signed-out") redirect("/you?next=/moderation");
    if (queue.status === 403) notFound(); // not a moderator: the page does not exist for them
    return <p className="mt-5 text-[15px] text-ink-muted">The reports could not load. Try again in a minute.</p>;
  }
  const { listings, members } = queue.data;
  return (
    <>
      <section className="mt-6" aria-labelledby="held-heading">
        <h2 id="held-heading" className="font-display text-lg font-bold tracking-[-0.02em] text-ink">Hidden listings ({listings.length})</h2>
        {listings.length === 0 ? <Empty /> : (
          <ul className="mt-3 space-y-3">
            {listings.map((l) => (
              <li key={l.id} className="rounded-[var(--radius-card)] border border-stone-200 bg-surface p-3.5">
                <p className="text-[11.5px] font-bold uppercase tracking-[.07em] text-ink-muted">
                  {LANE_LABEL[l.kind]} · {dollars(l.priceCents)} · hidden {agoPhrase(l.heldAt)}
                  {l.status === "CLOSED" && " · closed by its owner"}
                </p>
                <h3 className="mt-0.5 text-[16px] font-semibold leading-snug text-ink">{l.title}</h3>
                {l.photos.length > 0 && (
                  <div className="mt-2 flex gap-1.5 overflow-x-auto">
                    {l.photos.map((url, i) => (
                      // eslint-disable-next-line @next/next/no-img-element -- already resized by the API
                      <img key={url} src={url} alt={`${l.title}, photo ${i + 1}`} className="h-20 w-20 flex-none rounded-[8px] object-cover" loading="lazy" />
                    ))}
                  </div>
                )}
                {l.body && <p className="mt-1 line-clamp-4 whitespace-pre-line text-[13.5px] leading-snug text-ink-muted">{l.body}</p>}
                <p className="mt-2 text-[13px] text-ink">
                  Posted by <b>{l.owner.displayName}</b>, member since {memberSince(l.owner.memberSince)}
                </p>
                <Reports reports={l.reports} />
                <DecisionForm
                  targetId={l.id}
                  subject={l.title}
                  choices={[{ verdict: "release", label: "Put it back" }, { verdict: "close", label: "Close for good", strong: true }]}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8" aria-labelledby="paused-heading">
        <h2 id="paused-heading" className="font-display text-lg font-bold tracking-[-0.02em] text-ink">Paused people ({members.length})</h2>
        {members.length === 0 ? <Empty /> : (
          <ul className="mt-3 space-y-3">
            {members.map((m) => (
              <li key={m.id} className="rounded-[var(--radius-card)] border border-stone-200 bg-surface p-3.5">
                <h3 className="text-[16px] font-semibold text-ink">{m.displayName}</h3>
                <p className="mt-0.5 text-[13px] text-ink-muted">
                  Member since {memberSince(m.memberSince)} · paused {agoPhrase(m.pausedAt)}
                </p>
                <Reports reports={m.reports} />
                <p className="mt-2 text-[12.5px] leading-snug text-ink-muted">
                  To read the chats behind these reports, use the query in docs/moderation.md. Open only the chats these reports are about.
                </p>
                <DecisionForm
                  targetId={m.id}
                  subject={m.displayName}
                  choices={[{ verdict: "lift", label: "Lift the pause" }, { verdict: "uphold", label: "Keep paused", strong: true }]}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8" aria-labelledby="log-heading">
        <h2 id="log-heading" className="font-display text-lg font-bold tracking-[-0.02em] text-ink">Decisions</h2>
        {!log.ok || log.data.length === 0 ? (
          <p className="mt-1 text-[13.5px] text-ink-muted">{log.ok ? "No decisions yet." : "The log could not load."}</p>
        ) : (
          <ol className="mt-3 overflow-hidden rounded-[var(--radius-card)] border border-stone-200 bg-surface">
            {log.data.map((e, i) => (
              <li key={i} className="border-b border-stone-200 px-3.5 py-2.5 last:border-b-0">
                <p className="text-[13.5px] text-ink">
                  <b>{ACTION[e.action] ?? e.action}</b>: {e.target}
                </p>
                <p className="mt-0.5 text-[13px] leading-snug text-ink-muted">&ldquo;{e.reason}&rdquo; · {e.moderator} · {agoPhrase(e.createdAt)}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

function Empty() {
  return <p className="mt-1 text-[13.5px] text-ink-muted">Nothing waiting.</p>;
}

function Reports({ reports }: { reports: Report[] }) {
  if (reports.length === 0) return null;
  return (
    <ul className="mt-2.5 space-y-1.5 rounded-[10px] bg-stone-50 p-2.5" aria-label={`${reports.length} reports`}>
      {reports.map((r, i) => (
        <li key={i} className="text-[13px] leading-snug text-ink">
          <b>{REASON[r.reason] ?? r.reason}</b>
          <span className="text-ink-muted"> · {agoPhrase(r.createdAt)}</span>
          {r.note && <span className="block text-ink-muted">&ldquo;{r.note}&rdquo;</span>}
        </li>
      ))}
    </ul>
  );
}
