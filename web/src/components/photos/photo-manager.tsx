"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { removePhoto } from "@/app/listings/actions";
import { Icon } from "@/components/icon";
import { ListingPhoto } from "@/components/photos/listing-photo";
import { uploadAll } from "@/components/photos/upload";
import { MAX_PHOTOS, roomLeft } from "@/lib/photos";
import type { Photo } from "@/lib/types";

/** The owner's photos: add up to six, remove any. Shown on their own listing page. */
export function PhotoManager({ listingId, title, photos }: { listingId: string; title: string; photos: Photo[] }) {
  const router = useRouter();
  const inputId = useId();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [removing, startRemoving] = useTransition();
  const room = roomLeft(photos.length);

  async function pick(list: FileList | null) {
    const files = Array.from(list ?? []).slice(0, room);
    if (files.length === 0) return;
    setMessage(null);
    setProgress({ done: 0, total: files.length });
    const report = await uploadAll(listingId, files, (done) => setProgress({ done, total: files.length }));
    setProgress(null);
    const skipped = (list?.length ?? 0) - files.length;
    const notes = [...report.failed, ...(skipped > 0 ? [`${skipped} left out: a listing holds ${MAX_PHOTOS} photos.`] : [])];
    setMessage(notes.length > 0 ? notes.join(" ") : `${report.added === 1 ? "Photo" : `${report.added} photos`} added.`);
    router.refresh();
  }

  return (
    <section className="mt-4 rounded-[var(--radius-card)] border border-stone-200 bg-surface p-3" aria-labelledby={`${inputId}-heading`}>
      <h2 id={`${inputId}-heading`} className="text-[15px] font-semibold text-ink">
        Your photos <span className="font-normal text-ink-muted">{photos.length} of {MAX_PHOTOS}</span>
      </h2>
      {photos.length > 0 && (
        <ul className="mt-2.5 grid grid-cols-3 gap-2">
          {photos.map((p, i) => (
            <li key={p.id} className="relative aspect-square overflow-hidden rounded-[10px] bg-stone-200">
              <ListingPhoto photo={p} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                disabled={removing}
                aria-label={`Remove photo ${i + 1} from ${title}`}
                onClick={() => startRemoving(async () => {
                  const result = await removePhoto(listingId, p.id);
                  setMessage(result.ok ? "Photo removed." : result.error);
                  router.refresh();
                })}
                className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-surface/95 text-ink shadow disabled:opacity-60"
              >
                <Icon name="x" className="h-4 w-4" strokeWidth={2.4} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {room > 0 && (
        <label
          htmlFor={inputId}
          className={`mt-2.5 flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border border-dashed border-stone-300 text-[14.5px] font-semibold text-maroon ${progress ? "pointer-events-none opacity-60" : ""}`}
        >
          <Icon name="plus" className="h-[18px] w-[18px]" strokeWidth={2.4} />
          {progress ? `Adding ${Math.min(progress.done + 1, progress.total)} of ${progress.total}...` : photos.length === 0 ? "Add photos" : "Add more"}
          <input
            id={inputId}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            disabled={!!progress}
            onChange={(e) => {
              void pick(e.target.files);
              e.target.value = ""; // picking the same photo again still fires
            }}
          />
        </label>
      )}
      <p role="status" className={`text-[12.5px] text-ink-muted ${message ? "mt-2" : ""}`}>{message}</p>
      <p className="mt-1 text-[12px] text-ink-muted">Location and camera details are removed from every photo.</p>
    </section>
  );
}
