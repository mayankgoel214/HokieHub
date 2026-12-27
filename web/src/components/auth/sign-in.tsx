"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useBotCheck } from "@/components/auth/bot-check";
import { Icon } from "@/components/icon";
import { requestCode, signInWithCode } from "@/lib/auth-browser";
import { isVtEmail, safeNext } from "@/lib/vt-email";

/**
 * Email, then a 6 digit code. A code, not a link: a link opens in the mail app's browser, not the
 * one the student started in, and loses whatever they were posting.
 */
export function SignIn({ next }: { next?: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const { box: botCheckBox, pass: botCheckPass } = useBotCheck();

  const sendCode = () => {
    const address = email.trim().toLowerCase();
    if (!isVtEmail(address)) {
      setError(address.includes("+") ? "Use your plain @vt.edu email, without the + part." : "Use your @vt.edu email. HokieHub is only for Virginia Tech students.");
      return;
    }
    setError(null);
    start(async () => {
      let pass: string | undefined;
      try {
        pass = await botCheckPass();
      } catch {
        setError("We could not check that you are not a bot. Turn off any ad blocker for this page, then try again.");
        return;
      }
      const problem = await requestCode(address, pass);
      if (problem) setError(problem);
      else {
        setEmail(address);
        setStep("code");
      }
    });
  };

  const verify = () => {
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6 digit code from the email.");
      return;
    }
    setError(null);
    start(async () => {
      const problem = await signInWithCode(email, code);
      if (problem) setError("That code did not work. Check the newest email, or send a new code.");
      else {
        router.replace(safeNext(next, window.location.origin));
        router.refresh();
      }
    });
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (step === "email") sendCode();
        else verify();
      }}
      className="mt-6"
    >
      {step === "email" ? (
        <>
          <label htmlFor="email" className="mb-1.5 block text-[13px] font-semibold text-ink">
            Your @vt.edu email
          </label>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="pid@vt.edu"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "auth-error" : "email-hint"}
            className="min-h-[50px] w-full rounded-[var(--radius-field)] border border-stone-300 bg-surface px-3 text-[16px] text-ink placeholder:text-ink-muted focus:border-2 focus:border-maroon focus:px-[11px] focus:outline-none"
          />
          <p id="email-hint" className="mt-1.5 text-[12.5px] text-ink-muted">
            We send a 6 digit code. No password to remember.
          </p>
        </>
      ) : (
        <>
          <label htmlFor="code" className="mb-1.5 block text-[13px] font-semibold text-ink">
            Code sent to {email}
          </label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            placeholder="000000"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "auth-error" : undefined}
            className="min-h-[56px] w-full rounded-[var(--radius-field)] border border-stone-300 bg-surface px-3 text-center font-display text-[28px] font-bold tracking-[0.4em] text-ink placeholder:text-stone-300 focus:border-2 focus:border-maroon focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setCode("");
              setError(null);
            }}
            className="mt-2 text-[13px] font-semibold text-maroon"
          >
            Use a different email
          </button>
        </>
      )}

      <div ref={botCheckBox} className="mt-3 empty:hidden" />

      <p id="auth-error" role="status" className={error ? "mt-3 flex gap-1.5 text-[13.5px] leading-snug text-maroon" : "sr-only"}>
        {error && <Icon name="info" className="mt-px h-4 w-4" />}
        {error}
      </p>

      <button
        type="submit"
        disabled={busy}
        className="mt-5 flex h-[52px] w-full items-center justify-center rounded-[14px] bg-maroon text-base font-bold text-white active:bg-maroon-deep disabled:opacity-70"
      >
        {busy ? "One moment..." : step === "email" ? "Send me a code" : "Sign in"}
      </button>
    </form>
  );
}
