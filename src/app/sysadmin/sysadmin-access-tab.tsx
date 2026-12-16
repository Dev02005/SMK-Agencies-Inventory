"use client";

import { KeyRound, RotateCcw, Search, ShieldCheck, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { inputClass } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { VoiceMicButton, useVoiceSupported } from "@/components/ui/voice-search";
import type { CustomerAccessConfig, EmployeeAccessConfig, StaffAccessRole } from "@/lib/app-name-defaults";
import { roleLabels } from "@/lib/labels";
import {
  resetCustomerPinBySysAdminAction,
  resetStaffCodeBySysAdminAction,
  saveSysAdminAccessAction,
} from "./actions";

export type StaffAccessRow = {
  id: string;
  name: string;
  designation: string;
  role: string;
  mobile: string;
  hasCustomCode: boolean;
};

export type CustomerAccessRow = {
  id: string;
  name: string;
  kind: string;
  mobile: string;
  hasCustomPin: boolean;
};

const roleItems: { role: StaffAccessRole; label: string; hint: string }[] = [
  { role: "office", label: "Office staff", hint: "Managers and office accounts" },
  { role: "field", label: "Field staff", hint: "Sales and collection staff" },
  { role: "godown", label: "Godown in-charges", hint: "Godown billing and stock" },
];

const toggleItem = (list: string[], id: string, include: boolean) =>
  include ? (list.includes(id) ? list : [...list, id]) : list.filter((x) => x !== id);

function SearchInputBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const voiceSupported = useVoiceSupported();
  return (
    <div className="relative w-full sm:w-56">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-tertiary" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`${inputClass} h-9 pl-9 text-[14px] ${voiceSupported ? "pr-9" : "pr-3"}`}
      />
      <VoiceMicButton onTranscript={onChange} className="absolute right-2 top-1/2 -translate-y-1/2" iconSize={14} />
    </div>
  );
}

/** Employee `/login` and Customer `/portal/login` access toggles + PIN/code resets for System Admin. */
export function SysAdminAccessTab({
  initialEmployeeAccess,
  initialCustomerAccess,
  initialStaff,
  initialCustomers,
  partyTypes,
}: {
  initialEmployeeAccess: EmployeeAccessConfig;
  initialCustomerAccess: CustomerAccessConfig;
  initialStaff: StaffAccessRow[];
  initialCustomers: CustomerAccessRow[];
  partyTypes: { value: string; label: string }[];
}) {
  const router = useRouter();
  const toast = useToast();

  const [empAccess, setEmpAccess] = useState<EmployeeAccessConfig>(initialEmployeeAccess);
  const [custAccess, setCustAccess] = useState<CustomerAccessConfig>(initialCustomerAccess);
  const [staff, setStaff] = useState(initialStaff);
  const [customers, setCustomers] = useState(initialCustomers);
  const [staffQuery, setStaffQuery] = useState("");
  const [custQuery, setCustQuery] = useState("");
  const [savingAccess, startSaveAccess] = useTransition();
  const [resettingKey, setResettingKey] = useState<string | null>(null);

  const kindName = (kind: string) => partyTypes.find((t) => t.value === kind)?.label ?? kind;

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

  return (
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
                {staff.length > 5 && <SearchInputBox value={staffQuery} onChange={setStaffQuery} placeholder="Search staff" />}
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
                {partyTypes.map((pt) => (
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
                {customers.length > 5 && <SearchInputBox value={custQuery} onChange={setCustQuery} placeholder="Search customer" />}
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
  );
}
