import type { Kind, Listing } from "./types";

const API = process.env.HOKIEHUB_API_URL ?? "http://localhost:8080";

/** Long enough for a normal answer, short enough that a sleeping API shows the waking screen. */
const PATIENCE_MS = 7_000;
/** What the host answers while the API behind it is still starting. */
export const notUpYet = (status: number) => status === 502 || status === 503 || status === 504;

export type Result<T> = { ok: true; data: T } | { ok: false; reason: "unreachable" | "not-found" | "error" };

async function get<T>(path: string): Promise<Result<T>> {
  try {
    const res = await fetch(`${API}${path}`, { cache: "no-store", signal: AbortSignal.timeout(PATIENCE_MS) });
    if (res.status === 404) return { ok: false, reason: "not-found" };
    if (notUpYet(res.status)) return { ok: false, reason: "unreachable" };
    if (!res.ok) return { ok: false, reason: "error" };
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}

export function feed(params: { kind?: Kind; q?: string; size?: number }): Promise<Result<Listing[]>> {
  const search = new URLSearchParams();
  if (params.size) search.set("size", String(params.size));
  if (params.kind) search.set("kind", params.kind);
  if (params.q) search.set("q", params.q);
  return get<Listing[]>(`/api/public/listings?${search}`);
}

export function listing(id: string): Promise<Result<Listing>> {
  return get<Listing>(`/api/public/listings/${encodeURIComponent(id)}`);
}
