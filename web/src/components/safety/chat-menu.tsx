"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { block } from "@/app/safety/actions";
import { Icon } from "@/components/icon";
import { ReportSheet } from "@/components/safety/report-sheet";

/** The "more" menu in a chat: report the person, or block them after one confirming tap. */
export function ChatMenu({ memberId, name }: { memberId: string; name: string }) {
  const router = useRouter();
  const menu = useRef<HTMLDialogElement>(null);
  const [confirming, setConfirming] = useState(false);
  // The report sheet is a sibling of the menu, never inside it: a dialog inside a closed dialog
  // opens at zero size and freezes the page (review finding).
  const [reporting, setReporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocking, start] = useTransition();
  const first = name.split(" ")[0];

  const close = () => {
    menu.current?.close();
    setConfirming(false);
    setError(null);
  };

  return (
    <>
      <button type="button" aria-label={`More options for this chat with ${first}`} onClick={() => menu.current?.showModal()} className="grid h-11 w-11 flex-none place-items-center rounded-full text-ink">
        <Icon name="more" strokeWidth={3} />
      </button>
      <ReportSheet kind="person" targetId={memberId} name={first} open={reporting} onClosed={() => setReporting(false)} />
      <dialog
        ref={menu}
        aria-label="Chat options"
        onClose={() => {
          setConfirming(false);
          setError(null);
        }}
        onClick={(e) => e.target === menu.current && close()}
        className="m-0 mt-auto w-full max-w-none rounded-t-[22px] bg-bg p-0 text-ink backdrop:bg-ink/40 sm:mx-auto sm:max-w-[480px]"
      >
        <div className="px-4 pb-[max(env(safe-area-inset-bottom),20px)] pt-3">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-stone-300" aria-hidden="true" />
          {confirming ? (
            <>
              <h2 className="font-display text-[22px] font-bold tracking-[-0.02em]">Block {first}?</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed">
                Neither of you will be able to message the other, and this chat leaves your list. {first} is not told. You can unblock from your profile.
              </p>
              {error && <p role="status" className="mt-3 text-[13.5px] text-maroon">{error}</p>}
              <div className="mt-5 flex gap-2.5">
                <button type="button" onClick={() => setConfirming(false)} className="h-12 flex-1 rounded-[14px] border border-stone-300 bg-surface text-[15px] font-semibold">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={blocking}
                  onClick={() =>
                    start(async () => {
                      const result = await block(memberId);
                      if (result.ok) {
                        close();
                        router.replace("/chats");
                      } else setError(result.error);
                    })
                  }
                  className="h-12 flex-[2] rounded-[14px] bg-maroon text-[15px] font-bold text-white disabled:opacity-70"
                >
                  {blocking ? "Blocking..." : `Block ${first}`}
                </button>
              </div>
            </>
          ) : (
            <ul className="flex flex-col gap-2">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    setReporting(true);
                  }}
                  className="flex h-12 w-full items-center gap-3 rounded-[14px] border border-stone-200 bg-surface px-4 text-left text-[15px] font-semibold"
                >
                  <Icon name="flag" className="h-5 w-5 text-maroon" />
                  Report {first}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setConfirming(true)} className="flex h-12 w-full items-center gap-3 rounded-[14px] border border-stone-200 bg-surface px-4 text-left text-[15px] font-semibold">
                  <Icon name="x" className="h-5 w-5 text-maroon" />
                  Block {first}
                </button>
              </li>
              <li>
                <button type="button" onClick={close} className="h-12 w-full rounded-[14px] text-[15px] font-semibold text-ink-muted">
                  Cancel
                </button>
              </li>
            </ul>
          )}
        </div>
      </dialog>
    </>
  );
}
