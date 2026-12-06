"use server";

import type { Draft } from "@/lib/draft";
import { asMember } from "@/lib/member-api";
import { interpret, type PostOutcome } from "@/lib/post";
import { accessToken } from "@/lib/session";

const API = process.env.HOKIEHUB_API_URL ?? "http://localhost:8080";

/**
 * Sends a listing to the API as the signed-in member. Runs on the server so the token never
 * reaches the browser. The API re-checks every rule; its 422 errors come back keyed by field.
 */
export async function submitListing(request: Record<string, unknown>): Promise<PostOutcome> {
  const token = await accessToken();
  try {
    const res = await fetch(`${API}/api/listings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
      body: JSON.stringify(request),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000), // bad signal on campus should end in a message, not a spinner
    });
    const body = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
    return interpret(res.status, body);
  } catch {
    return { ok: false, reason: "error", message: "Can't reach HokieHub right now. Your listing is still here; try again in a minute." };
  }
}

export type Drafted = { ok: true; draft: Draft } | { ok: false; error: string; off?: boolean };

/**
 * Sends one photo for a suggested Market listing (decision 17). Nothing is posted or stored. The
 * wait is longer than other calls because Gemini looks at the photo; past it, the student types.
 */
export async function draftFromPhoto(form: FormData): Promise<Drafted> {
  const file = form.get("file");
  if (!(file instanceof Blob)) return { ok: false, error: "That photo could not be sent." };
  const body = new FormData();
  body.set("file", file, "photo.jpg");
  const result = await asMember<Draft>("/api/drafts", { method: "POST", body }, 45_000);
  if (result.ok) return { ok: true, draft: result.data };
  if (result.reason === "signed-out") return { ok: false, error: "Sign in again to use a photo." };
  if (result.reason === "unreachable") return { ok: false, error: "That took too long. Fill in the details yourself, or try again." };
  // Switched off, resting for the day, over the daily limit, or paused: offering the button again would not help.
  // A plain 503 (busy, or Gemini briefly down) keeps it: the student is told to try again in a minute.
  const off = result.status === 403 || result.status === 429 || result.retry === false;
  return { ok: false, error: result.detail ?? "Could not draft from that photo. Fill in the details yourself.", off };
}
