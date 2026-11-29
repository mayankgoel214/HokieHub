import "server-only";
import { accessToken } from "@/lib/session";
import type { Conversation, Listing, Thread } from "@/lib/types";

const API = process.env.HOKIEHUB_API_URL ?? "http://localhost:8080";

export type Authed<T> = { ok: true; data: T } | { ok: false; reason: "signed-out" | "not-found" | "unreachable" | "error"; status?: number; detail?: string; retry?: boolean };

/** A call to the API as the signed-in member, from the server, so the token never reaches the page. */
export async function asMember<T>(path: string, init: RequestInit = {}, timeoutMs = 10_000): Promise<Authed<T>> {
  const token = await accessToken();
  if (!token) return { ok: false, reason: "signed-out" };
  try {
    const res = await fetch(`${API}${path}`, {
      ...init,
      // A string body is JSON; FormData (a photo) sets its own multipart boundary, so no type is added.
      headers: { ...init.headers, Authorization: `Bearer ${token}`, ...(typeof init.body === "string" ? { "Content-Type": "application/json" } : {}) },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status === 401) return { ok: false, reason: "signed-out" };
    if (res.status === 404) return { ok: false, reason: "not-found" };
    const body = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
    if (!res.ok) {
      // A 422 names the field that needs fixing; its message says more than the generic detail.
      const fieldMessage = body?.errors && typeof body.errors === "object" ? Object.values(body.errors).find((v) => typeof v === "string") : undefined;
      const detail = (fieldMessage as string | undefined) ?? (typeof body?.detail === "string" ? body.detail : undefined);
      return { ok: false, reason: "error", status: res.status, detail, retry: body?.retry !== false };
    }
    return { ok: true, data: body as T };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}

export const conversations = () => asMember<Conversation[]>("/api/conversations");
export const thread = (id: string) => asMember<Thread>(`/api/conversations/${encodeURIComponent(id)}`);
export const me = () => asMember<{ paused: boolean; drafting: boolean }>("/api/me");
export const myListings =() => asMember<Listing[]>("/api/listings/mine");
