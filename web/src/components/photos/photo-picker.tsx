"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { MAX_PHOTOS, pickable } from "@/lib/photos";

/**
 * Photos chosen while writing a listing. Nothing uploads yet: they go up one by one right after
 * the listing is created, because a photo belongs to a listing that exists.
 */
export function PhotoPicker({ files, onChange }: { files: File[]; onChange: (files: File[]) => void }) {
  const inputId = useId();
  const [note, setNote] = useState<string | null>(null);

  const add = (list: FileList | null) => {
    const all = Array.from(list ?? []);
    const usable = all.filter(pickable);
    const kept = [...files, ...usable].slice(0, MAX_PHOTOS);
    const skipped = all.length - (kept.length - files.length);
    setNote(skipped > 0 ? `${skipped} left out: only photos (JPEG, PNG, HEIC), up to ${MAX_PHOTOS}.` : null);
    onChange(kept);
  };

  return (
    <div className="mb-4">
      <p className="mb-1.5 text-[13px] font-semibold text-ink">
        Photos <span className="font-normal text-ink-muted">optional, up to {MAX_PHOTOS}</span>
      </p>
      <ul className="grid grid-cols-3 gap-2">
        {files.map((f, i) => (
          <li key={`${f.name}-${f.lastModified}-${i}`} className="relative aspect-square overflow-hidden rounded-[10px] bg-stone-200">
            <Preview file={f} alt={`Chosen photo ${i + 1}`} />
            <button
              type="button"
              aria-label={`Remove chosen photo ${i + 1}`}
              onClick={() => onChange(files.filter((_, j) => j !== i))}
              className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-surface/95 text-ink shadow"
            >
              <Icon name="x" className="h-4 w-4" strokeWidth={2.4} />
            </button>
          </li>
        ))}
        {files.length < MAX_PHOTOS && (
          <li>
            <label
              htmlFor={inputId}
              className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-stone-300 bg-surface text-[13px] font-semibold text-maroon"
            >
              <Icon name="plus" className="h-5 w-5" strokeWidth={2.4} />
              Add
              <input
                id={inputId}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => {
                  add(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </li>
        )}
      </ul>
      <p role="status" className={`text-[12.5px] text-maroon ${note ? "mt-1.5" : ""}`}>{note}</p>
      <p className="mt-1.5 text-[12px] text-ink-muted">Location and camera details are removed before anyone sees them.</p>
    </div>
  );
}

/**
 * A local preview. The effect makes the object URL and hands it straight to the img, then frees
 * it on cleanup; a re-run (React does this in development) simply makes a fresh one.
 */
function Preview({ file, alt }: { file: File; alt: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  // eslint-disable-next-line @next/next/no-img-element -- a local preview of a file on the phone
  return <img ref={ref} alt={alt} className="h-full w-full object-cover" />;
}
