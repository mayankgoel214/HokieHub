import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icon";
import { PostFlow } from "@/components/post/post-flow";
import { WakingUp } from "@/components/waking-up";
import { me } from "@/lib/member-api";
import { currentMember } from "@/lib/session";

export const metadata = { title: "New listing · HokieHub" };

export default function Post() {
  return (
    <Suspense fallback={<div className="m-4 h-40 animate-pulse rounded-[var(--radius-card)] bg-stone-200" aria-busy="true" />}>
      <Gate />
    </Suspense>
  );
}

/** Sign in first, so nobody fills a whole form only to be stopped at the end. */
async function Gate() {
  const member = await currentMember();
  if (member) {
    const profile = await me(); // drafting from a photo shows only when the API has it switched on
    // Before the form, not after it: a post sent to a sleeping API would fail.
    if (!profile.ok && profile.reason === "unreachable") return <WakingUp />;
    return <PostFlow canDraft={profile.ok && profile.data.drafting} />;
  }
  return (
    <main className="px-4 pt-3">
      <Link href="/" aria-label="Close" className="-ml-2.5 grid h-11 w-11 place-items-center rounded-full text-ink">
        <Icon name="x" />
      </Link>
      <h1 className="mt-2 font-display text-[28px] font-bold leading-tight tracking-[-0.03em] text-ink">Sign in to post</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
        Listings come only from students who proved they own a @vt.edu inbox. It takes one code from your email.
      </p>
      <Link href="/you?next=/post" className="mt-6 flex h-[52px] w-full items-center justify-center rounded-[14px] bg-maroon text-base font-bold text-white">
        Sign in with @vt.edu
      </Link>
    </main>
  );
}
