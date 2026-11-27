"use server";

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
