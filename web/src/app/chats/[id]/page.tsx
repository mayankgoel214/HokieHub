import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ChatThread } from "@/components/chat/chat-thread";
import { WakingUp } from "@/components/waking-up";
import { thread } from "@/lib/member-api";
import { currentMember } from "@/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const metadata = { title: "Chat · HokieHub" };

export default function ChatPage({ params }: PageProps<"/chats/[id]">) {
  return (
    <Suspense fallback={<div className="m-4 h-40 animate-pulse rounded-[var(--radius-card)] bg-stone-200" aria-busy="true" />}>
      <Load params={params} />
    </Suspense>
  );
}

async function Load({ params }: Pick<PageProps<"/chats/[id]">, "params">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [result, me] = await Promise.all([thread(id), currentMember()]);
  if (!result.ok) {
    if (result.reason === "signed-out") redirect(`/you?next=/chats/${id}`);
    if (result.reason === "not-found") notFound();
    if (result.reason === "unreachable") return <WakingUp />;
    throw new Error("The chat could not load.");
  }
  return <ChatThread me={me!.id} initial={result.data} />;
}
