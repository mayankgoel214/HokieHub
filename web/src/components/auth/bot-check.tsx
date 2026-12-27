"use client";

import { useCallback, useEffect, useRef } from "react";
import { BOT_CHECK_ACTION } from "@/lib/bot-check";

type Turnstile = {
  render: (box: HTMLElement, options: Record<string, unknown>) => string;
  execute: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<Turnstile> | undefined;

function load(): Promise<Turnstile> {
  return (loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("bot check missing")));
    script.onerror = () => {
      script.remove();
      reject(new Error("bot check blocked"));
    };
    document.head.append(script);
  }).catch((e) => {
    loading = undefined; // so the next tap tries again
    throw e;
  }));
}

/**
 * Cloudflare Turnstile. Most students never see it: it runs when they ask for a code, and shows a
 * box only if Cloudflare wants a tap. Off when no site key is set (local work).
 *
 * `pass()` gives a fresh single-use pass, or undefined when off. It throws when the check fails or
 * is blocked. `box` is where the check appears.
 */
export function useBotCheck() {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const clear = useCallback(() => {
    if (widget.current) window.turnstile?.remove(widget.current);
    widget.current = null;
  }, []);

  useEffect(() => {
    if (SITE_KEY) load().catch(() => {}); // ready before the first tap; pass() reports a failure
    return clear;
  }, [clear]);

  const pass = useCallback(async (): Promise<string | undefined> => {
    if (!SITE_KEY) return undefined;
    const turnstile = await load();
    clear();
    return new Promise<string>((resolve, reject) => {
      const fail = () => {
        reject(new Error("bot check failed"));
        return true; // handled here, so Turnstile does not log it again
      };
      const id = turnstile.render(box.current!, {
        sitekey: SITE_KEY,
        action: BOT_CHECK_ACTION,
        appearance: "interaction-only",
        execution: "execute",
        size: "flexible",
        theme: "light",
        retry: "never",
        callback: resolve,
        "error-callback": fail,
        "timeout-callback": fail,
        "unsupported-callback": fail,
      });
      widget.current = id;
      turnstile.execute(id);
    });
  }, [clear]);

  return { box, pass };
}
