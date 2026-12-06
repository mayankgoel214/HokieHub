"use client";

import { useEffect, useId, useRef, useState } from "react";
import { draftFromPhoto } from "@/app/post/actions";
import { Icon } from "@/components/icon";
import { priceToUse, rangeLine, type Draft } from "@/lib/draft";
import { pickable, shrink } from "@/lib/photos";

type State =
  | { at: "idle" }
  | { at: "looking" }
  | { at: "done"; draft: Draft; filled: string[] }
  | { at: "failed"; message: string; off: boolean };

/**
 * "Start from a photo" in the Market lane (decision 17). It drafts from the first chosen photo, or
 * asks for one and adds it to the listing's photos. The student is told, before tapping, that the
 * photo goes to Google's Gemini; the form only ever gets suggestions they can see and change.
 */
export function DraftFromPhoto({ photos, onPick, onDraft, onUsePrice }: {
  photos: File[];
  onPick: (file: File) => void;
  onDraft: (draft: Draft) => string[];
  onUsePrice: (price: string) => void;
}) {
  const inputId = useId();
  const [state, setState] = useState<State>({ at: "idle" });
  /** Off once the card is gone (another lane): a late answer must not fill a form nobody is looking at. */
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = async (file: File) => {
    setState({ at: "looking" });
    let blob: Blob;
    try {
      blob = await shrink(file);
    } catch {
      setState({ at: "failed", message: "This browser could not open that photo. Try a JPEG or a screenshot.", off: false });
      return;
    }
    const form = new FormData();
    form.set("file", blob, "photo.jpg");
    let result: Awaited<ReturnType<typeof draftFromPhoto>>;
    try {
      result = await draftFromPhoto(form);
    } catch {
      setState({ at: "failed", message: "The connection dropped. Fill in the details yourself, or try again.", off: false });
      return;
    }
    if (!mounted.current) return;
    if (result.ok) setState({ at: "done", draft: result.draft, filled: onDraft(result.draft) });
    else setState({ at: "failed", message: result.error, off: Boolean(result.off) });
  };

  const pick = (list: FileList | null) => {
    const file = Array.from(list ?? []).find(pickable);
    if (!file) {
      setState({ at: "failed", message: "That is not a photo this app can use. Try a JPEG, PNG or HEIC.", off: false });
      return;
    }
    onPick(file);
    void run(file);
  };

  if (state.at === "failed" && state.off) {
    return <p role="status" className="mb-4 rounded-[var(--radius-card)] bg-stone-200 p-3 text-[13.5px] text-ink">{state.message}</p>;
  }

  if (state.at === "done") {
    const { draft, filled } = state;
    const use = priceToUse(draft);
    return (
      <div role="status" className="mb-4 rounded-[var(--radius-card)] border border-stone-200 bg-surface p-3 text-[13.5px] leading-snug text-ink">
        <p className="flex gap-2">
          <Icon name="check" className="mt-px h-[18px] w-[18px] text-maroon" strokeWidth={2.6} />
          <span>Filled in the {listed(filled)}. Check each one before you post.</span>
        </p>
        <p className="mt-2.5">
          Similar ones go for <b>{rangeLine(draft)}</b>. {draft.priceReason}
        </p>
        <button
          type="button"
          onClick={() => onUsePrice(use)}
          className="mt-2.5 h-11 rounded-[12px] border border-maroon px-4 text-[14px] font-semibold text-maroon active:bg-stone-200"
        >
          {use === "0" ? "List it free" : `Use $${use}`}
        </button>
        <p className="mt-2 text-[12px] text-ink-muted">A suggestion from Gemini. It can be wrong about brand, size or condition.</p>
      </div>
    );
  }

  const looking = state.at === "looking";
  return (
    <div className="mb-4 rounded-[var(--radius-card)] border border-stone-200 bg-surface p-3" aria-busy={looking}>
      <b className="block text-[15px] text-ink">Start from a photo</b>
      <p className="mt-1 text-[13px] leading-snug text-ink-muted">
        We suggest a title, category, condition and price, and you check it all before posting. The photo, with location removed, is sent to Google&apos;s Gemini to write the suggestion.
      </p>
      {state.at === "failed" && <p role="status" className="mt-2 text-[13px] text-maroon">{state.message}</p>}
      {photos.length > 0 ? (
        <button
          type="button"
          disabled={looking}
          onClick={() => void run(photos[0])}
          className="mt-2.5 flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-ink text-[14px] font-semibold text-white disabled:opacity-70"
        >
          <Icon name="camera" className="h-[18px] w-[18px]" />
          {looking ? "Looking at your photo..." : "Fill in from my first photo"}
        </button>
      ) : (
        <label
          htmlFor={inputId}
          className={`mt-2.5 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-ink text-[14px] font-semibold text-white ${looking ? "pointer-events-none opacity-70" : ""}`}
        >
          <Icon name="camera" className="h-[18px] w-[18px]" />
          {looking ? "Looking at your photo..." : "Take or choose a photo"}
          <input
            id={inputId}
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={looking}
            onChange={(e) => {
              pick(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}

function listed(parts: string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}
