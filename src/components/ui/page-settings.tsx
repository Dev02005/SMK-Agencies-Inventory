"use client";

import { BellRing, ChevronLeft, ChevronRight, Landmark, MapPin, MessageSquare, MoreHorizontal, ReceiptText, UserCog, Warehouse } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ButtonLink } from "@/components/ui/button";
import { PopoverPanel, usePopover } from "@/components/ui/popover";
import { canUserOpen } from "@/lib/access";
import { cn } from "@/lib/cn";
import { useUserAccess } from "@/lib/roles";

/** The settings that belong to one page, opened from the ⋯ at the top right of that page instead of Settings. */
const SETTINGS = {
  godowns: { href: "/settings/godowns", label: "Godowns", hint: "Add, rename or remove godowns and who runs them", icon: Warehouse },
  lists: { href: "/settings/lists", label: "Lists", hint: "Party types, regions, destinations and rent drivers", icon: MapPin },
  expenseHeads: { href: "/settings/expense-heads", label: "Expense heads", hint: "Rent, diesel, salaries…: add, rename or remove", icon: ReceiptText },
  reminders: { href: "/settings/reminders", label: "Reminder messages", hint: "WhatsApp and SMS reminder rules and schedules", icon: BellRing },
  whatsapp: { href: "/settings/whatsapp", label: "WhatsApp bot", hint: "Automatic receipts, balance reminders and the Telugu bot", icon: MessageSquare },
  users: { href: "/settings/users", label: "Users & roles", hint: "Who can sign in and what they see", icon: UserCog },
  firm: { href: "/settings/firm", label: "Firm details", hint: "Names, GSTIN, address, logo and bank on bills", icon: Landmark },
} as const;

export type PageSettingKey = keyof typeof SETTINGS;

/*
 * Where the ⋯ sits: a page's tab row (Godown sales · Lorry sales · Suspense loads…) holds a SettingsSlot at its right
 * end, and the page's ⋯ moves into it. A page with no tab row keeps the ⋯ in its header, at the top right.
 */
const slots: HTMLElement[] = [];
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
type Slot = HTMLElement | "none" | "server";
const currentSlot = (): Slot => slots[slots.length - 1] ?? "none";
const onServer = (): Slot => "server";

function useSettingsSlot(): Slot {
  return useSyncExternalStore(subscribe, currentSlot, onServer);
}

/** The right end of a tab row, where this page's ⋯ goes. Takes no room when the page has no ⋯. */
export function SettingsSlot({ className }: { className?: string }) {
  return (
    <div
      className={cn("shrink-0 empty:hidden", className)}
      ref={(el) => {
        if (!el) return;
        slots.push(el);
        notify();
        return () => {
          const at = slots.indexOf(el);
          if (at >= 0) slots.splice(at, 1);
          notify();
        };
      }}
    />
  );
}

/**
 * The ⋯ at the top right of a page: that page's own settings (Godown stock → Godowns, Cash & expenses → Expense heads…).
 * Only the ones this person may open are listed; with none, nothing shows. Each link carries ?from= so its Back
 * button returns here.
 */
export function PageSettings({ keys, from }: { keys: PageSettingKey[]; from: string }) {
  const { role, accessPaths } = useUserAccess();
  const popover = usePopover({ width: 300, height: 380 });
  const { triggerRef, open, sheet, show, close } = popover;
  const slot = useSettingsSlot();
  const items = keys.map((k) => SETTINGS[k]).filter((s) => canUserOpen(role, s.href, accessPaths));
  // Until the browser knows whether the page has a tab row, show nothing, so the ⋯ never jumps from one place to the other.
  if (items.length === 0 || slot === "server") return null;
  const menu = (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Settings for this page"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Settings for this page"
        onClick={() => (open ? close() : show())}
        className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-hairline bg-card text-ink-secondary transition-colors hover:border-ink-tertiary hover:text-ink print:hidden"
      >
        <MoreHorizontal size={18} strokeWidth={2} aria-hidden />
      </button>
      <PopoverPanel popover={popover} title="Settings for this page">
        <ul role="menu" aria-label="Settings for this page" className="overflow-y-auto p-1.5">
          {!sheet && <li className="px-3 pb-1 pt-1.5 text-[12px] font-medium uppercase tracking-wide text-ink-tertiary">Settings for this page</li>}
          {items.map((s) => (
            <li key={s.href} role="none">
              <Link
                role="menuitem"
                href={`${s.href}?from=${encodeURIComponent(from)}`}
                onClick={() => close(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-card-subtle"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                  <s.icon size={17} strokeWidth={1.9} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium text-ink">{s.label}</span>
                  <span className="block truncate text-[12.5px] text-ink-secondary">{s.hint}</span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-ink-tertiary" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </PopoverPanel>
    </>
  );
  return slot === "none" ? menu : createPortal(menu, slot);
}

/** Where ?from= may lead back to, with its name; anything else goes to the setting's own page. */
const RETURNS: [prefix: string, label: string][] = [
  ["/stock", "Godown stock"],
  ["/purchases", "Purchases"],
  ["/money/expenses", "Cash & expenses"],
  ["/money/cash", "Cash & expenses"],
  ["/money/ageing", "Ageing & reminders"],
  ["/people", "People"],
  ["/parties", "Parties"],
  ["/quotations", "Quotations"],
  ["/sales", "Sales"],
  ["/fleet", "Vehicles"],
  ["/settings", "Settings"],
];

function returnFor(from: string | null): { href: string; label: string } | null {
  if (!from || !from.startsWith("/") || from.startsWith("//")) return null;
  const hit = RETURNS.find(([prefix]) => from === prefix || from.startsWith(prefix + "/") || from.startsWith(prefix + "?"));
  return hit ? { href: from, label: hit[1] } : null;
}

/** A setting's Back button: to the page its ⋯ was opened from (?from=), else to its usual page. */
export function SettingsBack({ href, label }: { href: string; label: string }) {
  const plain = <BackButton href={href} label={label} />;
  return (
    <Suspense fallback={plain}>
      <BackFromQuery href={href} label={label} />
    </Suspense>
  );
}

function BackFromQuery({ href, label }: { href: string; label: string }) {
  const back = returnFor(useSearchParams().get("from")) ?? { href, label };
  return <BackButton href={back.href} label={back.label} />;
}

function BackButton({ href, label }: { href: string; label: string }) {
  return (
    <ButtonLink href={href} variant="secondary" size="sm" icon={ChevronLeft} className="mb-3 h-9 w-fit rounded-full pl-2.5 pr-3.5 text-[14px] print:hidden">
      {label}
    </ButtonLink>
  );
}
