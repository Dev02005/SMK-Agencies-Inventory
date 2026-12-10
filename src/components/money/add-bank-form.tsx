"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { createBusinessBankAction } from "@/app/(app)/money/bank-actions";
import { Button } from "@/components/ui/button";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { type LocalBankAccount } from "@/lib/bank-book";
import { BANK_CHOICES, detectBankByIfsc, IFSC_CODE_RE, OTHER_BANK_CHOICE } from "@/lib/bank-lines";

const typeLabels: Record<LocalBankAccount["type"], string> = { current: "current", savings: "savings", od: "OD / CC" };

/** A new business bank account saved to the database with firm, account no., IFSC, branch, and opening balance. */
export function AddBankForm({ firms }: { firms: { id: string; name: string }[] }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [firmId, setFirmId] = useState(firms[0]?.id ?? "");
  const [bank, setBank] = useState("");
  const [otherBank, setOtherBank] = useState("");
  const [type, setType] = useState<LocalBankAccount["type"]>("current");
  const [name, setName] = useState("");
  const [accountNo, setAccountNo] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [branch, setBranch] = useState("");
  const [opening, setOpening] = useState("");
  const [saving, setSaving] = useState(false);

  const bankName = bank === OTHER_BANK_CHOICE ? otherBank.trim() : bank;
  const defaultName = bankName
    ? [bankName.replace(/ (Bank|of India)$/i, ""), branch.trim() || typeLabels[type]].filter(Boolean).join(" · ")
    : "";
  const digits = accountNo.replace(/\s/g, "");
  const missing = !firmId
    ? "Choose the firm."
    : !bankName
      ? "Choose the bank."
      : !/^\d{6,20}$/.test(digits)
        ? "Enter the account number (6 to 20 digits)."
        : !IFSC_CODE_RE.test(ifsc)
          ? "Enter a valid 11-character IFSC (like HDFC0001012)."
          : opening && Number.isNaN(Number(opening))
            ? "Enter the opening balance as a number."
            : null;

  function chooseIfsc(value: string) {
    const code = value.toUpperCase().replace(/\s/g, "");
    setIfsc(code);
    if (bank) return;
    const detected = detectBankByIfsc(code);
    if (detected) setBank(detected);
  }

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const result = await createBusinessBankAction({
      firmId,
      bank: bankName,
      name: name.trim() || defaultName,
      accountNo: digits,
      ifsc,
      branch: branch.trim() || undefined,
      openingBalance: Number(opening) || 0,
    });
    setSaving(false);
    if (!result.ok) {
      toast(result.error, "error");
      return;
    }
    toast(`${result.name} added`);
    router.push(`/money/banks/${result.id}`);
    router.refresh();
  }

  return (
    <form
      className="surface space-y-4 p-5 md:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Field label="Firm" htmlFor={`${id}-firm`}>
        <Select
          id={`${id}-firm`}
          label="Firm"
          value={firmId}
          onChange={setFirmId}
          options={firms.map((f) => ({ value: f.id, label: f.name }))}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="IFSC code" htmlFor={`${id}-ifsc`} hint="Fills in the bank for you">
          <input id={`${id}-ifsc`} className={inputClass} placeholder="HDFC0001012" maxLength={11} autoCapitalize="characters" value={ifsc} onChange={(e) => chooseIfsc(e.target.value)} />
        </Field>
        <Field label="Bank" htmlFor={`${id}-bank`}>
          <Select id={`${id}-bank`} label="Bank" placeholder="Choose the bank" value={bank} onChange={setBank} options={BANK_CHOICES.map((b) => ({ value: b, label: b }))} searchable />
        </Field>
        {bank === OTHER_BANK_CHOICE && (
          <Field label="Bank name" htmlFor={`${id}-other`} className="sm:col-span-2">
            <input id={`${id}-other`} className={inputClass} value={otherBank} onChange={(e) => setOtherBank(e.target.value)} />
          </Field>
        )}
        <Field label="Account number" htmlFor={`${id}-no`}>
          <input id={`${id}-no`} className={inputClass} inputMode="numeric" autoComplete="off" value={accountNo} onChange={(e) => setAccountNo(e.target.value.replace(/[^\d\s]/g, ""))} />
        </Field>
        <Field label="Branch" htmlFor={`${id}-branch`}>
          <input id={`${id}-branch`} className={inputClass} placeholder="Srikakulam / Polaki" value={branch} onChange={(e) => setBranch(e.target.value)} />
        </Field>
      </div>

      <div>
        <p className="mb-1.5 text-[13px] text-ink-secondary" aria-hidden>
          Account type
        </p>
        <Segmented
          label="Account type"
          value={type}
          onChange={setType}
          options={[
            { value: "current", label: "Current" },
            { value: "savings", label: "Savings" },
            { value: "od", label: "OD / CC" },
          ]}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name in the app" htmlFor={`${id}-name`} hint="What staff see in lists">
          <input id={`${id}-name`} className={inputClass} placeholder={defaultName || "HDFC · Srikakulam"} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Opening balance" htmlFor={`${id}-opening`} hint={type === "od" ? "Use a minus sign for money drawn (e.g. −64,85,460)" : "Leave empty for zero"}>
          <AffixInput id={`${id}-opening`} prefix="₹" inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value.replace(/[^\d.-]/g, ""))} />
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline pt-4">
        {missing && <p className="mr-auto text-[13px] text-ink-secondary">{missing}</p>}
        <Button type="submit" disabled={Boolean(missing) || saving}>
          {saving ? "Saving…" : "Add bank"}
        </Button>
      </div>
    </form>
  );
}
