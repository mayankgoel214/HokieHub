import Link from "next/link";

const TABS = [
  { href: "/", label: "Home", icon: "M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" },
  { href: "/search", label: "Search", icon: "M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Zm5.3-2.2L21 21" },
  { href: "/chats", label: "Chats", icon: "M4 5h16v11H8l-4 4z" },
  { href: "/you", label: "You", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9a8 8 0 0 1 16 0" },
];

function Tab({ href, label, icon }: (typeof TABS)[number]) {
  return (
    <Link href={href} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] text-ink-muted">
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <path d={icon} />
      </svg>
      {label}
    </Link>
  );
}

export function TabBar() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-surface pb-[env(safe-area-inset-bottom)]" aria-label="Main">
      <div className="mx-auto flex max-w-[480px] items-end">
        <Tab {...TABS[0]} />
        <Tab {...TABS[1]} />
        <Link href="/post" className="-mt-5 flex flex-1 flex-col items-center gap-0.5 pb-2 text-[11px] text-ink" aria-label="Post a listing">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-orange text-ink shadow-[0_2px_0_var(--color-maroon-deep)]">
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
          Post
        </Link>
        <Tab {...TABS[2]} />
        <Tab {...TABS[3]} />
      </div>
    </nav>
  );
}
