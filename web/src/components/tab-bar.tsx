import Link from "next/link";
import { Icon, type IconName } from "@/components/icon";

type TabId = "home" | "search" | "chats" | "you";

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

/**
 * Each page that has a tab bar renders it and says which tab is lit. A listing and the post flow
 * leave it out, because an action bar takes its place (as in the prototype). Server-rendered, so
 * nothing depends on reading the URL in the browser.
 */
export function TabBar({ active }: { active?: TabId }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-surface pb-[max(env(safe-area-inset-bottom),12px)]" aria-label="Main">
      <div className="mx-auto grid max-w-[480px] grid-cols-5 px-1.5 pt-1.5">
        <Tab href="/" label="Home" icon="home" on={active === "home"} />
        <Tab href="/search" label="Search" icon="search" on={active === "search"} />
        <Link href="/post" className="flex h-[46px] flex-col items-center justify-center text-[11px] font-semibold text-ink-muted" aria-label="Post a listing">
          <span className="-mt-[18px] grid h-[52px] w-[52px] place-items-center rounded-full bg-orange text-ink shadow-[0_0_0_5px_var(--color-surface),0_8px_18px_-6px_rgba(181,71,0,.6)]">
            <Icon name="plus" className="h-[26px] w-[26px]" strokeWidth={2.4} />
          </span>
          <span>Post</span>
        </Link>
        <Tab href="/chats" label="Chats" icon="chat" on={active === "chats"} />
        <Tab href="/you" label="You" icon="user" on={active === "you"} />
      </div>
    </nav>
  );
}
