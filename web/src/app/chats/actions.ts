"use server";

import { redirect } from "next/navigation";
import { asMember, thread } from "@/lib/member-api";
import type { ChatMessage, Conversation } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "Message Jordan" on a listing: open the existing conversation or start one. */
export async function startChat(listingId: string): Promise<{ error: string } | never> {
  if (!UUID.test(listingId)) return { error: "That listing was not found." };
  const result = await asMember<Conversation>(`/api/listings/${listingId}/conversation`, { method: "POST" });
  if (result.ok) redirect(`/chats/${result.data.id}`);
  if (result.reason === "signed-out") redirect(`/you?next=/listings/${listingId}`);
  return { error: result.detail ?? "Could not open the chat. Try again in a minute." };
}

export type SendOutcome = { ok: true; message: ChatMessage } | { ok: false; error: string };

export async function sendMessage(conversationId: string, body: string): Promise<SendOutcome> {
  if (!UUID.test(conversationId)) return { ok: false, error: "That conversation was not found." };
  const text = body.trim();
  if (!text) return { ok: false, error: "Write something first." };
  if (text.length > 2000) return { ok: false, error: "Keep it under 2,000 characters." };
  const result = await asMember<ChatMessage>(`/api/conversations/${conversationId}/messages`, { method: "POST", body: JSON.stringify({ body: text }) });
  if (result.ok) return { ok: true, message: result.data };
  if (result.reason === "signed-out") return { ok: false, error: "Your sign-in has expired. Sign in again to send." };
  if (result.status === 429) return { ok: false, error: result.detail ?? "You are sending messages very fast. Wait a minute." };
  if (result.status === 403) return { ok: false, error: result.detail ?? "You can no longer message this person." };
  return { ok: false, error: "Not sent. Check your connection and try again." };
}

/** Fetches the thread (which also marks it read). Used after a reconnect and when a message arrives. */
export async function latest(conversationId: string): Promise<ChatMessage[] | null> {
  if (!UUID.test(conversationId)) return null;
  const result = await thread(conversationId);
  return result.ok ? result.data.messages : null;
}

/** Marks a thread read without loading it. Called only while the thread is on screen. */
export async function markRead(conversationId: string): Promise<void> {
  if (!UUID.test(conversationId)) return;
  await asMember<null>(`/api/conversations/${conversationId}/read`, { method: "POST" });
}
