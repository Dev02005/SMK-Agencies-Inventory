"use client";

import { usePathname } from "next/navigation";
import { Suspense, use, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Profile, Role } from "@/lib/data/types";
import type { Notice } from "@/lib/notices";
import { useSignedIn, useUserAccess } from "@/lib/roles";
import { InstallPrompt } from "./install-prompt";
import { NotesBall } from "./notes-ball";
import { OfflineBanner } from "./offline-banner";
import { Sidebar } from "./sidebar";
import { TabBar } from "./tab-bar";
import { TopBar } from "./top-bar";

const WIDE = "(min-width: 1024px)";
const watchWide = (onChange: () => void) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};

/**
 * Phone (< 768px): frosted top bar + bottom tab bar.
 * Tablet (768–1023px): icon-only sidebar; its button opens the full one over the page (tap outside, Escape or
 * opening a page closes it). Desktop (≥ 1024px): full or collapsible sidebar that pushes the page.
 */
export function AppShell({
  people,
  firmName,
  shortName,
  notices,
  children,
}: {
  /** Everyone for the owner, only the signed-in person for anyone else. */
  people: Promise<Profile[]>;
  /** Read by Download (components/ui/export-menu) for the top of each file. */
  firmName: string;
  /** Read by Download for the logo mark ("SKA"), instead of a fixed name. */
  shortName: string;
  notices: Promise<Notice[]>;
  children: ReactNode;
}) {
  const { role, accessPaths } = useUserAccess();
  const signedIn = useSignedIn();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  // Before hydration assume a computer; a tablet corrects itself on the first client render.
  const wide = useSyncExternalStore(watchWide, () => window.matchMedia(WIDE).matches, () => true);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const overlay = !wide && overlayOpen;
  const collapsed = wide ? sidebarCollapsed : !overlayOpen;

  useEffect(() => {
    if (!overlay) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOverlayOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlay]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ska_sidebar_collapsed");
      if (saved !== null) {
        queueMicrotask(() => {
          setSidebarCollapsed(saved === "true");
        });
      }
    } catch {}
  }, []);

  function toggleSidebar() {
    if (!wide) {
      setOverlayOpen((open) => !open);
      return;
    }
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("ska_sidebar_collapsed", String(next));
      } catch {}
      return next;
    });
  }

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-accent text-[15px] font-medium text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      {/* The URL is request data under Cache Components, so the active-item highlight streams in; the fallback is the same nav without it. */}
      {overlay && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setOverlayOpen(false)}
          className="fixed inset-0 z-[35] hidden cursor-default bg-black/25 md:block lg:hidden print:!hidden"
        />
      )}
      <Suspense fallback={<Sidebar pathname="" role={role} accessPaths={accessPaths} firmName={firmName} collapsed={collapsed} overlay={overlay} onToggleCollapse={toggleSidebar} />}>
        <SidebarForPath
          role={role}
          accessPaths={accessPaths}
          firmName={firmName}
          collapsed={collapsed}
          overlay={overlay}
          onToggleCollapse={toggleSidebar}
          onNavigate={() => setOverlayOpen(false)}
        />
      </Suspense>
      <div className={cn("transition-all duration-200 print:pl-0", sidebarCollapsed ? "md:pl-[72px]" : "md:pl-[72px] lg:pl-64")}>
        <Suspense fallback={<div className="frosted sticky top-0 z-30 h-14 border-b border-hairline pt-[env(safe-area-inset-top)] print:hidden" />}>
          <TopBarFor
            people={people}
            role={role}
            accessPaths={accessPaths}
            signedInId={signedIn?.id}
            notices={notices}
          />
        </Suspense>
        <OfflineBanner />
        <main id="main" data-firm={firmName} data-short={shortName} tabIndex={-1} className="mx-auto w-full max-w-[1200px] focus:outline-none px-4 pb-32 pt-3 md:px-8 md:pb-16 md:pt-6 print:max-w-none print:p-0">{children}</main>
      </div>
      <Suspense fallback={<TabBar pathname="" role={role} accessPaths={accessPaths} />}>
        <TabBarForPath role={role} accessPaths={accessPaths} />
      </Suspense>
      <NotesBall role={role} />
      <InstallPrompt />
    </div>
  );
}

/** The top bar for the signed-in person. */
function TopBarFor({
  people,
  role,
  accessPaths,
  signedInId,
  ...rest
}: {
  people: Promise<Profile[]>;
  role: Role;
  accessPaths?: string[];
  signedInId?: string;
  notices: Promise<Notice[]>;
}) {
  const profiles = use(people);
  const user = profiles.find((p) => p.id === signedInId && p.role === role) ?? profiles.find((p) => p.role === role) ?? profiles[0];
  return <TopBar user={user} role={role} accessPaths={accessPaths} {...rest} />;
}

function SidebarForPath({
  role,
  accessPaths,
  firmName,
  collapsed,
  overlay,
  onToggleCollapse,
  onNavigate,
}: {
  role: Role;
  accessPaths?: string[];
  firmName: string;
  collapsed: boolean;
  overlay: boolean;
  onToggleCollapse: () => void;
  onNavigate: () => void;
}) {
  return (
    <Sidebar
      pathname={usePathname()}
      role={role}
      accessPaths={accessPaths}
      firmName={firmName}
      collapsed={collapsed}
      overlay={overlay}
      onToggleCollapse={onToggleCollapse}
      onNavigate={onNavigate}
    />
  );
}

function TabBarForPath({ role, accessPaths }: { role: Role; accessPaths?: string[] }) {
  return <TabBar pathname={usePathname()} role={role} accessPaths={accessPaths} />;
}
