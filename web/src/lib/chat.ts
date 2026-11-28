import type { ChatMessage } from "./types";

/** Merges messages from any source (first load, the socket, a refetch) by id, oldest first. */
export function merge(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.sentAt.localeCompare(b.sentAt) || a.id.localeCompare(b.id));
}

/** Messages from the same person within five minutes sit together, with one time under the group. */
export function groups(messages: ChatMessage[]): ChatMessage[][] {
  const out: ChatMessage[][] = [];
  for (const m of messages) {
    const last = out.at(-1)?.at(-1);
    if (last && last.senderId === m.senderId && Date.parse(m.sentAt) - Date.parse(last.sentAt) < 5 * 60_000) out.at(-1)!.push(m);
    else out.push([m]);
  }
  return out;
}
