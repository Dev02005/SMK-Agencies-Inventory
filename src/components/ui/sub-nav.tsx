"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { canUserOpen } from "@/lib/access";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/data/types";
import { useUserAccess } from "@/lib/roles";
import { SettingsSlot } from "./page-settings";

export type SubNavItem = { href: string; label: string; roles?: Role[] };

type SubNavProps = { items: SubNavItem[]; label: string; trailing?: ReactNode };

/**
 * Pill tabs under a section's title (People…); scrolls sideways on phones.
 * The URL is request data under Cache Components, so the highlight streams in; the fallback is the same tabs without it.
 */
export function SubNav(props: SubNavProps) {
  return (
    <Suspense fallback={<SubNavTabs {...props} pathname="" />}>
      <SubNavForPath {...props} />
    </Suspense>
  );
}

function SubNavForPath(props: SubNavProps) {
  return <SubNavTabs {...props} pathname={usePathname()} />;
}

function SubNavTabs({ items, label, trailing, pathname }: SubNavProps & { pathname: string }) {
  const { role, accessPaths } = useUserAccess();
  const visible = items.filter((i) => (accessPaths ? canUserOpen(role, i.href, accessPaths) : !i.roles || i.roles.includes(role)));
  const active = visible
    .filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  // On a phone the tabs scroll sideways: bring the open one into view (only the strip moves, never the page).
  const strip = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = strip.current;
    const tab = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !tab || nav.scrollWidth <= nav.clientWidth) return;
    const n = nav.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    if (t.left >= n.left && t.right <= n.right) return;
    nav.scrollLeft += t.left - n.left - (n.width - t.width) / 2;
  }, [active]);

  return (
    <div className="mb-5 flex items-center gap-2 print:hidden">
      <nav ref={strip} aria-label={label} className="no-scrollbar -mx-4 flex flex-1 gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        {visible.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.href === active ? "page" : undefined}
            className={cn(
              "flex h-9 shrink-0 items-center rounded-full px-4 text-[14px] transition-colors",
              t.href === active ? "bg-accent-soft font-medium text-accent" : "border border-hairline bg-card text-ink-secondary hover:text-ink",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {trailing}
      {/* On a phone the tabs scroll under the ⋯: its page-coloured backing keeps a clean gap. */}
      <SettingsSlot className="relative -ml-2 bg-page pb-1 pl-2" />
    </div>
  );
}

/** Shows its children only when allowed by custom accessPaths (when `path`/`paths` is given) or role. */
export function RoleGuard({
  roles,
  path,
  paths,
  children,
  fallback,
}: {
  roles: Role[];
  path?: string;
  paths?: string[];
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { role, accessPaths } = useUserAccess();
  const allowed = accessPaths
    ? path
      ? canUserOpen(role, path, accessPaths)
      : paths
        ? paths.some((p) => canUserOpen(role, p, accessPaths))
        : roles.includes(role)
    : roles.includes(role);
  if (allowed) return <>{children}</>;
  return (
    <>
      {fallback ?? (
        <div className="surface px-6 py-12 text-center text-[15px] text-ink-secondary">This part is not enabled for your account.</div>
      )}
    </>
  );
}
