import { AppWindow, BellRing, ChevronRight, CircleUserRound, DatabaseBackup, HelpCircle, Info, Landmark, MapPin, MessageSquare, ReceiptText, UserCog, Warehouse } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { cn } from "@/lib/cn";
import { toneClasses, type Tone } from "@/lib/sections";
import { InstallRow } from "./install-row";

export const metadata: Metadata = { title: "Settings" };

type Item = { href: string; title: string; description: string; icon: typeof Landmark; live: boolean; tone: Tone; ownerOnly?: boolean };

const masters: Item[] = [
  { href: "/settings/app", title: "App & sign-in pages", description: "Employee & Customer sign-in views, app name and common branding", icon: AppWindow, live: true, tone: "blue" },
  { href: "/settings/firm", title: "Firm details", description: "Both firms: name, GSTIN, address and phone on bills", icon: Landmark, live: true, tone: "purple" },
  { href: "/settings/godowns", title: "Godowns", description: "Locations where stock is kept", icon: Warehouse, live: true, tone: "amber" },
  { href: "/settings/lists", title: "Lists", description: "Party types, destinations and rent drivers: add or delete", icon: MapPin, live: true, tone: "green" },
  { href: "/settings/users", title: "Users & roles", description: "Who can log in and what they see", icon: UserCog, live: true, tone: "blue", ownerOnly: true },
  { href: "/settings/expense-heads", title: "Expense heads", description: "Rent, driver payments, salaries…: add, rename or remove", icon: ReceiptText, live: true, tone: "purple" },
  { href: "/settings/whatsapp", title: "WhatsApp Bot & Reminders", description: "Automated payment receipts, balance reminders & 2-way Telugu bot", icon: MessageSquare, live: true, tone: "green" },
  { href: "/settings/reminders", title: "Reminder messages", description: "WhatsApp and SMS message rules and schedules", icon: BellRing, live: true, tone: "teal" },
  { href: "/settings/backups", title: "Backups", description: "Back up the database or download an existing backup", icon: DatabaseBackup, live: true, tone: "blue", ownerOnly: true },
];

function ItemRow({ item }: { item: Item }) {
  const Icon = item.icon;
  const body = (
    <div className="flex items-center gap-4 px-5 py-4">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", toneClasses[item.tone])}>
        <Icon size={20} strokeWidth={1.75} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[17px]", item.live ? "text-ink" : "text-ink-secondary")}>{item.title}</span>
        <span className="block truncate text-[13px] text-ink-secondary">{item.description}</span>
      </span>
      {item.live && <ChevronRight size={18} strokeWidth={1.75} className="text-ink-tertiary" aria-hidden />}
    </div>
  );
  return <li>{item.live ? <Link href={item.href} className="block hover:bg-card-subtle">{body}</Link> : body}</li>;
}

/** Everyone gets their own account and installing the app; the owner and office also get the masters. */
export default function SettingsPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <PageHeader title="Settings" subtitle="Your account, this device and the masters used across the app" />
      <h2 className="mb-2 px-1 text-[13px] font-medium text-ink-secondary">You and this device</h2>
      <ul className="surface divide-y divide-hairline overflow-hidden">
        <ItemRow
          item={{ href: "/settings/account", title: "Account", description: "Your name, photo, sign-in and automatic sign-out", icon: CircleUserRound, live: true, tone: "blue" }}
        />
        <ItemRow
          item={{ href: "/settings/faq", title: "FAQ", description: "Common answers on orders, delivery, payments & accounts", icon: HelpCircle, live: true, tone: "teal" }}
        />
        <ItemRow
          item={{ href: "/settings/about", title: "About us", description: "Company story, brands, coverage & support hours", icon: Info, live: true, tone: "purple" }}
        />
        <li>
          <InstallRow />
        </li>
      </ul>
      <RoleGuard roles={["owner", "office"]} paths={masters.map((m) => m.href)} fallback={<></>}>
        <h2 className="mb-2 mt-6 px-1 text-[13px] font-medium text-ink-secondary">Masters</h2>
        <ul className="surface divide-y divide-hairline overflow-hidden">
          {masters.map((item) =>
            item.ownerOnly ? (
              <RoleGuard key={item.title} roles={["owner"]} path={item.href} fallback={<></>}>
                <ItemRow item={item} />
              </RoleGuard>
            ) : (
              <RoleGuard key={item.title} roles={["owner", "office"]} path={item.href} fallback={<></>}>
                <ItemRow item={item} />
              </RoleGuard>
            ),
          )}
        </ul>
      </RoleGuard>
    </div>
  );
}
