"use client";

import { Client } from "@stomp/stompjs";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { latest, markRead, sendMessage } from "@/app/chats/actions";
import { AshlarCover } from "@/components/ashlar-cover";
import { Icon } from "@/components/icon";
import { ChatMenu } from "@/components/safety/chat-menu";
import { groups, merge } from "@/lib/chat";
import { LANE_LABEL } from "@/lib/format";
import { chatToken } from "@/lib/auth-browser";
import type { ChatMessage, Thread } from "@/lib/types";

const WS_URL = process.env.NEXT_PUBLIC_API_WS_URL ?? "ws://localhost:8080/ws";

/** The one warning that matters for this kind of deal, pinned where the conversation happens. */
const SAFETY = {
  SUBLET: "Never pay a deposit before you have seen the place.",
  TICKET: "Never pay before the HokieSports transfer arrives.",
  RIDE: "Agree the cost share and pickup spot here before you leave.",
  ITEM: "Meet at the VTPD Exchange Zone, 330 Sterrett Drive.",
} as const;

type Live = "connecting" | "live" | "offline" | "signed-out";

export function ChatThread({ me, initial }: { me: string; initial: Thread }) {
  const { conversation } = initial;
  const [messages, setMessages] = useState<ChatMessage[]>(initial.messages);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<Live>("connecting");
  const [sending, startSending] = useTransition();
  const end = useRef<HTMLDivElement>(null);

  // Live delivery. The token goes in the STOMP CONNECT frame (a browser cannot set headers on the
  // WebSocket handshake). On every (re)connect, catch up on anything missed while offline.
  useEffect(() => {
    let cancelled = false;
    let renew: ReturnType<typeof setTimeout> | undefined;
    const visible = () => document.visibilityState === "visible";
    const catchUp = () => void latest(conversation.id).then((all) => all && !cancelled && setMessages((cur) => merge(cur, all)));

    const client = new Client({
      brokerURL: WS_URL,
      reconnectDelay: 4000,
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
      // Runs before every (re)connect, so a refreshed token is used. No session: stop, do not loop.
      beforeConnect: async () => {
        const session = await chatToken();
        if (cancelled) return;
        if (!session) return signedOut();
        client.connectHeaders = { Authorization: `Bearer ${session.token}` };
        // The server stops delivering once the token expires, so reconnect with a new one before.
        clearTimeout(renew);
        renew = setTimeout(() => client.connected && client.forceDisconnect(), session.expiresAt - Date.now() - 60_000);
      },
      onConnect: () => {
        if (cancelled) return;
        setLive("live");
        client.subscribe("/user/queue/messages", (frame) => {
          const m = JSON.parse(frame.body) as ChatMessage;
          if (m.conversationId !== conversation.id) return;
          setMessages((cur) => merge(cur, [m]));
          // Only count it as read if the student can actually see it.
          if (m.senderId !== me && visible()) void markRead(conversation.id);
        });
        catchUp();
      },
      onWebSocketClose: () => !cancelled && setLive((l) => (l === "signed-out" ? l : "offline")),
      onStompError: () => !cancelled && setLive((l) => (l === "signed-out" ? l : "offline")),
    });
    const signedOut = async () => {
      setLive("signed-out");
      await client.deactivate();
    };
    client.activate();

    // Phones sleep and switch networks: catch up and mark read when the thread is back on screen.
    const onVisible = () => {
      if (!visible()) return;
      // Signed out in another tab: close the socket here too. Offline is not signed out.
      chatToken()
        .then((session) => {
          if (!session && !cancelled) void signedOut();
        })
        .catch(() => {});
      catchUp();
      void markRead(conversation.id);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", catchUp);

    return () => {
      cancelled = true;
      clearTimeout(renew);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", catchUp);
      void client.deactivate();
    };
  }, [conversation.id, me]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const send = () => {
    const text = draft.trim();
    if (!text || sending) return;
    setError(null);
    startSending(async () => {
      const outcome = await sendMessage(conversation.id, text);
      if (outcome.ok) {
        setDraft("");
        setMessages((cur) => merge(cur, [outcome.message]));
      } else setError(outcome.error);
    });
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-stone-200 bg-bg px-2 py-2">
        <Link href="/chats" aria-label="Back to chats" className="grid h-11 w-11 flex-none place-items-center rounded-full text-ink">
          <Icon name="back" />
        </Link>
        <Link href={`/listings/${conversation.listing.id}`} className="flex min-w-0 flex-1 items-center gap-2.5">
          <AshlarCover seed={conversation.listing.id} width={40} height={40} scale={0.5} className="h-10 w-10 flex-none rounded-[10px]" />
          <span className="min-w-0">
            <b className="block truncate text-[15px] font-semibold text-ink">{conversation.other.displayName}</b>
            <span className="block truncate text-[12.5px] text-ink-muted">
              {LANE_LABEL[conversation.listing.kind]} · {conversation.listing.title}
            </span>
          </span>
        </Link>
        <span className="flex-none text-[11px] font-semibold" aria-live="polite">
          {live === "live" ? (
            <span className="text-ink-muted">Live</span>
          ) : live === "offline" ? (
            <span className="text-orange-text">Reconnecting</span>
          ) : live === "signed-out" ? (
            <Link href={`/you?next=/chats/${conversation.id}`} className="text-maroon underline">Sign in</Link>
          ) : null}
        </span>
        <ChatMenu memberId={conversation.other.id} name={conversation.other.displayName} />
      </header>

      <p className="mx-4 mt-3 flex gap-2 rounded-[var(--radius-card)] bg-stone-200 p-3 text-[13px] leading-snug text-ink">
        <span className="text-maroon"><Icon name="shield" className="h-5 w-5" /></span>
        {SAFETY[conversation.listing.kind]}
      </p>

      <ol className="flex flex-1 flex-col gap-3 px-4 pb-4 pt-4" aria-label="Messages">
        {messages.length === 0 && (
          <li className="py-6 text-center text-[13.5px] text-ink-muted">
            {conversation.role === "ASKER" ? `Ask ${conversation.other.displayName.split(" ")[0]} about it.` : "No messages yet."}
          </li>
        )}
        {groups(messages).map((group) => {
          const mine = group[0].senderId === me;
          return (
            <li key={group[0].id} className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
              {group.map((m) => (
                <p
                  key={m.id}
                  className={`max-w-[80%] whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2 text-[15px] leading-snug ${
                    mine ? "rounded-br-md bg-maroon text-white" : "rounded-bl-md border border-stone-200 bg-surface text-ink"
                  }`}
                >
                  {m.body}
                </p>
              ))}
              <span className="px-1 text-[11px] text-ink-muted">
                {new Date(group.at(-1)!.sentAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })}
              </span>
            </li>
          );
        })}
        <div ref={end} />
      </ol>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="sticky bottom-0 border-t border-stone-200 bg-surface px-3 pb-[max(env(safe-area-inset-bottom),12px)] pt-2"
      >
        {error && <p role="status" className="mb-2 px-1 text-[13px] text-maroon">{error}</p>}
        <div className="flex items-end gap-2">
          <label htmlFor="message" className="sr-only">Message</label>
          <textarea
            id="message"
            rows={1}
            maxLength={2000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Message"
            className="max-h-32 min-h-11 flex-1 resize-none rounded-[22px] border border-stone-300 bg-bg px-4 py-2.5 text-[16px] leading-snug text-ink placeholder:text-ink-muted focus:border-maroon focus:outline-none [field-sizing:content]"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send"
            className="grid h-11 w-11 flex-none place-items-center rounded-full bg-maroon text-white disabled:bg-stone-300"
          >
            <Icon name="arrow" className="h-5 w-5" strokeWidth={2.2} />
          </button>
        </div>
      </form>
    </main>
  );
}
