"use server";

import { revalidatePath } from "next/cache";
import { asMember } from "@/lib/member-api";
import type { Listing, Photo } from "@/lib/types";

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

/** stop: nothing after this can succeed (signed out, full, closed, paused, under review). */
export type Added = { ok: true; photo: Photo } | { ok: false; error: string; stop?: boolean };

/** One photo, already shrunk on the phone. The API checks the owner, the room left and the file. */
export async function addPhoto(listingId: string, form: FormData): Promise<Added> {
  const file = form.get("file");
  if (!UUID.test(listingId) || !(file instanceof Blob)) return { ok: false, error: "That photo could not be sent." };
  const body = new FormData();
  body.set("file", file, "photo.jpg");
  const result = await asMember<Photo>(`/api/listings/${listingId}/photos`, { method: "POST", body });
  revalidatePath(`/listings/${listingId}`);
  revalidatePath("/");
  revalidatePath("/you");
  if (result.ok) return { ok: true, photo: result.data };
  if (result.reason === "signed-out") return { ok: false, error: "Sign in again to add photos.", stop: true };
  if (result.status === 413) return { ok: false, error: "That photo is too big. Try a smaller one." };
  const stop = result.status === 403 || result.status === 409 || result.status === 429 || result.reason === "not-found";
  return { ok: false, error: result.detail ?? "That photo did not upload. Try again in a minute.", stop };
}

export async function removePhoto(listingId: string, photoId: string): Promise<Moved> {
  if (!UUID.test(listingId) || !UUID.test(photoId)) return { ok: false, error: "That photo was not found." };
  const result = await asMember(`/api/listings/${listingId}/photos/${photoId}`, { method: "DELETE" });
  revalidatePath(`/listings/${listingId}`);
  revalidatePath("/");
  revalidatePath("/you");
  if (result.ok) return { ok: true };
  return { ok: false, error: result.reason === "signed-out" ? "Sign in again to remove photos." : "That photo could not be removed. Try again." };
}
