"use client";

import { AlertTriangle, ArrowUpRight, DatabaseBackup, LayoutDashboard, LockKeyhole, LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { BackupPanel } from "@/app/(app)/settings/backups/backup-panel";
import { SignedInSync } from "@/components/shell/midnight-sign-out";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import type { CustomerAccessConfig, EmployeeAccessConfig } from "@/lib/app-name-defaults";
import type { BackupOverview } from "@/lib/data";
import { CODE_LENGTH } from "@/lib/password-rules";
import { forgetSignedIn } from "@/lib/roles";
import { sysAdminSignOut, updateSysAdminCredentialsAction } from "./actions";
import { SysAdminAccessTab, type CustomerAccessRow, type StaffAccessRow } from "./sysadmin-access-tab";

type Tab = "apps" | "access" | "backups" | "security";

type SysAdminData = {
  sysadmin: { username: string; usingDefaultPin: boolean; updatedAt?: string };
  app: {
    name: string;
    employee: { access: EmployeeAccessConfig };
    customer: { access: CustomerAccessConfig };
  };
  partyTypes: { value: string; label: string }[];
  backups: BackupOverview;
  staffList: StaffAccessRow[];
  customerList: CustomerAccessRow[];
};

const appModules: { group: string; items: { href: string; label: string; hint: string }[] }[] = [
  {
    group: "Core & Sales",
    items: [
      { href: "/", label: "Dashboard", hint: "Home calendar, today activity & approvals" },
      { href: "/sales", label: "Godown sales", hint: "Bills, approvals & exports" },
      { href: "/sales/lorries", label: "Lorry sales", hint: "Company lorry bills" },
      { href: "/sales/suspense", label: "Suspense loads", hint: "Unassigned lorry loads" },
      { href: "/orders", label: "Orders", hint: "Open orders & dispatch tracking" },
      { href: "/quotations", label: "Quotations", hint: "Quotes and PDF shares" },
    ],
  },
  {
    group: "Purchases, Stock & Money",
    items: [
      { href: "/purchases", label: "Godown purchases", hint: "Inward bills & damaged stock" },
      { href: "/purchases/lorries", label: "Lorry purchases", hint: "Mill lorry invoices" },
      { href: "/stock", label: "Stock", hint: "Godowns, damaged lines & transfers" },
      { href: "/money", label: "Receipts & payments", hint: "Money in and out" },
      { href: "/money/cash", label: "Staff cash", hint: "Cash in hand & handovers" },
      { href: "/money/expenses", label: "Expenses", hint: "Operating expenses" },
      { href: "/money/ageing", label: "Ageing & reminders", hint: "Overdue balances" },
      { href: "/money/banks", label: "Banks", hint: "Business bank accounts" },
    ],
  },
  {
    group: "Directory, Reports & Private",
    items: [
      { href: "/parties", label: "Parties", hint: "Customers, sub-dealers, suppliers & credit limits" },
      { href: "/people", label: "People", hint: "Staff, attendance, targets & salary" },
      { href: "/fleet/vehicles", label: "Vehicles", hint: "Own & rented commercial fleet" },
      { href: "/analytics", label: "Analytics", hint: "Live ERP insights, trends, stock & ageing" },
      { href: "/reports", label: "Reports", hint: "Daybook, GST, ledger & stock reports" },
      { href: "/personal", label: "Personal vault", hint: "Chits, rents, personal banks & notes" },
    ],
  },
  {
    group: "Settings & Master Controls",
    items: [
      { href: "/settings", label: "All settings", hint: "Complete settings menu" },
      { href: "/settings/users", label: "Users & roles", hint: "All staff & admins" },
      { href: "/settings/app", label: "App & sign-in pages", hint: "App name & showcase panels" },
      { href: "/settings/firm", label: "Firm details", hint: "Primary & secondary firms" },
      { href: "/settings/backups", label: "Backups", hint: "Database snapshots & JSON exports" },
      { href: "/settings/whatsapp", label: "WhatsApp Bot", hint: "Automated receipts & Telugu bot" },
    ],
  },
];

export function SysAdminConsole({ data }: { data: SysAdminData }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();

  const [tab, setTab] = useState<Tab>("apps");
  const [sysUsername, setSysUsername] = useState(data.sysadmin.username);
  const [usingDefaultPin, setUsingDefaultPin] = useState(data.sysadmin.usingDefaultPin);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [savingSecurity, startSaveSecurity] = useTransition();

  function handleUpdateSecurity(e: React.FormEvent) {
    e.preventDefault();
    startSaveSecurity(async () => {
      const res = await updateSysAdminCredentialsAction({
        currentPin,
        username: sysUsername,
        newPin: newPin || undefined,
        confirmPin: confirmPin || undefined,
      });
      if (!res.ok) {
        toast(res.problem, "error");
        return;
      }
      setSysUsername(res.username);
      setUsingDefaultPin(res.usingDefaultPin);
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      toast("Sys Admin credentials updated");
      router.refresh();
    });
  }

  return (
    <div className="min-h-dvh bg-[#f8fafc] px-4 py-6 md:px-8 md:py-8">
      <SignedInSync id="u-sysadmin" role="owner" />
      <div className="mx-auto max-w-[1080px] space-y-5">
        <header className="surface flex flex-wrap items-center justify-between gap-4 p-5 md:p-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone="accent">System Admin</Chip>
              <Chip>{data.app.name}</Chip>
              <span className="text-[12.5px] text-ink-tertiary">ID: {sysUsername}</span>
            </div>
            <h1 className="mt-2 text-[26px] font-semibold tracking-[-0.5px] text-ink">System Admin Console</h1>
            <p className="text-[13.5px] text-ink-secondary">
              Hidden administrative workspace with full access over every screen, sign-in access rule, and database backup.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-[14px] font-semibold text-white hover:bg-accent-hover"
            >
              <LayoutDashboard size={16} aria-hidden />
              Open full app
            </Link>
            <Button
              type="button"
              variant="outline"
              icon={LogOut}
              onClick={() => {
                forgetSignedIn();
                void sysAdminSignOut();
              }}
            >
              Sign out
            </Button>
          </div>
        </header>

        {usingDefaultPin && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/35 bg-warning-soft px-4 py-3 text-[13.5px] text-warning">
            <div className="flex items-center gap-2.5">
              <AlertTriangle size={18} className="shrink-0" aria-hidden />
              <span>Default 6-digit PIN (000000) is active. Set a unique 6-digit PIN in the Security tab.</span>
            </div>
            <button type="button" onClick={() => setTab("security")} className="font-semibold underline hover:no-underline">
              Change PIN
            </button>
          </div>
        )}

        <Segmented<Tab>
          label="Sys Admin sections"
          value={tab}
          onChange={setTab}
          className="w-full sm:w-auto"
          options={[
            { value: "apps", label: "Full app access" },
            { value: "access", label: "Sign-in & PINs" },
            { value: "backups", label: "Backups" },
            { value: "security", label: "Security" },
          ]}
        />

        {tab === "apps" && (
          <div className="grid gap-4 md:grid-cols-2">
            {appModules.map((group) => (
              <SectionCard key={group.group} title={group.group} icon={LayoutDashboard} iconTone="sky">
                <ul className="divide-y divide-hairline">
                  {group.items.map((item) => (
                    <li key={item.href}>
                      <Link href={item.href} className="flex items-center justify-between gap-3 py-2.5 text-ink hover:text-accent">
                        <div className="min-w-0">
                          <p className="text-[14.5px] font-medium">{item.label}</p>
                          <p className="truncate text-[12.5px] text-ink-secondary">{item.hint}</p>
                        </div>
                        <ArrowUpRight size={16} className="shrink-0 text-ink-tertiary" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </SectionCard>
            ))}
          </div>
        )}

        {tab === "access" && (
          <SysAdminAccessTab
            initialEmployeeAccess={data.app.employee.access}
            initialCustomerAccess={data.app.customer.access}
            initialStaff={data.staffList}
            initialCustomers={data.customerList}
            partyTypes={data.partyTypes}
          />
        )}

        {tab === "backups" && <BackupPanel initial={data.backups} />}

        {tab === "security" && (
          <SectionCard
            title="Sys Admin credentials"
            icon={LockKeyhole}
            iconTone="accent"
            action={<Chip tone={usingDefaultPin ? "warning" : "good"}>{usingDefaultPin ? "Default PIN (000000)" : "Custom 6-digit PIN"}</Chip>}
          >
            <form onSubmit={handleUpdateSecurity} className="max-w-md space-y-4">
              <Field label="Sys Admin ID" htmlFor={`${id}-sysuser`} hint="3 to 32 letters, digits, dots, underscores, or hyphens.">
                <input
                  id={`${id}-sysuser`}
                  className={inputClass}
                  value={sysUsername}
                  onChange={(e) => setSysUsername(e.target.value)}
                  maxLength={32}
                  required
                />
              </Field>
              <Field label="Current 6-digit PIN" htmlFor={`${id}-curpin`}>
                <input
                  id={`${id}-curpin`}
                  type="password"
                  inputMode="numeric"
                  maxLength={CODE_LENGTH}
                  required
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
                  className={`${inputClass} tracking-[0.28em] tabular-nums`}
                  placeholder="••••••"
                />
              </Field>
              <Field label="New 6-digit PIN (leave blank to keep current)" htmlFor={`${id}-newpin`}>
                <input
                  id={`${id}-newpin`}
                  type="password"
                  inputMode="numeric"
                  maxLength={CODE_LENGTH}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
                  className={`${inputClass} tracking-[0.28em] tabular-nums`}
                  placeholder="••••••"
                />
              </Field>
              <Field label="Confirm new 6-digit PIN" htmlFor={`${id}-confpin`}>
                <input
                  id={`${id}-confpin`}
                  type="password"
                  inputMode="numeric"
                  maxLength={CODE_LENGTH}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
                  className={`${inputClass} tracking-[0.28em] tabular-nums`}
                  placeholder="••••••"
                />
              </Field>
              <Button type="submit" icon={DatabaseBackup} loading={savingSecurity} disabled={currentPin.length !== CODE_LENGTH}>
                {savingSecurity ? "Updating…" : "Save credentials"}
              </Button>
            </form>
          </SectionCard>
        )}
      </div>
    </div>
  );
}
