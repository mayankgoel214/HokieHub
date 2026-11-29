"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { submitListing } from "@/app/post/actions";
import { AshlarCover } from "@/components/ashlar-cover";
import { Icon, type IconName } from "@/components/icon";
import { PhotoPicker } from "@/components/photos/photo-picker";
import { uploadAll } from "@/components/photos/upload";
import { MAX_PHOTOS } from "@/lib/photos";
import { DraftFromPhoto } from "@/components/post/draft-from-photo";
import { Field, MoneyInput, Segmented, Stepper, TextArea, TextInput } from "@/components/post/fields";
import { applyDraft, type Draft } from "@/lib/draft";
import { check, suggestedTitle, switchKind, toCents, toRequest, type Errors, type PostForm } from "@/lib/post";
import type { Kind } from "@/lib/types";

const LANES: { kind: Kind; title: string; sub: string; icon: IconName; seed: string }[] = [
  { kind: "SUBLET", title: "Sublet", sub: "Room or lease", icon: "bed", seed: "lane-sublet" },
  { kind: "TICKET", title: "Ticket", sub: "Game by game", icon: "ticket", seed: "lane-ticket" },
  { kind: "RIDE", title: "Ride", sub: "Offer or ask", icon: "car", seed: "lane-ride" },
  { kind: "ITEM", title: "Market", sub: "Items, services", icon: "tag", seed: "lane-market" },
];

type Banner = { tone: "signin" } | { tone: "error"; message: string } | { tone: "photos"; message: string; href: string } | null;

/** Error keys whose message sits under a field with a different id (the ride's day and time). */
const FIELD_FOR: Record<string, string> = { departsAt: "date" };
/** Every error key that has a visible place in some form; anything else goes to the banner. */
const PLACED = new Set(["title", "body", "priceCents", "area", "startsOn", "endsOn", "opponent", "gameOn", "faceValueCents", "origin", "destination", "departsAt", "seats"]);

function scrollToFirst(errors: Errors) {
  const first = Object.keys(errors)[0];
  if (!first) return;
  document.getElementById(`field-${FIELD_FOR[first] ?? first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
}

export function PostFlow({ canDraft = false }: { canDraft?: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState<PostForm | null>(null);
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [banner, setBanner] = useState<Banner>(null);
  const [sending, startSending] = useTransition();
  const [photos, setPhotos] = useState<File[]>([]);
  /** Set once the listing exists: from then on Post can never create a second one (review finding). */
  const [postedId, setPostedId] = useState<string | null>(null);
  const [photoProgress, setPhotoProgress] = useState<{ done: number; total: number } | null>(null);
  /** The form as it is now, for a draft that arrives seconds after it was asked for (decision 17). */
  const latest = useRef(form);
  useEffect(() => {
    latest.current = form;
  }, [form]);

  // Errors appear once the student has tried to post, then update as they type.
  const errors: Errors = form && tried ? { ...check(form, new Date()), ...serverErrors } : {};
  const update = (patch: Partial<PostForm>) => {
    setForm((f) => (f ? ({ ...f, ...patch } as PostForm) : f));
    setServerErrors({});
    setBanner(null);
  };

  /** Fills what the student has not typed yet; returns what it filled, for the note it shows. */
  const draftArrived = (draft: Draft): string[] => {
    const now = latest.current;
    if (now?.kind !== "ITEM") return []; // they moved to another lane while it was drafting
    const { form: next, filled } = applyDraft(now, draft);
    latest.current = next;
    // Through the updater, so a keystroke that landed after `now` was read is not lost.
    setForm((f) => (f?.kind === "ITEM" ? applyDraft(f, draft).form : f));
    setServerErrors({});
    setBanner(null);
    return filled;
  };

  const choose = (kind: Kind) => {
    if (form?.kind === kind) return;
    setForm((f) => switchKind(f, kind));
    setTried(false);
    setServerErrors({});
    setBanner(null);
  };

  const submit = () => {
    if (!form) return;
    setTried(true);
    const found = check(form, new Date());
    if (Object.keys(found).length > 0) {
      scrollToFirst(found);
      return;
    }
    startSending(async () => {
      const outcome = await submitListing(toRequest(form));
      if (outcome.ok) setPostedId(outcome.id);
      if (outcome.ok && photos.length > 0) {
        setPhotoProgress({ done: 0, total: photos.length });
        const report = await uploadAll(outcome.id, photos, (done) => setPhotoProgress({ done, total: photos.length }));
        setPhotoProgress(null);
        if (report.failed.length > 0) {
          // The listing is up; say plainly which photos did not make it instead of losing them silently.
          setBanner({ tone: "photos", message: `Your listing is posted, but ${report.failed.length === 1 ? "one photo" : `${report.failed.length} photos`} did not upload. ${report.failed[0]}`, href: `/listings/${outcome.id}` });
          return;
        }
        router.push(`/listings/${outcome.id}`);
      } else if (outcome.ok) router.push(`/listings/${outcome.id}`);
      else if (outcome.reason === "signed-out") setBanner({ tone: "signin" });
      else if (outcome.reason === "invalid") {
        setServerErrors(outcome.errors);
        const unplaced = Object.entries(outcome.errors).filter(([k]) => !PLACED.has(k));
        if (unplaced.length > 0) setBanner({ tone: "error", message: unplaced.map(([, m]) => m).join(" ") });
        scrollToFirst(outcome.errors);
      }
      else setBanner({ tone: "error", message: outcome.message });
    });
  };

  return (
    <main className="pb-[120px]">
      <header className="flex items-center justify-between pl-1.5 pr-2 pt-1">
        <Link href="/" aria-label="Close" className="grid h-11 w-11 place-items-center rounded-full text-ink">
          <Icon name="x" />
        </Link>
        <h1 className="text-base font-bold text-ink">New listing</h1>
        <span className="pr-2.5 text-[13px] font-semibold text-ink-muted">Step {form ? 2 : 1} of 2</span>
      </header>
      <div className="flex gap-1.5 px-4 pt-1" aria-hidden="true">
        <i className="h-1 flex-1 rounded-sm bg-maroon" />
        <i className={`h-1 flex-1 rounded-sm ${form ? "bg-maroon" : "bg-stone-200"}`} />
      </div>

      <h2 className="px-4 pb-3 pt-[18px] font-display text-2xl font-bold tracking-[-0.025em] text-ink" style={{ fontVariationSettings: '"opsz" 48' }}>
        What are you posting?
      </h2>
      <div role="radiogroup" aria-label="Lane" className="grid grid-cols-2 gap-2.5 px-4">
        {LANES.map((lane) => {
          const on = form?.kind === lane.kind;
          return (
            <button
              key={lane.kind}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${lane.title}: ${lane.sub}`}
              onClick={() => choose(lane.kind)}
              className={`relative flex min-h-[62px] items-center gap-2.5 rounded-[var(--radius-card)] bg-surface text-left ${
                on ? "border-2 border-maroon px-[11px] py-[9px]" : "border border-stone-200 px-3 py-2.5"
              }`}
            >
              {on && (
                <span className="absolute -right-[7px] -top-[7px] grid h-[22px] w-[22px] place-items-center rounded-full bg-maroon text-white shadow-[0_0_0_2px_var(--color-bg)]">
                  <Icon name="check" className="h-[13px] w-[13px]" strokeWidth={3} />
                </span>
              )}
              <span className="relative h-[38px] w-[38px] flex-none overflow-hidden rounded-[10px]">
                <AshlarCover seed={lane.seed} width={38} height={38} scale={0.5} className="absolute inset-0 h-full w-full" />
                <span className="absolute inset-0 m-auto grid h-6 w-6 place-items-center rounded-md bg-surface text-ink">
                  <Icon name={lane.icon} className="h-5 w-5" />
                </span>
              </span>
              <span>
                <b className="block text-[15px] font-semibold text-ink">{lane.title}</b>
                <span className="text-xs text-ink-muted">{lane.sub}</span>
              </span>
            </button>
          );
        })}
      </div>

      {form && (
        <form id="post-form" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }} className="px-4 pb-6 pt-5">
          {form.kind === "SUBLET" && <SubletFields form={form} update={update} errors={errors} />}
          {form.kind === "TICKET" && <TicketFields form={form} update={update} errors={errors} />}
          {form.kind === "RIDE" && <RideFields form={form} update={update} errors={errors} />}
          {form.kind === "ITEM" && canDraft && (
            <DraftFromPhoto
              photos={photos}
              onPick={(file) => setPhotos((list) => (list.length < MAX_PHOTOS ? [file, ...list] : list))}
              onDraft={draftArrived}
              onUsePrice={(price) => update({ price })}
            />
          )}
          {form.kind === "ITEM" && <ItemFields form={form} update={update} errors={errors} />}

          <Field id="body" label="Anything else" error={errors.body} hint="Roommates, pickup spot, what is included. No phone numbers or addresses: share those in chat.">
            <TextArea id="body" value={form.body} onChange={(v) => update({ body: v })} error={errors.body} />
          </Field>
          <PhotoPicker files={photos} onChange={setPhotos} />
          <p className="pb-2 pt-1 text-center text-xs text-ink-muted">Student project. Not affiliated with Virginia Tech.</p>
        </form>
      )}

      {form && (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-surface pb-[max(env(safe-area-inset-bottom),16px)] pt-3">
          <div className="mx-auto max-w-[480px] px-4">
            {banner && <BannerNote banner={banner} />}
            {/* One announcement for a failed attempt, instead of every field speaking at once. */}
            <p role="status" className={Object.keys(errors).length && !banner ? "mb-2 text-center text-[13px] font-semibold text-maroon" : "sr-only"}>
              {Object.keys(errors).length > 0 && !banner
                ? Object.keys(errors).length === 1 ? "One thing needs fixing above." : `${Object.keys(errors).length} things need fixing above.`
                : ""}
            </p>
            {/* Outside the form for layout, still its submit button, so Enter in any field posts. */}
            <button
              type="submit"
              form="post-form"
              disabled={sending || postedId !== null} // already posted: a second press would post it twice
              className="flex h-[52px] w-full items-center justify-center rounded-[14px] bg-maroon text-base font-bold text-white active:bg-maroon-deep disabled:opacity-70"
            >
              {photoProgress
                ? `Adding photo ${Math.min(photoProgress.done + 1, photoProgress.total)} of ${photoProgress.total}...`
                : sending ? "Posting..." : "Post listing"}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

function BannerNote({ banner }: { banner: NonNullable<Banner> }) {
  if (banner.tone === "signin") {
    return (
      <div role="status" className="mb-3 rounded-[var(--radius-card)] bg-stone-200 p-3 text-[13.5px] leading-snug text-ink">
        <b className="block text-[15px]">Your sign-in has expired.</b>
        Your listing is still here. <Link href="/you" target="_blank" className="font-semibold text-maroon underline">Sign in again</Link> in a new tab, then press Post.
      </div>
    );
  }
  if (banner.tone === "photos") {
    return (
      <div role="status" className="mb-3 rounded-[var(--radius-card)] bg-stone-200 p-3 text-[13.5px] leading-snug text-ink">
        {banner.message} <Link href={banner.href} className="font-semibold text-maroon underline">Open your listing</Link> to try again.
      </div>
    );
  }
  return (
    <p className="mb-3 rounded-[var(--radius-card)] bg-stone-200 p-3 text-[13.5px] text-ink">
      {banner.message}
    </p>
  );
}

type Props<K extends Kind> = { form: Extract<PostForm, { kind: K }>; update: (p: Partial<PostForm>) => void; errors: Errors };

function SectionTitle({ children }: { children: string }) {
  return <h2 className="mb-3 font-display text-[19px] font-bold tracking-[-0.02em] text-ink">{children}</h2>;
}

function Two({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-2.5">{children}</div>;
}

function SubletFields({ form, update, errors }: Props<"SUBLET">) {
  return (
    <>
      <SectionTitle>Sublet details</SectionTitle>
      <Field id="title" label="Title" error={errors.title}>
        <TextInput id="title" value={form.title} onChange={(v) => update({ title: v })} error={errors.title} placeholder="Spring sublet at The Edge, 1 of 4" maxLength={90} />
      </Field>
      <Field id="area" label="Area or complex" error={errors.area} hint="Never the street address. Share that in chat once you trust them.">
        <TextInput id="area" value={form.area} onChange={(v) => update({ area: v })} error={errors.area} placeholder="The Edge, Foxridge, Downtown" maxLength={60} />
      </Field>
      <Two>
        <Field id="startsOn" label="Move in" error={errors.startsOn}>
          <TextInput id="startsOn" type="date" value={form.startsOn} onChange={(v) => update({ startsOn: v })} error={errors.startsOn} />
        </Field>
        <Field id="endsOn" label="Move out" error={errors.endsOn}>
          <TextInput id="endsOn" type="date" value={form.endsOn} onChange={(v) => update({ endsOn: v })} error={errors.endsOn} />
        </Field>
      </Two>
      <Field group id="bedrooms" label="Bedrooms">
        <Stepper id="bedrooms" value={form.bedrooms} min={1} max={6} onChange={(v) => update({ bedrooms: v })} unit={["bedroom", "bedrooms"]} />
      </Field>
      <Field group id="furnished" label="Furnished">
        <Segmented label="Furnished" value={form.furnished} options={[[true, "Furnished"], [false, "Unfurnished"]]} onChange={(v) => update({ furnished: v })} />
      </Field>
      <Field id="priceCents" label="Rent per month" error={errors.priceCents}>
        <MoneyInput id="priceCents" value={form.price} onChange={(v) => update({ price: v })} error={errors.priceCents} />
      </Field>
    </>
  );
}

function TicketFields({ form, update, errors }: Props<"TICKET">) {
  const face = toCents(form.faceValue);
  const price = toCents(form.price);
  const over = face !== null && price !== null && price > face;
  return (
    <>
      <SectionTitle>Ticket details</SectionTitle>
      <Field group id="sport" label="Sport">
        <Segmented label="Sport" value={form.sport} options={[["FOOTBALL", "Football"], ["MENS_BASKETBALL", "Men's hoops"], ["WOMENS_BASKETBALL", "Women's hoops"]]} onChange={(v) => update({ sport: v })} />
      </Field>
      <Two>
        <Field id="opponent" label="Against" error={errors.opponent}>
          <TextInput id="opponent" value={form.opponent} onChange={(v) => update({ opponent: v })} error={errors.opponent} placeholder="Clemson" maxLength={60} />
        </Field>
        <Field id="gameOn" label="Game day" error={errors.gameOn}>
          <TextInput id="gameOn" type="date" value={form.gameOn} onChange={(v) => update({ gameOn: v })} error={errors.gameOn} />
        </Field>
      </Two>
      <Two>
        <Field id="faceValueCents" label="Face value" error={errors.faceValueCents}>
          <MoneyInput id="faceValueCents" value={form.faceValue} onChange={(v) => update({ faceValue: v })} error={errors.faceValueCents} />
        </Field>
        <Field id="priceCents" label="Your price" error={otherPriceError(errors)}>
          <MoneyInput id="priceCents" value={form.price} onChange={(v) => update({ price: v })} error={otherPriceError(errors)} invalid={over} />
        </Field>
      </Two>

      {/* The cap is shown live, before any attempt to post: it is the rule, not a mistake. */}
      <div className="mb-3.5 rounded-xl border border-stone-200 bg-surface p-3">
        <div className="relative h-2.5 rounded-[5px] bg-stone-200">
          <i
            className={`absolute inset-y-0 left-0 rounded-[5px] ${over ? "bg-maroon" : "bg-orange"}`}
            style={{ width: face && price !== null ? `${Math.min(100, (price / face) * 100)}%` : "0%" }}
          />
          <em className="absolute -right-px -top-[5px] h-5 w-[3px] rounded-sm bg-ink" />
        </div>
        <div className="mt-[7px] flex justify-between text-xs font-semibold text-ink-muted">
          <span>$0</span>
          <b className="text-ink">{face !== null ? `Cap: $${(face / 100).toFixed(face % 100 ? 2 : 0)} face value` : "Cap: face value"}</b>
        </div>
        <p id="ticket-cap" className={`mt-2.5 flex gap-2 text-[13.5px] leading-[1.4] ${over ? "text-maroon" : "text-ink"}`} role={over ? "alert" : undefined}>
          <Icon name="info" className="mt-px h-[18px] w-[18px] text-maroon" />
          {over
            ? "That is above face value. Virginia Tech does not allow student tickets to be sold for more, so HokieHub will not post it."
            : "You can ask up to face value, never more. Virginia Tech does not allow student tickets to be sold above face value."}
        </p>
      </div>
      <p className="mb-4 px-0.5 text-[13px] leading-[1.45] text-ink-muted">
        The handoff happens in the official HokieSports app. Once you send the transfer, the buyer has 48 hours to accept.
      </p>

      <Field id="title" label="Title" error={errors.title} hint={form.title ? undefined : suggestedTitle(form) ? `We will use "${suggestedTitle(form)}" unless you write your own.` : undefined}>
        <TextInput id="title" value={form.title} onChange={(v) => update({ title: v })} error={errors.title} placeholder={suggestedTitle(form) || "Football vs Clemson, student ticket"} maxLength={90} />
      </Field>
    </>
  );
}

/** The above-face-value message lives in the cap box; any other price error shows under the field. */
function otherPriceError(errors: Errors): string | undefined {
  const e = errors.priceCents;
  return e && e !== "Virginia Tech does not allow student tickets to be sold above face value." ? e : undefined;
}

function RideFields({ form, update, errors }: Props<"RIDE">) {
  return (
    <>
      <SectionTitle>Ride details</SectionTitle>
      <Field group id="role" label="You are">
        <Segmented label="You are" value={form.role} options={[["OFFERING", "Offering seats"], ["LOOKING", "Looking for a ride"]]} onChange={(v) => update({ role: v })} />
      </Field>
      <Two>
        <Field id="origin" label="From" error={errors.origin}>
          <TextInput id="origin" value={form.origin} onChange={(v) => update({ origin: v })} error={errors.origin} maxLength={60} />
        </Field>
        <Field id="destination" label="To" error={errors.destination}>
          <TextInput id="destination" value={form.destination} onChange={(v) => update({ destination: v })} error={errors.destination} placeholder="Tysons, ROA airport" maxLength={60} />
        </Field>
      </Two>
      <Two>
        <Field id="date" label="Day" error={errors.departsAt}>
          <TextInput id="date" type="date" value={form.date} onChange={(v) => update({ date: v })} error={errors.departsAt} />
        </Field>
        <Field id="time" label="Leaving at">
          <TextInput id="time" type="time" value={form.time} onChange={(v) => update({ time: v })} invalid={Boolean(errors.departsAt)} describedBy={errors.departsAt ? "date-error" : undefined} />
        </Field>
      </Two>
      <Field group id="seats" label={form.role === "OFFERING" ? "Seats open" : "Seats needed"} error={errors.seats}>
        <Stepper id="seats" value={form.seats} min={1} max={7} onChange={(v) => update({ seats: v })} unit={["seat", "seats"]} />
      </Field>
      <Field id="priceCents" label={form.role === "OFFERING" ? "Cost share per seat" : "You will chip in"} error={errors.priceCents} hint="Gas money only. Rides on HokieHub are shared, not sold.">
        <MoneyInput id="priceCents" value={form.price} onChange={(v) => update({ price: v })} error={errors.priceCents} />
      </Field>
      <Field id="title" label="Title" error={errors.title} hint={form.title ? undefined : suggestedTitle(form) ? `We will use "${suggestedTitle(form)}" unless you write your own.` : undefined}>
        <TextInput id="title" value={form.title} onChange={(v) => update({ title: v })} error={errors.title} placeholder={suggestedTitle(form) || "Driving home to NoVA for break"} maxLength={90} />
      </Field>
    </>
  );
}

const CATEGORIES: [PostForm & { kind: "ITEM" } extends { category: infer C } ? C : never, string][] = [
  ["FURNITURE", "Furniture"], ["TEXTBOOKS", "Textbooks"], ["ELECTRONICS", "Electronics"], ["KITCHEN", "Kitchen"], ["CLOTHING", "Clothing"],
  ["BIKES", "Bikes and scooters"], ["GAME_DAY", "Game day gear"], ["SERVICES", "A service, like tutoring"], ["OTHER", "Something else"],
];

function ItemFields({ form, update, errors }: Props<"ITEM">) {
  const service = form.category === "SERVICES";
  return (
    <>
      <SectionTitle>{service ? "Service details" : "Item details"}</SectionTitle>
      <Field id="title" label="Title" error={errors.title}>
        <TextInput id="title" value={form.title} onChange={(v) => update({ title: v })} error={errors.title} placeholder={service ? "Calc 2 (MATH 1226) tutoring" : "Mini fridge, 3.1 cu ft"} maxLength={90} />
      </Field>
      <Field id="category" label="Category">
        <select
          id="category"
          value={form.category}
          onChange={(e) => update({ category: e.target.value as typeof form.category })}
          className="min-h-[50px] w-full appearance-none rounded-[var(--radius-field)] border border-stone-300 bg-surface px-3 text-[16px] text-ink focus:border-2 focus:border-maroon focus:px-[11px] focus:outline-none"
        >
          {CATEGORIES.map(([v, label]) => (
            <option key={v} value={v}>{label}</option>
          ))}
        </select>
      </Field>
      {!service && (
        <Field group id="condition" label="Condition">
          <Segmented label="Condition" value={form.condition} options={[["NEW", "New"], ["LIKE_NEW", "Like new"], ["GOOD", "Good"], ["FAIR", "Fair"]]} onChange={(v) => update({ condition: v })} />
        </Field>
      )}
      <Field id="priceCents" label={service ? "Price per hour" : "Price"} error={errors.priceCents} hint={service ? undefined : "0 means free. Free things go fast at move out."}>
        <MoneyInput id="priceCents" value={form.price} onChange={(v) => update({ price: v })} error={errors.priceCents} />
      </Field>
    </>
  );
}
