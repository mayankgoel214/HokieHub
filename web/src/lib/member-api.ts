import "server-only";
import { accessToken } from "@/lib/session";
import type { Conversation, Listing, Thread } from "@/lib/types";

const API = process.env.HOKIEHUB_API_URL ?? "http://localhost:8080";

export type Authed<T> = { ok: true; data: T } | { ok: false; reason: "signed-out" | "not-found" | "unreachable" | "error"; status?: number; detail?: string };

/** A call to the API as the signed-in member, from the server, so the token never reaches the page. */
export async function asMember<T>(path: string, init: RequestInit = {}): Promise<Authed<T>> {
  const token = await accessToken();
  if (!token) return { ok: false, reason: "signed-out" };
  try {
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 401) return { ok: false, reason: "signed-out" };
    if (res.status === 404) return { ok: false, reason: "not-found" };
    const body = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
    if (!res.ok) return { ok: false, reason: "error", status: res.status, detail: typeof body?.detail === "string" ? body.detail : undefined };
    return { ok: true, data: body as T };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}

export const conversations = () => asMember<Conversation[]>("/api/conversations");
export const thread = (id: string) => asMember<Thread>(`/api/conversations/${encodeURIComponent(id)}`);
export const myListings = () => asMember<Listing[]>("/api/listings/mine");
