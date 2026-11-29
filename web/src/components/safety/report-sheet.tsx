"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { reportListing, reportPerson, type Outcome } from "@/app/safety/actions";
import { Icon } from "@/components/icon";

const LISTING = [
  ["SCAM", "Looks like a scam", "Asks to pay first, a deposit to hold it, or moves you off HokieHub"],
  ["FAKE_SUBLET", "Fake or misleading sublet", "Wrong place, photos that are not it, no lease to take over"],
  ["ABOVE_FACE_VALUE", "Ticket above face value", "Asking more than the price printed on the ticket"],
  ["PROHIBITED", "Not allowed", "Weapons, alcohol, stolen or illegal things"],
  ["OTHER", "Something else", "Tell us below"],
] as const;

const PERSON = [
  ["SCAM", "Trying to scam me", "Asked for money first, a deposit, gift cards or a code"],
  ["HARASSMENT", "Harassing me", "Rude, threatening or will not stop messaging"],
  ["IMPERSONATION", "Pretending to be someone", "Not who they say they are"],
  ["OTHER", "Something else", "Tell us below"],
] as const;

/**
 * A bottom sheet built on the native dialog element (focus stays inside, Escape closes it).
 * `trigger` decides how it is opened: a quiet text link on a listing, a menu row in a chat.
 */
export function ReportSheet({
  kind,
  targetId,
  name,
  trigger,
  open: controlledOpen,
  onClosed,
}: {
  kind: "listing" | "person";
  targetId: string;
  name?: string;
  /** Uncontrolled: render your own button. Controlled: pass open and onClosed instead. */
  trigger?: (open: () => void) => React.ReactNode;
  open?: boolean;
  onClosed?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [result, setResult] = useState<Outcome | null>(null);
  const [sending, start] = useTransition();
  const reasons = kind === "listing" ? LISTING : PERSON;

  // The trigger only flips state; the effect opens the dialog. Touching the dialog from render
  // (through the trigger) is what React's rules forbid.
  const [ownOpen, setOpen] = useState(false);
  const isOpen = controlledOpen ?? ownOpen;
  useEffect(() => {
    const d = dialog.current;
    if (isOpen && d && !d.open) d.showModal();
  }, [isOpen]);
  const open = () => {
    setResult(null);
    setOpen(true);
  };
  const close = () => dialog.current?.close();
  const send = () => {
    if (!reason) {
      setResult({ ok: false, error: "Pick a reason." });
      return;
    }
    start(async () => {
      setResult(kind === "listing" ? await reportListing(targetId, reason, note) : await reportPerson(targetId, reason, note));
    });
  };

  return (
    <>
      {trigger?.(open)}
      <dialog
        ref={dialog}
        aria-labelledby={`report-${targetId}`}
        onClose={() => {
          setOpen(false);
          setResult(null);
          onClosed?.();
        }}
        onClick={(e) => e.target === dialog.current && close()}
        className="m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-[22px] bg-bg p-0 text-ink backdrop:bg-ink/40 sm:mx-auto sm:max-w-[480px]"
      >
        <div className="px-4 pb-[max(env(safe-area-inset-bottom),20px)] pt-3">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-stone-300" aria-hidden="true" />
          {result?.ok ? (
            <>
              <h2 id={`report-${targetId}`} className="font-display text-[22px] font-bold tracking-[-0.02em]">Thank you</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-ink">
                {kind === "listing"
                  ? "When three different students report a listing, it comes down until someone reviews it."
                  : `When three different students report someone, they cannot post or start chats until it is reviewed.${name ? ` You can also block ${name} from the chat menu.` : ""}`}
              </p>
              <button type="button" onClick={close} className="mt-5 h-12 w-full rounded-[14px] bg-maroon text-[15px] font-bold text-white">
                Done
              </button>
            </>
          ) : (
            <>
              <h2 id={`report-${targetId}`} className="font-display text-[22px] font-bold tracking-[-0.02em]">
                {kind === "listing" ? "Report this listing" : `Report ${name ?? "this person"}`}
              </h2>
              <p className="mt-1 text-[13.5px] text-ink-muted">They are not told who reported them.</p>
              <fieldset className="mt-4 flex flex-col gap-2">
                <legend className="sr-only">Reason</legend>
                {reasons.map(([value, title, hint]) => (
                  <label
                    key={value}
                    className={`flex cursor-pointer gap-3 rounded-[var(--radius-card)] border bg-surface p-3 ${reason === value ? "border-2 border-maroon p-[11px]" : "border-stone-200"}`}
                  >
                    <input type="radio" name="reason" value={value} checked={reason === value} onChange={() => setReason(value)} className="mt-1 accent-[var(--color-maroon)]" />
                    <span>
                      <b className="block text-[15px] font-semibold">{title}</b>
                      <span className="text-[12.5px] text-ink-muted">{hint}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <label htmlFor={`note-${targetId}`} className="mb-1.5 mt-4 block text-[13px] font-semibold">
                What happened <span className="font-normal text-ink-muted">(optional)</span>
              </label>
              <textarea
                id={`note-${targetId}`}
                rows={3}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-[var(--radius-field)] border border-stone-300 bg-surface px-3 py-2.5 text-[16px] focus:border-2 focus:border-maroon focus:outline-none"
              />
              {result && !result.ok && (
                <p role="status" className="mt-3 flex gap-1.5 text-[13.5px] text-maroon">
                  <Icon name="info" className="mt-px h-4 w-4" />
                  {result.error}
                  {result.signIn && (
                    <Link href="/you" className="font-semibold underline">Sign in</Link>
                  )}
                </p>
              )}
              <div className="mt-5 flex gap-2.5">
                <button type="button" onClick={close} className="h-12 flex-1 rounded-[14px] border border-stone-300 bg-surface text-[15px] font-semibold">
                  Cancel
                </button>
                <button type="button" onClick={send} disabled={sending} className="h-12 flex-[2] rounded-[14px] bg-maroon text-[15px] font-bold text-white disabled:opacity-70">
                  {sending ? "Sending..." : "Send report"}
                </button>
              </div>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
