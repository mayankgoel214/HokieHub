"use server";

import { revalidatePath } from "next/cache";
import { asMember } from "@/lib/member-api";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The only four decisions there are, each with its own path in the API. */
const PATHS = {
  release: (id: string) => `/api/moderation/listings/${id}/release`,
  close: (id: string) => `/api/moderation/listings/${id}/close`,
  lift: (id: string) => `/api/moderation/members/${id}/lift`,
  uphold: (id: string) => `/api/moderation/members/${id}/uphold`,
} as const;

export type Verdict = keyof typeof PATHS;
export type Decided = { ok: true } | { ok: false; error: string };

/** The API checks the moderator, the case and the reason; this only passes them on. */
export async function decide(verdict: Verdict, targetId: string, reason: string): Promise<Decided> {
  const text = reason.trim();
  if (!(verdict in PATHS) || !UUID.test(targetId)) return { ok: false, error: "That decision is not possible." };
  if (text.length === 0) return { ok: false, error: "Write down why, so the next decision stays consistent." };
  if (text.length > 500) return { ok: false, error: "Keep the reason under 500 characters." };
  const result = await asMember(PATHS[verdict](targetId), { method: "POST", body: JSON.stringify({ reason: text }) });
  revalidatePath("/moderation");
  if (result.ok) return { ok: true };
  if (result.reason === "signed-out") return { ok: false, error: "Sign in again to decide." };
  if (result.reason === "not-found") return { ok: false, error: "That case is gone. Refresh the page." };
  return { ok: false, error: result.detail ?? "That did not go through. Try again in a minute." };
}
