"use client";

import { FileUp, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useSyncExternalStore } from "react";
import { deleteBusinessBankAction, updateBusinessBankAction } from "@/app/(app)/money/bank-actions";
import { ListSkeleton } from "@/components/ui/blocks";
import { Button, ButtonLink, IconButton } from "@/components/ui/button";
import { DataTools } from "@/components/ui/data-tools";
import { useDateFilter } from "@/components/ui/date-filter";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { maskAccountNo, useBankBook } from "@/lib/bank-book";
import { BANK_CHOICES, detectBankByIfsc, IFSC_CODE_RE, OTHER_BANK_CHOICE } from "@/lib/bank-lines";
import type { BankAccount, BankEntry } from "@/lib/data/types";
import { inDateFilter } from "@/lib/date-filter";
import type { TableData } from "@/lib/export/table";
import { formatINR } from "@/lib/format";
import { BankEntryForm } from "./bank-entry-form";
import { StatementPicker } from "./bank-lines-panel";
import { BankEntriesTable } from "./bank-views";
import { StatementImport } from "./statement-import";

const noop = () => () => {};

/**
 * One bank account: its transactions with a running balance, plus Edit bank, Add entry and Import statement. Entries saved
 * on this device (by hand or from a statement) are merged in by date; banks added on this device work the same way.
 */
export function BankAccountView({
  accountId,
  account: saved,
  entries: savedEntries,
  firms = [],
}: {
  accountId: string;
  account?: BankAccount;
  entries: BankEntry[];
  firms?: { id: string; name: string }[];
}) {
  const book = useBankBook();
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const [panel, setPanel] = useState<"entry" | "import" | "edit" | null>(null);
  const dates = useDateFilter();
  const importHeadingId = useId();

  const local = book.accounts.find((a) => a.id === accountId);
  const account: BankAccount | undefined =
    saved ?? (local && { id: local.id, bank: local.bank, name: local.name, accountNo: local.accountNo, scope: "business", openingBalance: local.openingBalance });

  if (!account) {
    if (!ready) return <ListSkeleton rows={6} />;
    return (
      <EmptyState icon={FileUp} title="This bank isn't on this device" action={<ButtonLink href="/money/banks/add">Add bank</ButtonLink>}>
        Banks added before the database is connected are kept on the device they were added on.
      </EmptyState>
    );
  }

  const deviceEntries: BankEntry[] = book.entries
    .filter((e) => e.accountId === accountId)
    .map((e) => ({ id: e.id, accountId, date: e.date, amount: e.amount, description: e.description, ref: e.ref, source: e.source }));
  // Oldest first, for the running balance and shown that way too (saved entries before device entries on the same day).
  const ordered = [...savedEntries, ...deviceEntries]
    .map((e, order) => ({ e, order }))
    .sort((a, b) => a.e.date.localeCompare(b.e.date) || a.order - b.order)
    .map(({ e }) => e);
  const rows = ordered.reduce<(BankEntry & { balance: number })[]>(
    (out, e) => [...out, { ...e, balance: (out.at(-1)?.balance ?? account.openingBalance) + e.amount }],
    [],
  );
  const balance = rows.at(-1)?.balance ?? account.openingBalance;
  const firmName = account.firmId ? firms.find((f) => f.id === account.firmId)?.name : undefined;

  return (
    <>
      <PageHeader
        title={account.name}
        subtitle={[
          firmName,
          account.bank,
          account.ifsc ? account.accountNo : maskAccountNo(account.accountNo),
          account.ifsc && `IFSC ${account.ifsc}`,
          account.branch && `${account.branch} branch`,
          `balance ${formatINR(balance)}`,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            {saved && firms.length > 0 && (
              <IconButton label="Edit bank details" onClick={() => setPanel(panel === "edit" ? null : "edit")} aria-expanded={panel === "edit"}>
                <Pencil size={18} strokeWidth={1.9} aria-hidden />
              </IconButton>
            )}
            <IconButton label="Import statement" onClick={() => setPanel(panel === "import" ? null : "import")} aria-expanded={panel === "import"}>
              <FileUp size={19} strokeWidth={1.9} aria-hidden />
            </IconButton>
            <IconButton label="Add entry" variant="primary" onClick={() => setPanel(panel === "entry" ? null : "entry")} aria-expanded={panel === "entry"}>
              <Plus size={20} strokeWidth={2} aria-hidden />
            </IconButton>
          </>
        }
      />

      {panel === "edit" && saved && firms.length > 0 && (
        <EditBankPanel account={saved} firms={firms} onClose={() => setPanel(null)} />
      )}
      {panel === "entry" && (
        <section aria-label="Add entry" className="surface mb-5 p-5 md:p-6">
          <h2 className="mb-4 text-[17px] font-semibold tracking-[-0.3px] text-ink">Add entry to {account.name}</h2>
          <BankEntryForm accounts={[{ id: account.id, name: account.name }]} accountId={account.id} onDone={() => setPanel(null)} />
        </section>
      )}
      {panel === "import" &&
        (saved ? (
          <section aria-labelledby={`${importHeadingId}-title`} className="surface mb-5 p-5 md:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id={`${importHeadingId}-title`} className="text-[17px] font-semibold tracking-[-0.3px] text-ink">
                  Import a bank statement
                </h2>
                <p className="text-[13px] text-ink-secondary">
                  The PDF is read on this device. Its money in and out go to the Banks page to be assigned to who paid or was paid, then the owner authorises each one.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPanel(null)}
                aria-label="Close import"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-hairline text-ink-secondary"
              >
                <X size={16} strokeWidth={2} aria-hidden />
              </button>
            </div>
            <StatementPicker
              accounts={[{ id: saved.id, bank: saved.bank, name: saved.name, accountNo: saved.accountNo, ifsc: saved.ifsc, branch: saved.branch, firmName }]}
              onDone={() => setPanel(null)}
            />
          </section>
        ) : (
          <StatementImport account={account} existing={rows.map((r) => ({ date: r.date, amount: r.amount }))} onClose={() => setPanel(null)} />
        ))}

      {(() => {
        const dated = rows.filter((r) => inDateFilter(r.date, dates));
        const exportTable: TableData = {
          columns: [{ label: "Date", kind: "date" }, { label: "Entry" }, { label: "In", kind: "inr" }, { label: "Out", kind: "inr" }, { label: "Balance", kind: "inr" }],
          rows: dated.map((e) => [e.date, [e.description, e.ref && `Ref ${e.ref}`].filter(Boolean).join(" · "), e.amount > 0 ? e.amount : undefined, e.amount < 0 ? -e.amount : undefined, e.balance]),
        };
        return (
          <>
            <DataTools title={account.name} className="mb-4" exportTables={[exportTable]} />
            <BankEntriesTable entries={[...dated].reverse()} />
          </>
        );
      })()}
      {deviceEntries.length > 0 && (
        <p className="mt-3 px-1 text-[13px] text-ink-secondary">
          {deviceEntries.length} {deviceEntries.length === 1 ? "entry is" : "entries are"} saved on this device and move to the database once it is connected.
        </p>
      )}
    </>
  );
}

function EditBankPanel({ account, firms, onClose }: { account: BankAccount; firms: { id: string; name: string }[]; onClose: () => void }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const isListed = BANK_CHOICES.includes(account.bank);
  const [firmId, setFirmId] = useState(account.firmId ?? firms[0]?.id ?? "");
  const [bank, setBank] = useState(isListed ? account.bank : OTHER_BANK_CHOICE);
  const [otherBank, setOtherBank] = useState(isListed ? "" : account.bank);
  const [name, setName] = useState(account.name);
  const [accountNo, setAccountNo] = useState(account.accountNo);
  const [ifsc, setIfsc] = useState(account.ifsc ?? "");
  const [branch, setBranch] = useState(account.branch ?? "");
  const [opening, setOpening] = useState(String(account.openingBalance ?? 0));
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const bankName = bank === OTHER_BANK_CHOICE ? otherBank.trim() : bank;
  const digits = accountNo.replace(/\s/g, "");
  const problem = !firmId
    ? "Choose the firm."
    : !bankName
      ? "Choose the bank."
      : !/^\d{6,20}$/.test(digits)
        ? "Enter the account number (6 to 20 digits)."
        : !IFSC_CODE_RE.test(ifsc)
          ? "Enter a valid 11-character IFSC."
          : opening && Number.isNaN(Number(opening))
            ? "Enter a valid opening balance."
            : null;

  function chooseIfsc(value: string) {
    const code = value.toUpperCase().replace(/\s/g, "");
    setIfsc(code);
    const detected = detectBankByIfsc(code);
    if (detected) setBank(detected);
  }

  async function save() {
    if (problem || saving) return;
    setSaving(true);
    const res = await updateBusinessBankAction(account.id, {
      firmId,
      bank: bankName,
      name: name.trim(),
      accountNo: digits,
      ifsc,
      branch: branch.trim() || undefined,
      openingBalance: Number(opening) || 0,
    });
    setSaving(false);
    if (!res.ok) {
      toast(res.error, "error");
      return;
    }
    toast(`${res.name} updated`);
    onClose();
    router.refresh();
  }

  async function remove() {
    setSaving(true);
    const res = await deleteBusinessBankAction(account.id);
    setSaving(false);
    if (!res.ok) {
      toast(res.error, "error");
      setConfirmDelete(false);
      return;
    }
    toast("Bank account removed");
    router.push("/money?view=bank");
    router.refresh();
  }

  return (
    <section aria-label="Edit bank account" className="surface mb-5 space-y-4 p-5 md:p-6">
      <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">Edit bank details</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Firm" htmlFor={`${id}-firm`}>
          <Select id={`${id}-firm`} label="Firm" value={firmId} onChange={setFirmId} options={firms.map((f) => ({ value: f.id, label: f.name }))} />
        </Field>
        <Field label="IFSC code" htmlFor={`${id}-ifsc`}>
          <input id={`${id}-ifsc`} className={inputClass} maxLength={11} autoCapitalize="characters" value={ifsc} onChange={(e) => chooseIfsc(e.target.value)} />
        </Field>
        <Field label="Bank" htmlFor={`${id}-bank`}>
          <Select id={`${id}-bank`} label="Bank" value={bank} onChange={setBank} options={BANK_CHOICES.map((b) => ({ value: b, label: b }))} searchable />
        </Field>
        {bank === OTHER_BANK_CHOICE && (
          <Field label="Bank name" htmlFor={`${id}-other`}>
            <input id={`${id}-other`} className={inputClass} value={otherBank} onChange={(e) => setOtherBank(e.target.value)} />
          </Field>
        )}
        <Field label="Account number" htmlFor={`${id}-no`}>
          <input id={`${id}-no`} className={inputClass} inputMode="numeric" value={accountNo} onChange={(e) => setAccountNo(e.target.value.replace(/[^\d\s]/g, ""))} />
        </Field>
        <Field label="Branch" htmlFor={`${id}-branch`}>
          <input id={`${id}-branch`} className={inputClass} value={branch} onChange={(e) => setBranch(e.target.value)} />
        </Field>
        <Field label="Name in the app" htmlFor={`${id}-name`}>
          <input id={`${id}-name`} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Opening balance" htmlFor={`${id}-opening`}>
          <AffixInput id={`${id}-opening`} prefix="₹" inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value.replace(/[^\d.-]/g, ""))} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3">
        <Button type="button" variant="secondary" icon={Trash2} disabled={saving} onClick={() => setConfirmDelete(true)} className="text-danger">
          Delete bank
        </Button>
        <div className="flex items-center gap-2">
          <Button type="button" variant="plain" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={Boolean(problem) || saving} onClick={save}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>
      {problem && <p className="text-[13px] text-warning">{problem}</p>}
      <ConfirmDialog
        open={confirmDelete}
        title={`Remove ${account.name}?`}
        text="This removes the bank account if no receipts, payments, or expenses are linked to it."
        keepLabel="Keep bank"
        confirmLabel="Remove"
        onConfirm={remove}
        onClose={() => setConfirmDelete(false)}
      />
    </section>
  );
}
