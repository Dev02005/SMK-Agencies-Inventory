import "server-only";
import { guessParty, modeFromNarration, type BankLine } from "@/lib/bank-lines";
import { getBankAccounts, getCurrentUser, getFirms, getParties, getToday } from "./index";
import { localPayments, localReceipts, saveLocalPayment, saveLocalReceipt } from "./local-data";
import { readRecord, saving, writeRecord } from "./store";

/**
 * Bank statement lines (Money › From the bank), one record: bank-lines.json. Imported from a statement PDF read on
 * the device; each becomes a receipt or payment once the owner authorises it.
 */
const FILE = "bank-lines.json";

function readLines(): BankLine[] {
  const doc = readRecord(FILE) as { lines?: unknown } | undefined;
  return (Array.isArray(doc?.lines) ? doc.lines : []).filter((l): l is BankLine => Boolean(l && typeof (l as BankLine).id === "string"));
}

function writeLines(lines: BankLine[]) {
  writeRecord(FILE, { about: "Bank statement lines waiting to become receipts and payments (Money › From the bank).", lines });
}

/** Same account, date, amount and way, and the same reference (or balance) when the statement prints one. */
const sameLine = (a: Pick<BankLine, "accountId" | "date" | "amount" | "direction" | "ref" | "balance">, b: typeof a) =>
  a.accountId === b.accountId &&
  a.date === b.date &&
  a.amount === b.amount &&
  a.direction === b.direction &&
  (a.ref && b.ref ? a.ref === b.ref : a.balance !== undefined && b.balance !== undefined ? a.balance === b.balance : true);

export type BankLineView = BankLine & {
  accountName: string;
  accountBank?: string;
  accountNo?: string;
  accountIfsc?: string;
  accountBranch?: string;
  firmId?: string;
  firmName?: string;
  partyName?: string;
  collectedByName?: string;
  /** Who the narration seems to mean, when nobody has been chosen yet. */
  suggestedPartyId?: string;
  /** A receipt or payment already entered by hand for the same amount within 3 days (and party, when chosen). */
  match?: { id: string; no: number; partyName: string; date: string };
};

const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

/** Lines not yet authorised or set aside, oldest first, with suggestions. Owner and office only. */
export async function getBankLines(): Promise<BankLineView[]> {
  await getToday();
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return [];
  const [accounts, firms, parties] = await Promise.all([getBankAccounts("business"), getFirms(), getParties()]);
  const firmById = new Map(firms.map((f) => [f.id, f.name]));
  const lines = readLines();
  const linked = new Set(lines.flatMap((l) => [l.receiptId, l.paymentId]).filter(Boolean));
  const nameOf = (id?: string) => parties.find((p) => p.id === id)?.name;
  const customers = parties.filter((p) => p.kind !== "company" && p.kind !== "lorry_owner");
  const suppliers = parties.filter((p) => p.kind === "company" || p.kind === "lorry_owner");
  return lines
    .filter((l) => l.status === "open" || l.status === "assigned")
    .map((l) => {
      const account = accounts.find((a) => a.id === l.accountId);
      const firmName = account?.firmId ? firmById.get(account.firmId) : undefined;
      const suggested = l.partyId ? undefined : guessParty(l.description, l.direction === "in" ? customers : suppliers);
      const partyId = l.partyId ?? suggested?.id;
      const pool = l.direction === "in" ? localReceipts() : localPayments();
      const hit = pool.find(
        (r) => !linked.has(r.id) && Math.abs(r.amount - l.amount) < 0.005 && daysApart(r.date, l.date) <= 3 && (!partyId || r.partyId === partyId),
      );
      return {
        ...l,
        accountName: account
          ? [account.name || account.bank, account.accountNo, account.ifsc && `IFSC ${account.ifsc}`].filter(Boolean).join(" · ")
          : "Bank account",
        accountBank: account?.bank,
        accountNo: account?.accountNo,
        accountIfsc: account?.ifsc,
        accountBranch: account?.branch,
        firmId: account?.firmId,
        firmName,
        partyName: nameOf(l.partyId),
        suggestedPartyId: suggested?.id,
        match: hit && {
          id: hit.id,
          no: "receiptNo" in hit ? hit.receiptNo : hit.paymentNo,
          partyName: nameOf(hit.partyId) ?? "",
          date: hit.date,
        },
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.amount - b.amount);
}

export type ImportRow = Pick<BankLine, "date" | "amount" | "direction" | "description" | "ref" | "balance">;

/** Adds a statement's rows to an account, leaving out ones already imported. Returns how many were added and skipped. */
export async function importBankLines(accountId: string, rows: ImportRow[]): Promise<{ added: number; skipped: number }> {
  const user = await getCurrentUser();
  const accounts = await getBankAccounts("business");
  if (!accounts.some((a) => a.id === accountId)) throw new Error("Choose one of the firm's bank accounts.");
  return saving(() => {
    const lines = readLines();
    const now = new Date().toISOString();
    let added = 0;
    rows.forEach((row, i) => {
      const line = { ...row, accountId };
      if (lines.some((l) => sameLine(l, line))) return;
      lines.unshift({
        id: `bl-${Date.now().toString(36)}-${i}`,
        ...line,
        importedAt: now,
        importedBy: user.id,
        status: "open",
      });
      added++;
    });
    if (added) writeLines(lines);
    return { added, skipped: rows.length - added };
  });
}

/** Says who a line is from (or to) and who collected it; the owner authorises it after. */
export async function assignBankLine(id: string, partyId: string, collectedBy: string | undefined) {
  const user = await getCurrentUser();
  const parties = await getParties();
  if (!parties.some((p) => p.id === partyId)) throw new Error("Choose the party.");
  return saving(() => {
    const lines = readLines();
    const line = lines.find((l) => l.id === id);
    if (!line) throw new Error("This bank line is no longer there. Reload the page.");
    if (line.status === "authorised") throw new Error("This bank line is already authorised.");
    Object.assign(line, { partyId, collectedBy: line.direction === "in" ? collectedBy || undefined : undefined, assignedBy: user.id, status: "assigned" as const });
    writeLines(lines);
    return line;
  });
}

/** Bank charges, transfers between our own accounts and the like: not a party's receipt or payment. */
export async function setBankLineIgnored(id: string, ignored: boolean) {
  return saving(() => {
    const lines = readLines();
    const line = lines.find((l) => l.id === id);
    if (!line) throw new Error("This bank line is no longer there. Reload the page.");
    if (line.status === "authorised") throw new Error("This bank line is already authorised.");
    line.status = ignored ? "ignored" : line.partyId ? "assigned" : "open";
    writeLines(lines);
    return line;
  });
}

/**
 * The owner's yes: the line becomes a receipt (money in) or payment (money out) for the chosen party, with the
 * bank's reference, or is linked to the one already entered by hand (`matchId`), so it is never counted twice.
 */
export async function authoriseBankLine(id: string, matchId?: string) {
  const user = await getCurrentUser();
  if (user.role !== "owner") throw new Error("Only the owner can authorise bank lines.");
  const [accounts, firms] = await Promise.all([getBankAccounts("business"), getFirms()]);
  const firmById = new Map(firms.map((f) => [f.id, f.name]));
  return saving(() => {
    const lines = readLines();
    const line = lines.find((l) => l.id === id);
    if (!line) throw new Error("This bank line is no longer there. Reload the page.");
    if (line.status === "authorised") return line;
    if (!line.partyId) throw new Error("Choose who it is from first.");
    const account = accounts.find((a) => a.id === line.accountId);
    const firmName = account?.firmId ? firmById.get(account.firmId) : undefined;
    const bankMeta = account
      ? {
          bankAccountId: account.id,
          bankName: account.bank,
          bankAccountNo: account.accountNo,
          bankIfsc: account.ifsc,
          bankBranch: account.branch,
          firmId: account.firmId,
          firmName,
        }
      : {};
    const remarks = account
      ? [
          `Authorised via ${account.bank}`,
          account.accountNo && `A/c ${account.accountNo}`,
          account.ifsc && `IFSC ${account.ifsc}`,
          firmName,
        ]
          .filter(Boolean)
          .join(" · ")
      : "Authorised from bank statement";
    const reference = line.ref || undefined;
    const mode = modeFromNarration(line.description);
    const linked = new Set(lines.flatMap((l) => [l.receiptId, l.paymentId]).filter(Boolean));
    if (line.direction === "in") {
      if (matchId) {
        const r = localReceipts().find((x) => x.id === matchId);
        if (!r || linked.has(r.id)) throw new Error("That receipt can't be linked. Reload the page.");
        saveLocalReceipt({
          ...r,
          ...bankMeta,
          remarks: r.remarks || remarks,
        });
        line.receiptId = r.id;
      } else {
        const receiptNo = localReceipts().reduce((max, r) => Math.max(max, r.receiptNo), 0) + 1;
        const receipt = saveLocalReceipt({
          id: `rec-${Date.now()}`,
          receiptNo,
          partyId: line.partyId,
          date: line.date,
          amount: line.amount,
          mode,
          reference,
          collectedBy: line.collectedBy,
          remarks,
          ...bankMeta,
        });
        line.receiptId = receipt.id;
      }
    } else if (matchId) {
      const p = localPayments().find((x) => x.id === matchId);
      if (!p || linked.has(p.id)) throw new Error("That payment can't be linked. Reload the page.");
      saveLocalPayment({
        ...p,
        ...bankMeta,
        remarks: p.remarks || remarks,
      });
      line.paymentId = p.id;
    } else {
      const paymentNo = localPayments().reduce((max, p) => Math.max(max, p.paymentNo), 0) + 1;
      const payment = saveLocalPayment({
        id: `pay-${Date.now()}`,
        paymentNo,
        partyId: line.partyId,
        date: line.date,
        amount: line.amount,
        mode,
        reference,
        remarks,
        ...bankMeta,
      });
      line.paymentId = payment.id;
    }
    line.status = "authorised";
    line.authorisedBy = user.id;
    writeLines(lines);
    return line;
  });
}
