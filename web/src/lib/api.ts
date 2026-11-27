import type { Kind, Listing } from "./types";

const API = process.env.HOKIEHUB_API_URL ?? "http://localhost:8080";

export type Result<T> = { ok: true; data: T } | { ok: false; reason: "unreachable" | "not-found" | "error" };

async function get<T>(path: string): Promise<Result<T>> {
  try {
    const res = await fetch(`${API}${path}`, { cache: "no-store" });
    if (res.status === 404) return { ok: false, reason: "not-found" };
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
