"use client";

import { FileText, House, ReceiptText, ShoppingBag, UserRound } from "lucide-react";
import { useState, type ReactNode } from "react";

const tabs = [
  { key: "home", label: "Home", icon: House },
  { key: "products", label: "Products", icon: ShoppingBag },
  { key: "purchases", label: "Purchases", icon: ReceiptText },
  { key: "statement", label: "Statement", icon: FileText },
  { key: "account", label: "Account", icon: UserRound },
] as const;

/**
 * The customer page's tab bar inside the preview. Home and Products show what the Customer app sets (banners,
 * products, prices, stock); the other three are each customer's own bills and account, so they show a note.
 */
export function PreviewTabs({ home, products }: { home: ReactNode; products: ReactNode }) {
  const [tab, setTab] = useState<(typeof tabs)[number]["key"]>("home");
  return (
    <>
      <nav aria-label="Customer page tabs (preview)" className="sticky top-0 z-10 border-b border-hairline bg-white/95 backdrop-blur">
        <div className="no-scrollbar flex gap-1 overflow-x-auto px-3">
          {tabs.map((t) => {
            const active = t.key === tab;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                aria-pressed={active}
                className={`flex h-11 shrink-0 items-center gap-1.5 border-b-2 px-2.5 text-[13.5px] transition-colors ${active ? "border-[#0d9488] font-semibold text-[#0f172a]" : "border-transparent text-ink-secondary hover:text-ink"}`}
              >
                <t.icon size={15} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                {t.label}
              </button>
            );
          })}
        </div>
      </nav>
      <div className="space-y-4 px-4 pb-8 pt-4 md:px-8">
        {tab === "home" && home}
        {tab === "products" && products}
        {tab !== "home" && tab !== "products" && (
          <p className="rounded-xl border border-dashed border-divider px-4 py-6 text-center text-[13.5px] text-ink-secondary">
            {tab === "purchases" ? "Each customer's own bills, with their items, newest first." : tab === "statement" ? "Each customer's own statement and what is unpaid by age." : "Each customer's details, credit limit and how to pay you."}
            <br />
            <span className="text-ink-tertiary">Nothing to set here; it fills in from their account.</span>
          </p>
        )}
      </div>
    </>
  );
}
