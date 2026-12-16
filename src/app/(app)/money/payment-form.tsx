"use client";

import { Camera } from "lucide-react";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { Select } from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { cn } from "@/lib/cn";
import type { Payment, PaymentMode, Receipt } from "@/lib/data/types";
import { formatBalance, formatINR } from "@/lib/format";
import { createPaymentAction, createReceiptAction, updatePaymentAction, updateReceiptAction } from "./actions";
import { SendReceiptModal } from "@/components/whatsapp/send-receipt-modal";

type PartyOption = { id: string; name: string; place?: string; balance: number; mobile?: string };
export type BankOption = { id: string; bank: string; name: string; accountNo: string; ifsc?: string; branch?: string; firmName?: string };

/**
 * Receipt (money in from a customer) or payment (money out to a company or lorry owner).
 * Same layout for both; records the bank account + IFSC when non-cash, collector, and paper memo number.
 */
export function PaymentForm({
  kind,
  parties,
  staff,
  banks = [],
  today,
  firm,
  initial,
  fixedMode,
}: {
  kind: "receipt" | "payment";
  parties: PartyOption[];
  staff: { id: string; name: string }[];
  banks?: BankOption[];
  today: string;
  /** For the receipt message sent on WhatsApp. */
  firm: { name: string; phone: string; address?: string };
  /** Editing a saved receipt or payment: the form starts with it and saves the changes (it keeps its number). */
  initial?: Receipt | Payment;
  /** A new entry made from the Cash or Bank list: that mode, with no switch on the form. */
  fixedMode?: "cash" | "bank";
}) {
  const id = useId();
  const toast = useToast();
  const [partyId, setPartyId] = useState(initial?.partyId ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  // Cash or bank only; an older UPI, cheque or NEFT entry opens as Bank.
  const [mode, setMode] = useState<PaymentMode>(initial ? (initial.mode === "cash" ? "cash" : "bank") : (fixedMode ?? "cash"));
  const [bankAccountId, setBankAccountId] = useState(initial?.bankAccountId ?? "");
  const [reference, setReference] = useState(initial?.reference ?? "");
  const [date, setDate] = useState(initial?.date ?? today);
  // Who had the cash: collected it (a receipt) or paid it out (a cash payment).
  const [collectedBy, setCollectedBy] = useState((initial && "collectedBy" in initial ? initial.collectedBy : initial && "paidBy" in initial ? initial.paidBy : undefined) ?? "");
  const [memo, setMemo] = useState(initial?.remarks ?? "");
  const [remarks, setRemarks] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const selectedBank = banks.find((b) => b.id === bankAccountId);

  const party = parties.find((p) => p.id === partyId);
  const value = parseFloat(amount) || 0;
  // A receipt reduces what the customer owes (Dr); a payment reduces what we owe the company (Cr).
  const after = party ? party.balance + (kind === "receipt" ? -value : value) : 0;
  const isReceipt = kind === "receipt";
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [savedReceiptForWhatsApp, setSavedReceiptForWhatsApp] = useState<{
    receiptNo: number;
    partyName: string;
    partyMobile?: string;
    amount: number;
    mode: string;
    date: string;
    balanceAfter: number;
    remarks?: string;
  } | null>(null);

  const missing = !party
    ? `Choose the party ${isReceipt ? "who paid" : "being paid"}.`
    : value <= 0
      ? "Enter the amount."
      : mode !== "cash" && !reference.trim()
        ? "Enter the UTR, cheque number or reference."
        : null;

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const selectedBankId = mode !== "cash" ? bankAccountId || undefined : undefined;
    if (initial) {
      const common = {
        partyId,
        date,
        amount: value,
        mode,
        bankAccountId: selectedBankId,
        reference: reference.trim() || undefined,
        remarks: memo.trim() || undefined,
      };
      const result = isReceipt
        ? await updateReceiptAction(initial.id, { ...common, collectedBy: collectedBy || undefined })
        : await updatePaymentAction(initial.id, { ...common, paidBy: mode === "cash" ? collectedBy || undefined : undefined });
      setSaving(false);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      toast(isReceipt ? "Receipt updated" : "Payment updated");
      router.push("/money");
      router.refresh();
      return;
    }
    if (isReceipt) {
      const result = await createReceiptAction({
        partyId,
        date,
        amount: value,
        mode,
        bankAccountId: selectedBankId,
        reference: reference.trim() || undefined,
        collectedBy: collectedBy || undefined,
        remarks: memo.trim() || undefined,
      });
      setSaving(false);
      if (!result.ok) {
        toast(result.error ?? "Failed to save receipt", "error");
        return;
      }
      toast(`Receipt #${result.receipt.receiptNo} recorded successfully`);
      setSavedReceiptForWhatsApp({
        receiptNo: result.receipt.receiptNo,
        partyName: party?.name ?? "Customer",
        partyMobile: party?.mobile,
        amount: value,
        mode,
        date,
        balanceAfter: after,
        remarks: memo.trim() || undefined,
      });
      return;
    } else {
      const result = await createPaymentAction({
        partyId,
        date,
        amount: value,
        mode,
        bankAccountId: selectedBankId,
        reference: reference.trim() || undefined,
        remarks: memo.trim() || undefined,
        paidBy: mode === "cash" ? collectedBy || undefined : undefined,
      });
      setSaving(false);
      if (!result.ok) {
        toast(result.error ?? "Failed to save payment", "error");
        return;
      }
      toast(`Payment #${result.payment.paymentNo} recorded successfully`);
    }
    router.push("/money");
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <section className="surface space-y-4 p-5">
        <Field label={isReceipt ? "Received from" : "Paid to"} htmlFor={`${id}-party`}>
          <Select
            id={`${id}-party`}
            label={isReceipt ? "Received from" : "Paid to"}
            placeholder="Choose a party"
            value={partyId}
            onChange={setPartyId}
            options={parties.map((p) => ({ value: p.id, label: p.name, hint: p.place }))}
          />
        </Field>
        {party && (
          <div className="flex justify-between rounded-2xl border border-hairline bg-card-subtle px-4 py-3 text-[13px]">
            <span className="text-ink-secondary">
              Balance now <span className="font-medium text-ink">{formatBalance(party.balance)}</span>
            </span>
            {value > 0 && (
              <span className="text-ink-secondary">
                After this <span className="font-medium text-ink">{formatBalance(after)}</span>
              </span>
            )}
          </div>
        )}
        <Field label="Amount" htmlFor={`${id}-amount`}>
          <AffixInput
            id={`${id}-amount`}
            prefix="₹"
            inputMode="decimal"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="h-16 text-[28px] font-semibold tracking-[-0.4px]"
          />
        </Field>
        {/* A new entry is cash or bank from the list it was made from; only an edit can move it between them. */}
        {!fixedMode && (
          <Segmented
            label="Payment mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: "cash", label: "Cash" },
              { value: "bank", label: "Bank" },
            ]}
          />
        )}
        {mode !== "cash" && (
          <>
            {banks.length > 0 && (
              <Field label={isReceipt ? "Bank account received into" : "Bank account paid from"} htmlFor={`${id}-bank`}>
                <Select
                  id={`${id}-bank`}
                  label={isReceipt ? "Bank account received into" : "Bank account paid from"}
                  placeholder="Choose bank account (optional)"
                  value={bankAccountId}
                  onChange={setBankAccountId}
                  options={[
                    { value: "", label: "Not specified" },
                    ...banks.map((b) => ({
                      value: b.id,
                      label: [b.bank, b.accountNo, b.ifsc && `IFSC ${b.ifsc}`].filter(Boolean).join(" · "),
                      hint: [b.firmName, b.branch].filter(Boolean).join(" · "),
                      keywords: `${b.ifsc ?? ""} ${b.accountNo} ${b.firmName ?? ""} ${b.name}`,
                    })),
                  ]}
                  searchable
                />
              </Field>
            )}
            {selectedBank && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-hairline bg-card-subtle px-4 py-2.5 text-[12.5px]">
                <span className="font-medium text-ink">
                  {selectedBank.bank} · A/c <span className="tabular-nums">{selectedBank.accountNo}</span>
                  {selectedBank.ifsc ? ` · IFSC ${selectedBank.ifsc}` : ""}
                </span>
                <span className="text-ink-secondary">
                  {[selectedBank.firmName, selectedBank.branch].filter(Boolean).join(" · ")}
                </span>
              </div>
            )}
            <Field label="UTR / cheque no." htmlFor={`${id}-ref`}>
              <input id={`${id}-ref`} className={inputClass} value={reference} onChange={(e) => setReference(e.target.value)} />
            </Field>
          </>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" htmlFor={`${id}-date`}>
            <DatePicker id={`${id}-date`} label="Date" value={date} onChange={setDate} />
          </Field>
          {(isReceipt || mode === "cash") && staff.length > 0 && (
            <Field label={isReceipt ? "Collected by" : "Paid by"} htmlFor={`${id}-by`}>
              <Select
                id={`${id}-by`}
                label={isReceipt ? "Collected by" : "Paid by"}
                value={collectedBy}
                onChange={setCollectedBy}
                options={[{ value: "", label: "At the office" }, ...staff.map((s) => ({ value: s.id, label: s.name }))]}
              />
            </Field>
          )}
        </div>
      </section>

      <section className="surface space-y-4 p-5">
        {isReceipt && (
          <Field label="Paper memo number" htmlFor={`${id}-memo`}>
            <input id={`${id}-memo`} className={inputClass} value={memo} onChange={(e) => setMemo(e.target.value)} />
          </Field>
        )}
        <Field label="Remarks" htmlFor={`${id}-remarks`}>
          <textarea id={`${id}-remarks`} rows={2} className={cn(inputClass, "h-auto py-3")} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
        </Field>
        <label
          htmlFor={`${id}-photo`}
          className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-divider px-4 py-3 text-[15px] text-ink-secondary hover:bg-card-subtle"
        >
          <Camera size={20} strokeWidth={1.75} className="text-accent" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{photo ?? `Add a photo of the slip or cheque (optional)`}</span>
          <input
            id={`${id}-photo`}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => setPhoto(e.target.files?.[0]?.name ?? null)}
          />
        </label>
      </section>

      <SubmitBar
        label={initial ? "Save changes" : isReceipt ? "Save receipt" : "Save payment"}
        disabled={Boolean(missing)}
        hint={missing}
        summary={{ label: "Amount", value: formatINR(value) }}
        onSubmit={save}
      />

      {savedReceiptForWhatsApp && (
        <SendReceiptModal
          receiptNo={savedReceiptForWhatsApp.receiptNo}
          partyName={savedReceiptForWhatsApp.partyName}
          partyMobile={savedReceiptForWhatsApp.partyMobile}
          amount={savedReceiptForWhatsApp.amount}
          mode={savedReceiptForWhatsApp.mode}
          date={savedReceiptForWhatsApp.date}
          balanceAfter={savedReceiptForWhatsApp.balanceAfter}
          remarks={savedReceiptForWhatsApp.remarks}
          firm={firm}
          onClose={() => {
            setSavedReceiptForWhatsApp(null);
            router.push("/money");
          }}
        />
      )}
    </form>
  );
}
