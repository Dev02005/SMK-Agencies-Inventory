"use client";

import { AlertTriangle, CheckCircle2, FileUp, Landmark, Link2, Loader2, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { assignBankLineAction, authoriseBankLineAction, ignoreBankLineAction, importBankLinesAction } from "@/app/(app)/money/bank-actions";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { Segmented } from "@/components/ui/segmented";
import { Select, type SelectOption } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { accountLabel, payerFromNarration } from "@/lib/bank-lines";
import type { BankLineView } from "@/lib/data/bank-lines";
import { cn } from "@/lib/cn";
import { formatDate, formatINR, formatShortDate } from "@/lib/format";
import type { ParsedStatement } from "@/lib/statement-parser";
import { readStatement } from "@/lib/statement-pdf";

export type Account = { id: string; bank: string; name: string; accountNo: string; ifsc?: string; branch?: string; firmName?: string };
type Person = { id: string; name: string; hint?: string; mobile?: string };

const lastFour = (s: string) => s.replace(/\D/g, "").slice(-4);

/** The firm's account a statement is for: exact/last-4 account number (matching IFSC if both present), else single matching bank/IFSC. */
function findAccount(statement: ParsedStatement, accounts: Account[]) {
  const last = statement.accountNo ? lastFour(statement.accountNo) : "";
  const ifsc = statement.ifsc?.trim().toUpperCase();
  const byNumber = last.length === 4 ? accounts.filter((a) => lastFour(a.accountNo) === last) : [];
  if (byNumber.length === 1) return byNumber[0];
  if (byNumber.length > 1 && ifsc) {
    const withIfsc = byNumber.find((a) => a.ifsc?.toUpperCase() === ifsc);
    if (withIfsc) return withIfsc;
  }
  const byIfsc = ifsc ? accounts.filter((a) => a.ifsc?.toUpperCase() === ifsc) : [];
  if (byIfsc.length === 1) return byIfsc[0];
  const atBank = statement.bank ? accounts.filter((a) => a.bank.toLowerCase() === statement.bank!.toLowerCase()) : [];
  return atBank.length === 1 ? atBank[0] : undefined;
}

/**
 * Money › From the bank: lines imported from a bank's own page say who each is from and which employee
 * collected it. The owner authorises each line, which makes the receipt or payment.
 */
export function BankLinesPanel({
  lines,
  customers,
  suppliers,
  staff,
  isOwner,
}: {
  lines: BankLineView[];
  customers: Person[];
  suppliers: Person[];
  staff: Person[];
  isOwner: boolean;
}) {
  const [way, setWay] = useState<"in" | "out">("in");
  const [accountFilter, setAccountFilter] = useState<string>("all");
  const accountIdsInLines = [...new Set(lines.map((l) => l.accountId))];
  const byAccount = accountFilter === "all" ? lines : lines.filter((l) => l.accountId === accountFilter);
  const shown = byAccount.filter((l) => l.direction === way);
  const count = (d: "in" | "out") => byAccount.filter((l) => l.direction === d).length;
  const waiting = lines.filter((l) => l.status === "assigned").length;

  return (
    <section aria-labelledby="bank-lines-title" className="surface mb-5 p-5 md:p-6" data-no-guard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Landmark size={19} strokeWidth={1.9} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="bank-lines-title" className="text-[17px] font-semibold text-ink">
              From the bank
            </h2>
            <p className="text-[13px] text-ink-secondary">
              {lines.length === 0
                ? "Open a bank and import its statement: its money in and out then wait here to be assigned."
                : `${lines.length - waiting} to assign${waiting ? ` · ${waiting} waiting for ${isOwner ? "you" : "the owner"} to authorise` : ""}`}
            </p>
          </div>
        </div>
      </div>

      {lines.length > 0 && (
        <>
          {accountIdsInLines.length > 1 && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setAccountFilter("all")}
                className={cn(
                  "rounded-full border px-3 py-1 text-[12px] font-medium transition",
                  accountFilter === "all" ? "border-accent bg-accent text-white" : "border-hairline bg-card-subtle text-ink-secondary hover:text-ink",
                )}
              >
                All banks ({lines.length})
              </button>
              {accountIdsInLines.map((aid) => {
                const sample = lines.find((l) => l.accountId === aid);
                const label = sample
                  ? [sample.firmName, sample.accountBank ?? sample.accountName, sample.accountIfsc].filter(Boolean).join(" · ")
                  : aid;
                const n = lines.filter((l) => l.accountId === aid).length;
                return (
                  <button
                    key={aid}
                    type="button"
                    onClick={() => setAccountFilter(aid)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-[12px] font-medium transition",
                      accountFilter === aid ? "border-accent bg-accent text-white" : "border-hairline bg-card-subtle text-ink-secondary hover:text-ink",
                    )}
                  >
                    {label} ({n})
                  </button>
                );
              })}
            </div>
          )}
          <Segmented
            label="Money in or out"
            className="mt-4 max-w-sm"
            value={way}
            onChange={setWay}
            options={[
              { value: "in", label: `Money in (${count("in")})` },
              { value: "out", label: `Money out (${count("out")})` },
            ]}
          />
          {shown.length === 0 ? (
            <p className="mt-4 text-[14px] text-ink-secondary">Nothing {way === "in" ? "received" : "paid"} waits here.</p>
          ) : (
            <ul className="mt-4 divide-y divide-hairline rounded-2xl border border-hairline">
              {shown.map((l) => (
                <LineRow key={l.id} line={l} parties={way === "in" ? customers : suppliers} staff={staff} isOwner={isOwner} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function LineRow({ line, parties, staff, isOwner }: { line: BankLineView; parties: Person[]; staff: Person[]; isOwner: boolean }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [partyId, setPartyId] = useState(line.partyId ?? line.suggestedPartyId ?? "");
  const [collectedBy, setCollectedBy] = useState(line.collectedBy ?? "");
  const [pending, start] = useTransition();
  const changed = partyId !== (line.partyId ?? "") || (line.direction === "in" && collectedBy !== (line.collectedBy ?? ""));
  const payer = payerFromNarration(line.description);
  const options: SelectOption[] = parties.map((p) => ({ value: p.id, label: p.name, hint: p.hint, keywords: p.mobile }));

  const run = (work: () => Promise<{ ok: boolean; error?: string }>, done: string) =>
    start(async () => {
      const result = await work();
      if (!result.ok) {
        toast(result.error ?? "Couldn't save.", "error");
        return;
      }
      toast(done);
      router.refresh();
    });

  const save = () => assignBankLineAction(line.id, partyId, collectedBy || undefined);
  const authorise = (matchId?: string) =>
    run(async () => {
      if (changed || line.status === "open") {
        const assigned = await save();
        if (!assigned.ok) return assigned;
      }
      return authoriseBankLineAction(line.id, matchId);
    }, matchId ? "Linked to the receipt already entered." : line.direction === "in" ? "Authorised: the receipt is made." : "Authorised: the payment is made.");

  return (
    <li className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-start">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2">
          <span className={cn("text-[17px] font-semibold tabular-nums", line.direction === "in" ? "text-good" : "text-ink")}>
            {line.direction === "in" ? "+" : "−"} {formatINR(line.amount)}
          </span>
          {line.status === "open" && <Chip tone="danger">Not assigned</Chip>}
          {line.status === "assigned" && <Chip tone="warning">Waiting to authorise</Chip>}
        </p>
        <p className="mt-0.5 text-[14px] font-medium text-ink">{payer || "No name in the narration"}</p>
        <p className="line-clamp-2 text-[12px] text-ink-secondary" title={line.description}>
          {line.description}
        </p>
        <p className="text-[12px] text-ink-tertiary">
          {formatShortDate(line.date)}
          {line.ref ? ` · Ref ${line.ref}` : ""}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px]">
          <Chip tone="accent">
            {[line.accountBank ?? line.accountName, line.accountNo, line.accountIfsc && `IFSC ${line.accountIfsc}`].filter(Boolean).join(" · ")}
          </Chip>
          {line.firmName && <span className="font-medium text-ink-secondary">{line.firmName}</span>}
        </p>
      </div>

      <Field label={line.direction === "in" ? "Received from" : "Paid to"} htmlFor={`${id}-party`}>
        <Select
          id={`${id}-party`}
          size="sm"
          label={line.direction === "in" ? "Received from" : "Paid to"}
          placeholder={line.direction === "in" ? "Choose customer" : "Choose supplier"}
          value={partyId}
          onChange={setPartyId}
          options={options}
          searchable
        />
        {!line.partyId && line.suggestedPartyId && partyId === line.suggestedPartyId && <p className="mt-1 text-[12px] text-accent">Suggested from the narration</p>}
      </Field>

      {line.direction === "in" ? (
        <Field label="Collected by" htmlFor={`${id}-by`}>
          <Select
            id={`${id}-by`}
            size="sm"
            label="Collected by"
            placeholder="Nobody (paid straight in)"
            value={collectedBy}
            onChange={setCollectedBy}
            options={[{ value: "", label: "Nobody (paid straight in)" }, ...staff.map((s) => ({ value: s.id, label: s.name, hint: s.hint }))]}
            searchable
          />
        </Field>
      ) : (
        <div className="hidden lg:block" />
      )}

      <div className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-end lg:pt-6">
        {isOwner ? (
          <Button size="sm" disabled={!partyId || pending} onClick={() => authorise()}>
            {pending ? "Saving…" : "Authorise"}
          </Button>
        ) : (
          <Button size="sm" disabled={!partyId || pending || (!changed && line.status === "assigned")} onClick={() => run(save, "Saved. The owner authorises it next.")}>
            {pending ? "Saving…" : line.status === "assigned" && !changed ? "Saved" : "Save"}
          </Button>
        )}
        {isOwner && changed && partyId && (
          <button type="button" disabled={pending} onClick={() => run(save, "Saved without authorising.")} className="text-[13px] font-medium text-link hover:underline">
            Save only
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => ignoreBankLineAction(line.id, true), "Set aside: not a party payment.")}
          className="text-[13px] text-ink-secondary hover:text-ink hover:underline"
        >
          Not a party payment
        </button>
      </div>

      {line.match && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-warning-soft/70 px-3 py-2 text-[13px] text-ink lg:col-span-4">
          <Link2 size={15} strokeWidth={2} className="shrink-0 text-warning" aria-hidden />
          <span className="min-w-0 flex-1">
            Already entered by hand: {line.direction === "in" ? "receipt" : "payment"} #{line.match.no}, {line.match.partyName}, {formatShortDate(line.match.date)}. Link it instead of making a new one.
          </span>
          {isOwner && (
            <Button size="sm" variant="secondary" disabled={pending} onClick={() => authorise(line.match!.id)}>
              Link it
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

type Picked =
  | { step: "pick"; error?: string }
  | { step: "reading" }
  | { step: "password"; file: File; wrong: boolean }
  | { step: "preview"; statement: ParsedStatement; accountId: string };

const problems = {
  "no-text": "This PDF is a scanned picture with no text to read. Download the statement from net banking as a PDF instead.",
  "no-table": "No transactions table was found in this PDF.",
  "too-big": "This PDF has more than 80 pages. Download a shorter period.",
  unreadable: "This file could not be opened as a PDF.",
} as const;

/** Choose the PDF, open it (asking for its password if it has one), check the account, then add its lines. */
export function StatementPicker({ accounts, onDone }: { accounts: Account[]; onDone: () => void }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [state, setState] = useState<Picked>({ step: "pick" });
  const [password, setPassword] = useState("");
  const [pending, start] = useTransition();

  async function open(file: File, pwd?: string) {
    if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
      setState({ step: "pick", error: "Choose a PDF file." });
      return;
    }
    setState({ step: "reading" });
    const result = await readStatement(file, pwd);
    if (result.ok) {
      // Only one account to choose from (e.g. importing straight from that account's own page): use it.
      const accountId = findAccount(result.statement, accounts)?.id ?? (accounts.length === 1 ? accounts[0].id : "");
      setState({ step: "preview", statement: result.statement, accountId });
    }
    else if (result.reason === "password" || result.reason === "wrong-password") setState({ step: "password", file, wrong: result.reason === "wrong-password" });
    else setState({ step: "pick", error: problems[result.reason] });
  }

  function add() {
    if (state.step !== "preview" || !state.accountId) return;
    const rows = state.statement.rows
      .filter((r) => r.credit > 0 || r.debit > 0)
      .map((r) => ({
        date: r.date,
        amount: Math.round((r.credit > 0 ? r.credit : r.debit) * 100) / 100,
        direction: r.credit > 0 ? ("in" as const) : ("out" as const),
        description: r.description,
        ref: r.ref,
        balance: r.balance,
      }));
    start(async () => {
      const result = await importBankLinesAction(state.accountId, rows);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      toast(result.skipped ? `${result.added} lines added; ${result.skipped} were already here.` : `${result.added} lines added from the statement.`);
      onDone();
      router.refresh();
    });
  }

  return (
    <div className="mt-4 rounded-2xl border border-hairline bg-card-subtle p-4">
      {state.step === "pick" && (
        <>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-divider bg-card px-4 py-4 hover:border-accent/60 focus-within:ring-2 focus-within:ring-accent/30">
            <FileUp size={20} strokeWidth={1.9} className="shrink-0 text-accent" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium text-ink">Choose the statement PDF</span>
              <span className="block text-[13px] text-ink-secondary">SBI, HDFC, Union Bank, APGB, KVB and others. Read on this device.</span>
            </span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void open(file);
              }}
            />
          </label>
          {state.error && (
            <p role="alert" className="mt-2 flex items-start gap-2 text-[13px] text-danger">
              <AlertTriangle size={15} strokeWidth={2} className="mt-0.5 shrink-0" aria-hidden />
              {state.error}
            </p>
          )}
          <div className="mt-3 flex justify-end">
            <Button variant="plain" className="px-3" onClick={onDone}>
              Close
            </Button>
          </div>
        </>
      )}

      {state.step === "reading" && (
        <p role="status" className="flex items-center gap-3 py-4 text-[15px] text-ink-secondary">
          <Loader2 size={19} strokeWidth={2} className="animate-spin text-accent" aria-hidden />
          Reading the statement…
        </p>
      )}

      {state.step === "password" && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (password) void open(state.file, password);
          }}
        >
          <p className="flex items-start gap-2 text-[14px] text-ink">
            <Lock size={16} strokeWidth={2} className="mt-0.5 shrink-0 text-ink-secondary" aria-hidden />
            This statement is locked. Banks often use the customer ID or a date of birth.
          </p>
          <Field label="Statement password" htmlFor={`${id}-pwd`} error={state.wrong ? "That password didn't open it." : undefined}>
            <PasswordInput id={`${id}-pwd`} autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="plain" className="px-3" onClick={() => setState({ step: "pick" })}>
              Choose another file
            </Button>
            <Button type="submit" disabled={!password}>
              Open
            </Button>
          </div>
        </form>
      )}

      {state.step === "preview" && (
        <Preview
          statement={state.statement}
          accounts={accounts}
          accountId={state.accountId}
          setAccountId={(accountId) => setState({ ...state, accountId })}
          pending={pending}
          onAdd={add}
          onBack={() => setState({ step: "pick" })}
        />
      )}
    </div>
  );
}

function Preview({
  statement,
  accounts,
  accountId,
  setAccountId,
  pending,
  onAdd,
  onBack,
}: {
  statement: ParsedStatement;
  accounts: Account[];
  accountId: string;
  setAccountId: (id: string) => void;
  pending: boolean;
  onAdd: () => void;
  onBack: () => void;
}) {
  const id = useId();
  const rows = statement.rows;
  const ins = rows.filter((r) => r.credit > 0);
  const outs = rows.filter((r) => r.debit > 0);
  const flagged = rows.filter((r) => r.check === "mismatch").length;
  const detected = findAccount(statement, accounts);
  const chosen = accounts.find((a) => a.id === accountId);
  const otherNumber = Boolean(chosen && statement.accountNo && lastFour(statement.accountNo) !== lastFour(chosen.accountNo));

  return (
    <div className="space-y-4">
      <dl className="grid gap-3 text-[14px] sm:grid-cols-3">
        <div>
          <dt className="text-[12px] text-ink-secondary">Bank found</dt>
          <dd className="font-medium text-ink">{statement.bank ?? "Not printed on the statement"}</dd>
          <dd className="text-[13px] text-ink-secondary">
            {statement.accountNo ? `Account ending ${lastFour(statement.accountNo)}` : "Account no. not printed"}
            {statement.from && statement.to ? ` · ${formatDate(statement.from)} to ${formatDate(statement.to)}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-[12px] text-ink-secondary">Transactions</dt>
          <dd className="text-ink">
            {ins.length} in · {outs.length} out
          </dd>
          <dd className="text-[13px] text-ink-secondary">
            In {formatINR(ins.reduce((s, r) => s + r.credit, 0))} · out {formatINR(outs.reduce((s, r) => s + r.debit, 0))}
          </dd>
        </div>
        <div>
          <dt className="text-[12px] text-ink-secondary">Balance check</dt>
          {flagged ? (
            <dd className="flex items-center gap-1.5 text-warning">
              <AlertTriangle size={15} strokeWidth={2} aria-hidden /> {flagged} {flagged === 1 ? "row doesn't" : "rows don't"} add up
            </dd>
          ) : (
            <dd className="flex items-center gap-1.5 text-good">
              <CheckCircle2 size={15} strokeWidth={2} aria-hidden /> Every row adds up
            </dd>
          )}
        </div>
      </dl>

      {accounts.length === 1 ? (
        otherNumber && (
          <p role="alert" className="flex items-start gap-2 text-[13px] text-danger">
            <AlertTriangle size={15} strokeWidth={2} className="mt-0.5 shrink-0" aria-hidden />
            The statement&apos;s account number ends differently. Check this is the right statement for {accountLabel(chosen!)}.
          </p>
        )
      ) : (
        <Field
          label="Our bank account"
          htmlFor={`${id}-account`}
          hint={detected && detected.id === accountId ? "Found from the statement's account number." : undefined}
          error={otherNumber ? "The statement's account number ends differently. Check you chose the right account." : undefined}
          className="max-w-md"
        >
          <Select
            id={`${id}-account`}
            label="Our bank account"
            placeholder="Choose the account"
            value={accountId}
            onChange={setAccountId}
            options={accounts.map((a) => ({ value: a.id, label: accountLabel(a), hint: [a.firmName, a.bank, a.branch].filter(Boolean).join(" · ") }))}
            searchable
          />
        </Field>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-hairline pt-3">
        <Button variant="plain" className="mr-auto px-0" onClick={onBack}>
          Choose another file
        </Button>
        <Button disabled={!accountId || pending || rows.length === 0} onClick={onAdd}>
          {pending ? "Adding…" : `Add ${ins.length + outs.length} lines`}
        </Button>
      </div>
    </div>
  );
}
