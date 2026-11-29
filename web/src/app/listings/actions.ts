"use server";

import { revalidatePath } from "next/cache";
import { asMember } from "@/lib/member-api";
import type { Listing } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = new Set(["OPEN", "PENDING", "CLOSED"]);

export type Moved = { ok: true } | { ok: false; error: string };

/** The API owns the rules (only the owner, only allowed moves); this only passes them on. */
export async function changeStatus(listingId: string, status: string): Promise<Moved> {
  if (!UUID.test(listingId) || !STATUSES.has(status)) return { ok: false, error: "That change is not possible." };
  const result = await asMember<Listing>(`/api/listings/${listingId}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
  revalidatePath("/you");
  revalidatePath("/");
  revalidatePath(`/listings/${listingId}`);
  if (result.ok) return { ok: true };
  if (result.reason === "signed-out") return { ok: false, error: "Sign in again to change this listing." };
  return { ok: false, error: result.detail ?? "That did not go through. Try again in a minute." };
}
