"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useState } from "react";
import { canUserOpen } from "@/lib/access";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/data/types";
import { activeHref, sidebarGroups, toneClasses, toneDot, toneText } from "@/lib/sections";
import { SidebarFlyout } from "./sidebar-flyout";
import { PRIMARY_LOGO } from "@/lib/firm-logo";

export function Sidebar({
  pathname,
  role,
  accessPaths,
  firmName,
  collapsed = false,
  overlay = false,
  onToggleCollapse,
  onNavigate,
}: {
  pathname: string;
  role: Role;
  accessPaths?: string[];
  firmName: string;
  collapsed?: boolean;
  /** Tablet: the full sidebar is open over the page. */
  overlay?: boolean;
  onToggleCollapse?: () => void;
  /** Called when a page link is tapped (closes the tablet overlay). */
  onNavigate?: () => void;
}) {
  const groups = sidebarGroups
    .map((group) => ({ ...group, items: group.items.filter((s) => canUserOpen(role, s.href, accessPaths)) }))
    .filter((group) => group.items.length > 0);

  const active = activeHref(
    pathname,
    groups.flatMap((g) => g.items.map((s) => s.href)),
  );

  // One section open at a time (Sales, Inventory, Money, Customers, Team, Insights): the one holding the page you're on.
  // Tapping another opens it and closes the one that was open; tapping the open one closes it.
  const activeGroup = groups.find((g) => g.label && g.items.some((s) => s.href === active))?.label ?? null;
  const [openGroup, setOpenGroup] = useState<string | null>(activeGroup);
  // Going to a page in another section opens that section (and closes the rest).
  const [seenGroup, setSeenGroup] = useState<string | null>(activeGroup);
  if (activeGroup !== seenGroup) {
    setSeenGroup(activeGroup);
    setOpenGroup(activeGroup);
  }
  const toggleGroup = (label: string) => setOpenGroup((open) => (open === label ? null : label));

  return (
    <aside
      aria-label="Sidebar"
      className={cn(
        "fixed inset-y-0 left-[env(safe-area-inset-left)] hidden print:!hidden flex-col overflow-y-auto [scrollbar-width:thin] [scrollbar-color:var(--divider)_transparent] border-r border-hairline bg-sidebar py-4 transition-[width,padding] duration-200 ease-[var(--ease-out)] md:flex",
        collapsed ? "w-[72px] px-2.5" : "w-64 px-3",
        overlay ? "z-40 shadow-[0_12px_40px_rgba(15,23,42,0.18)]" : "z-20",
      )}
    >
      {/* Brand: the SKA logo (no tile behind it) and the firm's name, with the collapse button */}
      <div className={cn("mb-5 flex items-center", collapsed ? "flex-col gap-2" : "justify-between gap-2 px-1.5")}>
        <Link
          href="/"
          prefetch={false}
          aria-label={`${firmName}, home`}
          onClick={onNavigate}
          className={cn("flex min-w-0 items-center gap-2.5 rounded-xl", collapsed && "justify-center p-1")}
        >
          <Image src={PRIMARY_LOGO} alt="SKA" width={110} height={46} unoptimized className={cn("h-auto shrink-0 object-contain", collapsed ? "w-11" : "w-14")} />
          {!collapsed && (
            <div className="min-w-0">
              {/* The whole name, on two lines when it needs them ("Sri Kameswari / Agencies"), never cut short. */}
              <span className="block text-[14px] font-semibold leading-tight tracking-[-0.2px] text-ink [overflow-wrap:anywhere]">{firmName}</span>
              <span className="block text-[12px] leading-tight text-ink-secondary">Cement &amp; steel</span>
            </div>
          )}
        </Link>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={overlay ? "Close menu" : collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={overlay ? "Close menu" : collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-black/[0.05] hover:text-ink",
              collapsed && "mt-1",
            )}
          >
            {collapsed ? <PanelLeftOpen size={18} strokeWidth={1.85} aria-hidden /> : <PanelLeftClose size={18} strokeWidth={1.85} aria-hidden />}
          </button>
        )}
      </div>

      <nav aria-label="Main" className="flex flex-col">
        {groups.map((group, i) => {
          // The group holding the open page stays open, so the person always sees where they are.
          const isGroupCollapsed = Boolean(group.label && openGroup !== group.label);
          const holdsActive = group.items.some((s) => s.href === active);

          return (
            <div key={group.label ?? i} className={cn("first:mt-0", collapsed ? "mt-1" : "mt-0.5")}>
              {group.label && !collapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.label!)}
                  aria-expanded={!isGroupCollapsed}
                  className={cn(
                    "group/hdr relative flex h-9 w-full cursor-pointer items-center justify-between rounded-lg px-2.5 text-[14px] transition-colors hover:bg-black/[0.05] hover:text-ink",
                    holdsActive ? "font-semibold text-ink" : "font-medium text-ink-secondary",
                  )}
                >
                  {/* The group holding the open page gets a line in its colour, like the page itself. */}
                  {holdsActive && <span className={cn("absolute inset-y-2 left-0 w-[3px] rounded-r-full", toneDot[group.tone ?? group.items[0].tone])} aria-hidden="true" />}
                  {/* Icon then name, the same as Home and Settings, so every name starts at one edge. */}
                  <span className="flex items-center gap-3">
                    {group.icon && <group.icon size={18} strokeWidth={holdsActive ? 2.2 : 1.8} className={cn("shrink-0", toneText[group.tone ?? group.items[0].tone])} aria-hidden />}
                    <span>{group.label}</span>
                  </span>
                  <ChevronDown
                    size={13}
                    strokeWidth={2.2}
                    className={cn("transition-transform duration-200 ease-[var(--ease-out)]", isGroupCollapsed && "-rotate-90")}
                  />
                </button>
              )}

              {/* Narrowed: a group with several pages shows one icon, its pages listed beside it on hover or tap. */}
              {collapsed && group.label && group.icon && group.items.length > 1 ? (
                <SidebarFlyout label={group.label} icon={group.icon} items={group.items} active={active} />
              ) : (!isGroupCollapsed || collapsed) && (
                // A group's pages sit a step in, under a thin line, so they read as part of it.
                <div className={cn("space-y-0.5", !collapsed && group.label && "animate-pop-in mb-1 ml-[18px] border-l border-hairline pl-1.5")}>
                  {group.items.map((section) => {
                    const Icon = section.icon;
                    const isActive = section.href === active;
                    return (
                      <Link
                        key={section.href}
                        href={section.href}
                        prefetch={false}
                        title={section.title}
                        aria-current={isActive ? "page" : undefined}
                        onClick={onNavigate}
                        className={cn(
                          "relative flex h-9 items-center gap-3 rounded-lg px-2.5 text-[14px] transition-colors duration-150",
                          collapsed && "justify-center px-0",
                          isActive ? cn(toneClasses[section.tone], "font-semibold") : "font-medium text-ink-secondary hover:bg-black/[0.05] hover:text-ink",
                        )}
                      >
                        {/* The open page's line, in its category's colour. */}
                        {isActive && <span className={cn("absolute inset-y-2 left-0 w-[3px] rounded-r-full", toneDot[section.tone])} aria-hidden="true" />}
                        <Icon size={18} strokeWidth={isActive ? 2.2 : 1.8} className={cn("shrink-0", toneText[section.tone])} aria-hidden />
                        {!collapsed && <span className="truncate">{section.title}</span>}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
