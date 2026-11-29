"use client";

import { addPhoto } from "@/app/listings/actions";
import { pickable, shrink } from "@/lib/photos";

export type UploadReport = { added: number; failed: string[] };

/**
 * One at a time, so a phone on weak Wi-Fi is never sending six photos at once, and the order
 * they were picked is the order they appear.
 */
export async function uploadAll(listingId: string, files: File[], onProgress: (done: number) => void): Promise<UploadReport> {
  const report: UploadReport = { added: 0, failed: [] };
  for (const [i, file] of files.entries()) {
    onProgress(i);
    if (!pickable(file)) {
      report.failed.push(`${file.name} is not a photo this app can use.`);
      continue;
    }
    let blob: Blob;
    try {
      blob = await shrink(file);
    } catch {
      report.failed.push(`${file.name} could not be opened in this browser. Try a JPEG or a screenshot.`);
      continue;
    }
    const form = new FormData();
    form.set("file", blob, "photo.jpg");
    let result: Awaited<ReturnType<typeof addPhoto>>;
    try {
      result = await addPhoto(listingId, form);
    } catch {
      // The phone went offline or the request was cut off: say so and stop, rather than hang.
      report.failed.push("The connection dropped. Check your signal and add the rest again.");
      break;
    }
    if (result.ok) report.added++;
    else report.failed.push(result.error);
    if (!result.ok && result.stop) break; // nothing after this can succeed
  }
  onProgress(files.length);
  return report;
}
