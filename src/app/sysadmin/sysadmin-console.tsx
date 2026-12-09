"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  DatabaseBackup,
  KeyRound,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  RotateCcw,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import type { CustomerAccessConfig, EmployeeAccessConfig, StaffAccessRole } from "@/lib/app-name-defaults";
import type { BackupOverview } from "@/lib/data";
import { roleLabels } from "@/lib/labels";
import { CODE_LENGTH } from "@/lib/password-rules";
import { forgetSignedIn } from "@/lib/roles";
import {
  resetCustomerPinBySysAdminAction,
  resetStaffCodeBySysAdminAction,
  saveSysAdminAccessAction,
  sysAdminSignOut,
  updateSysAdminCredentialsAction,
} from "./actions";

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
  staffList: { id: string; name: string; designation: string; role: string; mobile: string; hasCustomCode: boolean }[];
  customerList: { id: string; name: string; kind: string; mobile: string; hasCustomPin: boolean }[];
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
      { href: "/people", label: "People", hint: "Staff, salary & tours" },
      { href: "/fleet", label: "Vehicles", hint: "Own & rented commercial fleet" },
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

const roleItems: { role: StaffAccessRole; label: string; hint: string }[] = [
  { role: "office", label: "Office staff", hint: "Managers and office accounts" },
  { role: "field", label: "Field staff", hint: "Sales and collection staff" },
  { role: "godown", label: "Godown in-charges", hint: "Godown billing and stock" },
];

function toggleItem(list: string[], id: string, include: boolean) {
  return include ? (list.includes(id) ? list : [...list, id]) : list.filter((x) => x !== id);
}

export function SysAdminConsole({ data }: { data: SysAdminData }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();

  const [tab, setTab] = useState<Tab>("apps");

  // Access & PIN resets state
  const [empAccess, setEmpAccess] = useState<EmployeeAccessConfig>(data.app.employee.access);
  const [custAccess, setCustAccess] = useState<CustomerAccessConfig>(data.app.customer.access);
  const [staff, setStaff] = useState(data.staffList);
  const [customers, setCustomers] = useState(data.customerList);
  const [staffQuery, setStaffQuery] = useState("");
  const [custQuery, setCustQuery] = useState("");
  const [savingAccess, startSaveAccess] = useTransition();
  const [resettingKey, setResettingKey] = useState<string | null>(null);

  // Sys Admin Security state
  const [sysUsername, setSysUsername] = useState(data.sysadmin.username);
  const [usingDefaultPin, setUsingDefaultPin] = useState(data.sysadmin.usingDefaultPin);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [savingSecurity, startSaveSecurity] = useTransition();

  const kindName = (kind: string) => data.partyTypes.find((t) => t.value === kind)?.label ?? kind;

  const filteredStaff = staff.filter((s) => {
    const q = staffQuery.trim().toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.designation.toLowerCase().includes(q) || s.mobile.includes(q);
  });

  const filteredCustomers = customers.filter((c) => {
    const q = custQuery.trim().toLowerCase();
    return !q || c.name.toLowerCase().includes(q) || c.mobile.includes(q);
  });

  function handleSaveAccess() {
    startSaveAccess(async () => {
      const res = await saveSysAdminAccessAction({ employeeAccess: empAccess, customerAccess: custAccess });
      if (!res.ok) {
        toast(res.problem, "error");
        return;
      }
      toast("Sign-in access rules saved");
      router.refresh();
    });
  }

  async function handleResetStaffCode(userId: string) {
    setResettingKey(`staff-${userId}`);
    try {
      const res = await resetStaffCodeBySysAdminAction(userId);
      if (!res.ok) {
        toast(res.problem, "error");
        return;
      }
      setStaff((prev) => prev.map((s) => (s.id === userId ? { ...s, hasCustomCode: false } : s)));
      toast("Staff code reset to 000000");
    } finally {
      setResettingKey(null);
    }
  }

  async function handleResetCustomerPin(partyId: string) {
    setResettingKey(`cust-${partyId}`);
    try {
      const res = await resetCustomerPinBySysAdminAction(partyId);
      if (!res.ok) {
        toast(res.problem, "error");
        return;
      }
      setCustomers((prev) => prev.map((c) => (c.id === partyId ? { ...c, hasCustomPin: false } : c)));
      toast("Customer PIN reset to their mobile number");
    } finally {
      setResettingKey(null);
    }
  }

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
            <button
              type="button"
              onClick={() => setTab("security")}
              className="font-semibold underline hover:no-underline"
            >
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
                      <Link
                        href={item.href}
                        className="flex items-center justify-between gap-3 py-2.5 text-ink hover:text-accent"
                      >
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
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hairline bg-card px-4 py-3">
              <p className="text-[13.5px] text-ink-secondary">
                Changes below control who can sign in on <code>/login</code> and <code>/portal/login</code>.
              </p>
              <Button type="button" loading={savingAccess} onClick={handleSaveAccess}>
                {savingAccess ? "Saving…" : "Save access rules"}
              </Button>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <SectionCard title="Employee sign-in access" icon={ShieldCheck} iconTone="accent" action={<Chip>/login</Chip>}>
                <div className="space-y-4">
                  <Switch
                    label='Show "Pick your name instead" directory'
                    hint="When off, staff enter their mobile number or login ID manually."
                    checked={empAccess.allowDirectory}
                    onChange={(checked) => setEmpAccess({ ...empAccess, allowDirectory: checked })}
                  />

                  <div className="border-t border-hairline pt-3">
                    <p className="mb-1 text-[13px] font-semibold text-ink-secondary">Access by role</p>
                    <div className="divide-y divide-hairline">
                      {roleItems.map((r) => (
                        <Switch
                          key={r.role}
                          label={r.label}
                          hint={r.hint}
                          checked={empAccess.allowedRoles.includes(r.role)}
                          onChange={(checked) =>
                            setEmpAccess({
                              ...empAccess,
                              allowedRoles: checked
                                ? [...new Set([...empAccess.allowedRoles, r.role])]
                                : empAccess.allowedRoles.filter((x) => x !== r.role),
                            })
                          }
                        />
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-hairline pt-3">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-ink-secondary">Staff sign-in &amp; codes</p>
                      {staff.length > 5 && (
                        <div className="relative w-full sm:w-52">
                          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-tertiary" aria-hidden />
                          <input
                            type="search"
                            value={staffQuery}
                            onChange={(e) => setStaffQuery(e.target.value)}
                            placeholder="Search staff"
                            aria-label="Search staff"
                            className={`${inputClass} h-9 pl-9 text-[14px]`}
                          />
                        </div>
                      )}
                    </div>
                    <ul className="max-h-80 divide-y divide-hairline overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:var(--divider)_transparent]">
                      {filteredStaff.map((s) => {
                        const isOwner = s.role === "owner";
                        const roleAllowed = isOwner || empAccess.allowedRoles.includes(s.role as StaffAccessRole);
                        const allowed = isOwner || (roleAllowed && !empAccess.blockedStaffIds.includes(s.id));
                        return (
                          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                            <div className="min-w-0 flex-1">
                              <p className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-ink">
                                <span className="truncate">{s.name}</span>
                                <Chip tone={isOwner ? "accent" : "neutral"} className="h-5 px-2 text-[11px]">
                                  {roleLabels[s.role as keyof typeof roleLabels] ?? s.role}
                                </Chip>
                              </p>
                              <p className="truncate text-[12px] text-ink-secondary">
                                +91 {s.mobile} · {s.hasCustomCode ? "Custom code" : "Default code (000000)"}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {s.hasCustomCode && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  icon={RotateCcw}
                                  loading={resettingKey === `staff-${s.id}`}
                                  onClick={() => handleResetStaffCode(s.id)}
                                >
                                  Reset code
                                </Button>
                              )}
                              {isOwner ? (
                                <Chip tone="good">Owner</Chip>
                              ) : (
                                <div className={!roleAllowed ? "pointer-events-none opacity-45" : undefined}>
                                  <Switch
                                    label=""
                                    aria-label={`Allow ${s.name} to sign in`}
                                    checked={allowed}
                                    onChange={(checked) =>
                                      setEmpAccess({
                                        ...empAccess,
                                        blockedStaffIds: toggleItem(empAccess.blockedStaffIds, s.id, !checked),
                                      })
                                    }
                                    className="w-auto py-0"
                                  />
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </SectionCard>

              <SectionCard title="Customer portal access" icon={Users} iconTone="good" action={<Chip>/portal/login</Chip>}>
                <div className="space-y-4">
                  <Switch
                    label="Allow customer portal sign-in"
                    checked={custAccess.enabled}
                    onChange={(checked) => setCustAccess({ ...custAccess, enabled: checked })}
                  />

                  <div className="border-t border-hairline pt-3">
                    <p className="mb-1 text-[13px] font-semibold text-ink-secondary">Access by party type</p>
                    <div className="divide-y divide-hairline">
                      {data.partyTypes.map((pt) => (
                        <Switch
                          key={pt.value}
                          label={pt.label}
                          checked={custAccess.enabled && !custAccess.blockedKinds.includes(pt.value)}
                          onChange={(checked) =>
                            setCustAccess({
                              ...custAccess,
                              blockedKinds: toggleItem(custAccess.blockedKinds, pt.value, !checked),
                            })
                          }
                          className={!custAccess.enabled ? "pointer-events-none opacity-45" : undefined}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-hairline pt-3">
                    <Switch
                      label="Ask customer to set a new 6-digit PIN on first sign-in"
                      hint="Default PIN is the customer's 10-digit mobile number."
                      checked={custAccess.requirePinChange}
                      onChange={(checked) => setCustAccess({ ...custAccess, requirePinChange: checked })}
                    />
                  </div>

                  <div className="border-t border-hairline pt-3">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-ink-secondary">Access &amp; PIN per customer</p>
                      {customers.length > 5 && (
                        <div className="relative w-full sm:w-52">
                          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-tertiary" aria-hidden />
                          <input
                            type="search"
                            value={custQuery}
                            onChange={(e) => setCustQuery(e.target.value)}
                            placeholder="Search customer"
                            aria-label="Search customer"
                            className={`${inputClass} h-9 pl-9 text-[14px]`}
                          />
                        </div>
                      )}
                    </div>
                    {customers.length === 0 ? (
                      <p className="text-[13px] text-ink-secondary">No customers with a 10-digit mobile number yet.</p>
                    ) : (
                      <ul className="max-h-80 divide-y divide-hairline overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:var(--divider)_transparent]">
                        {filteredCustomers.map((c) => {
                          const kindAllowed = custAccess.enabled && !custAccess.blockedKinds.includes(c.kind);
                          const allowed = kindAllowed && !custAccess.blockedPartyIds.includes(c.id);
                          return (
                            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                              <div className="min-w-0 flex-1">
                                <p className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-ink">
                                  <span className="truncate">{c.name}</span>
                                  <Chip className="h-5 px-2 text-[11px]">{kindName(c.kind)}</Chip>
                                </p>
                                <p className="text-[12px] tabular-nums text-ink-secondary">
                                  +91 {c.mobile} · {c.hasCustomPin ? "Custom PIN" : "Default PIN (phone)"}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                {c.hasCustomPin && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    icon={KeyRound}
                                    loading={resettingKey === `cust-${c.id}`}
                                    onClick={() => handleResetCustomerPin(c.id)}
                                  >
                                    Reset PIN
                                  </Button>
                                )}
                                <div className={!kindAllowed ? "pointer-events-none opacity-45" : undefined}>
                                  <Switch
                                    label=""
                                    aria-label={`Allow ${c.name} to sign in`}
                                    checked={allowed}
                                    onChange={(checked) =>
                                      setCustAccess({
                                        ...custAccess,
                                        blockedPartyIds: toggleItem(custAccess.blockedPartyIds, c.id, !checked),
                                      })
                                    }
                                    className="w-auto py-0"
                                  />
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              </SectionCard>
            </div>
          </div>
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
