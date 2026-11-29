"use server";

import { revalidatePath } from "next/cache";
import { asMember } from "@/lib/member-api";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LISTING_REASONS = new Set(["SCAM", "FAKE_SUBLET", "ABOVE_FACE_VALUE", "PROHIBITED", "OTHER"]);
const PERSON_REASONS = new Set(["SCAM", "HARASSMENT", "IMPERSONATION", "OTHER"]);

export type Outcome = { ok: true } | { ok: false; error: string; signIn?: boolean };

function outcome(result: Awaited<ReturnType<typeof asMember>>, fallback: string): Outcome {
  if (result.ok) return { ok: true };
  if (result.reason === "signed-out") return { ok: false, error: "Sign in with your @vt.edu email first.", signIn: true };
  return { ok: false, error: result.detail ?? fallback };
}

export async function reportListing(listingId: string, reason: string, note: string): Promise<Outcome> {
  if (!UUID.test(listingId) || !LISTING_REASONS.has(reason)) return { ok: false, error: "Pick a reason." };
  const result = await asMember(`/api/listings/${listingId}/report`, { method: "POST", body: JSON.stringify({ reason, note: note.slice(0, 500) }) });
  return outcome(result, "The report did not go through. Try again in a minute.");
}

export async function reportPerson(memberId: string, reason: string, note: string): Promise<Outcome> {
  if (!UUID.test(memberId) || !PERSON_REASONS.has(reason)) return { ok: false, error: "Pick a reason." };
  const result = await asMember(`/api/members/${memberId}/report`, { method: "POST", body: JSON.stringify({ reason, note: note.slice(0, 500) }) });
  return outcome(result, "The report did not go through. Try again in a minute.");
}

export async function block(memberId: string): Promise<Outcome> {
  if (!UUID.test(memberId)) return { ok: false, error: "That person was not found." };
  const result = await asMember(`/api/members/${memberId}/block`, { method: "PUT" });
  revalidatePath("/chats");
  return outcome(result, "Could not block right now. Try again in a minute.");
}

export async function unblock(memberId: string): Promise<Outcome> {
  if (!UUID.test(memberId)) return { ok: false, error: "That person was not found." };
  const result = await asMember(`/api/members/${memberId}/block`, { method: "DELETE" });
  revalidatePath("/you");
  revalidatePath("/chats");
  return outcome(result, "Could not unblock right now. Try again in a minute.");
}
