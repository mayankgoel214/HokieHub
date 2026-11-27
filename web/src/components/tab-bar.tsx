"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icon";

function Tab({ href, label, icon, on }: { href: string; label: string; icon: IconName; on: boolean }) {
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={`flex h-[46px] flex-col items-center justify-center gap-[3px] text-[11px] font-semibold ${on ? "text-maroon" : "text-ink-muted"}`}
    >
      <Icon name={icon} strokeWidth={on ? 2.2 : 1.8} />
      {label}
    </Link>
  );
}

/** Hidden on a listing, where the Message bar takes its place (as in the prototype). */
export function TabBar() {
  const path = usePathname();
  if (path.startsWith("/listings/")) return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-surface pb-[max(env(safe-area-inset-bottom),12px)]" aria-label="Main">
      <div className="mx-auto grid max-w-[480px] grid-cols-5 px-1.5 pt-1.5">
        <Tab href="/" label="Home" icon="home" on={path === "/"} />
        <Tab href="/search" label="Search" icon="search" on={path === "/search"} />
        <Link href="/post" className="flex h-[46px] flex-col items-center justify-center text-[11px] font-semibold text-ink-muted" aria-label="Post a listing">
          <span className="-mt-[18px] grid h-[52px] w-[52px] place-items-center rounded-full bg-orange text-ink shadow-[0_0_0_5px_var(--color-surface),0_8px_18px_-6px_rgba(181,71,0,.6)]">
            <Icon name="plus" className="h-[26px] w-[26px]" strokeWidth={2.4} />
          </span>
          <span className={path === "/post" ? "text-maroon" : undefined}>Post</span>
        </Link>
        <Tab href="/chats" label="Chats" icon="chat" on={path === "/chats"} />
        <Tab href="/you" label="You" icon="user" on={path === "/you"} />
      </div>
    </nav>
  );
}
