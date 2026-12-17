import Link from "next/link";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/data/types";
import { activeHref, moreTab, tabsForUser } from "@/lib/sections";

/** iPhone-style bottom tab bar, phone widths only. "More" is active for any screen not in the role's four tabs. */
export function TabBar({ pathname, role, accessPaths }: { pathname: string; role: Role; accessPaths?: string[] }) {
  const tabs = tabsForUser(role, accessPaths);
  const active = activeHref(pathname, tabs.map((t) => t.href)) ?? moreTab.href;

  return (
    <nav
      aria-label="Tabs"
      className="frosted fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-hairline pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] md:hidden print:hidden"
    >
      {[...tabs, moreTab].map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.href === active;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            prefetch={false}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex flex-col items-center gap-1 pb-1.5 pt-2 text-[11px] transition-colors duration-150",
              isActive ? "font-semibold text-accent" : "text-ink-secondary hover:text-ink",
            )}
          >
            <span
              className={cn(
                "grid h-8 w-14 place-items-center rounded-full transition-[background-color,color] duration-200",
                isActive ? "bg-accent-soft text-accent" : "text-ink-secondary",
              )}
            >
              <Icon size={19} strokeWidth={isActive ? 2.25 : 1.85} aria-hidden />
            </span>
            <span>{tab.title}</span>
          </Link>
        );
      })}
    </nav>
  );
}
