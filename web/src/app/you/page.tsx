import { Suspense } from "react";
import { AshlarCover } from "@/components/ashlar-cover";
import { SignIn } from "@/components/auth/sign-in";
import { Icon } from "@/components/icon";
import { TabBar } from "@/components/tab-bar";
import { UnblockButton } from "@/components/safety/unblock-button";
import { asMember } from "@/lib/member-api";
import { currentMember } from "@/lib/session";
import { signOut } from "./actions";

export const metadata = { title: "You · HokieHub" };

export default function You({ searchParams }: PageProps<"/you">) {
  return (
    <main className="px-4 pb-28 pt-6">
      <Suspense fallback={<div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-stone-200" aria-busy="true" />}>
        <Account searchParams={searchParams} />
      </Suspense>
      <TabBar active="you" />
    </main>
  );
}

async function Account({ searchParams }: Pick<PageProps<"/you">, "searchParams">) {
  const [member, params] = await Promise.all([currentMember(), searchParams]);
  const next = typeof params.next === "string" ? params.next : undefined;

  if (!member) {
    return (
      <>
        <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.03em] text-ink">Sign in</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
          {next === "/post" ? "Sign in to post. " : ""}HokieHub is only for Virginia Tech students, so every person you meet here has proved they own a @vt.edu inbox.
        </p>
        <SignIn next={next} />
        <p className="mt-6 text-center text-xs text-ink-muted">Student project. Not affiliated with Virginia Tech.</p>
      </>
    );
  }

  return (
    <>
      <div className="flex items-center gap-3">
        <AshlarCover seed={member.id} width={64} height={64} scale={0.6} className="h-16 w-16 flex-none rounded-full" />
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-bold tracking-[-0.02em] text-ink">{member.email}</h1>
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-maroon py-[3px] pl-1.5 pr-2 text-[11.5px] font-bold text-white">
            <Icon name="check" className="h-[13px] w-[13px]" strokeWidth={2.6} />
            Verified Hokie
          </span>
        </div>
      </div>
      <p className="mt-5 rounded-[var(--radius-card)] bg-stone-200 p-3.5 text-[13.5px] leading-snug text-ink">
        Your @vt.edu address is never shown to other students. They see your first name and last initial.
      </p>
      <Blocked />
      <form action={signOut} className="mt-6">
        <button type="submit" className="h-12 w-full rounded-[14px] border border-stone-300 bg-surface text-[15px] font-semibold text-ink">
          Sign out
        </button>
      </form>
    </>
  );
}

type BlockedPerson = { id: string; displayName: string; blockedAt: string };

async function Blocked() {
  const result = await asMember<BlockedPerson[]>("/api/blocks");
  if (!result.ok || result.data.length === 0) return null;
  return (
    <section className="mt-6" aria-labelledby="blocked-heading">
      <h2 id="blocked-heading" className="font-display text-lg font-bold tracking-[-0.02em] text-ink">Blocked</h2>
      <p className="mt-1 text-[13px] text-ink-muted">Neither of you can message the other.</p>
      <ul className="mt-3 overflow-hidden rounded-[var(--radius-card)] border border-stone-200 bg-surface">
        {result.data.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 border-b border-stone-200 px-3.5 py-3 last:border-b-0">
            <span className="flex min-w-0 items-center gap-2.5">
              <AshlarCover seed={p.id} width={36} height={36} scale={0.5} className="h-9 w-9 flex-none rounded-full" />
              <span className="truncate text-[15px] font-semibold text-ink">{p.displayName}</span>
            </span>
            <UnblockButton memberId={p.id} name={p.displayName} />
          </li>
        ))}
      </ul>
    </section>
  );
}
