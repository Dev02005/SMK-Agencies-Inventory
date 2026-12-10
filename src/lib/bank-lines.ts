import type { PaymentMode } from "@/lib/data/types";
import { BANK_NAMES, bankFromIfsc } from "@/lib/statement-parser";

export const IFSC_CODE_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const OTHER_BANK_CHOICE = "Other bank";
export const BANK_CHOICES = ["APGB", ...BANK_NAMES, OTHER_BANK_CHOICE];

/** Detects the display bank name from an 11-character IFSC code (treating `UBIN0CG...` as APGB). */
export function detectBankByIfsc(ifsc: string): string | undefined {
  const code = ifsc.toUpperCase().replace(/\s/g, "");
  if (!IFSC_CODE_RE.test(code)) return undefined;
  return code.startsWith("UBIN0CG") ? "APGB" : bankFromIfsc(code);
}

/**
 * A line from a bank statement waiting to become a receipt (money in) or a payment (money out). The owner or the
 * office says who it is from (and which employee collected it); the owner then authorises it, which makes the
 * receipt or payment, or links it to one already entered by hand.
 */
export type BankLine = {
  id: string;
  /** The firm's bank account the statement is for. */
  accountId: string;
  date: string;
  /** Always positive; `direction` says which way. */
  amount: number;
  direction: "in" | "out";
  description: string;
  ref?: string;
  /** The statement's running balance after this line. */
  balance?: number;
  importedAt: string;
  importedBy: string;
  /** open: nobody has said who it is from yet. assigned: party (and collector) chosen, waiting for the owner. */
  status: "open" | "assigned" | "authorised" | "ignored";
  partyId?: string;
  /** The employee who collected it (money in). */
  collectedBy?: string;
  assignedBy?: string;
  authorisedBy?: string;
  /** The receipt or payment it became or was matched to. */
  receiptId?: string;
  paymentId?: string;
};

/** UPI, NEFT/RTGS/IMPS/transfer, cheque or cash, from the narration. */
export function modeFromNarration(text: string): PaymentMode {
  if (/\bUPI\b|@[a-z]{2,}/i.test(text)) return "upi";
  if (/\b(CHQ|CHEQUE|CLG|CLEARING|CTS)\b/i.test(text)) return "cheque";
  if (/\bCASH\b/i.test(text)) return "cash";
  return "neft";
}

/** 10-digit Indian mobile numbers written in a narration (UPI ids often carry one). */
export function mobilesIn(text: string): string[] {
  return [...new Set((text.match(/(?<!\d)[6-9]\d{9}(?!\d)/g) ?? []))];
}

const NOISE = new Set(
  "UPI NEFT RTGS IMPS DR CR FT TPT TRANSFER FROM TO BY PAYMENT PAYME PAYMEN PHONE PHONEPE PAYTM GPAY GOOGLE PAY INB NETBANK UTR NO REF CASH DEPOSIT SELF CHEQUE CHQ CLG MR MRS MS SRI SHRI THE LTD PVT LIMITED PRIVATE BANK OF INDIA AND KVB SBI APGB IFSC".split(" "),
);
// Bank codes and transfer words glued to the next word in narrations: "SBIN0000000", "KVBLR…", "UPIAB", "RTGSO".
const CODE_WORD = /^(SBIN|UBIN|HDFC|KVBL|UTIB|BARB|CNRB|ICIC|IDIB|PUNB|IOBA|KKBK|YESB|BKID|APBL|APGB|UPI|RTGS|NEFT|IMPS)/i;

/** The payer's or payee's words from a narration, without codes, numbers and bank words ("Ravi Kumar"). */
export function payerFromNarration(text: string): string {
  const words = text
    .replace(/[A-Z]{4}0[A-Z0-9]{6}/g, " ")
    .replace(/\S+@\S+/g, " ")
    .split(/[^A-Za-z&.]+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ""))
    .filter((w) => w.length >= 3 && !/^x+$/i.test(w) && !NOISE.has(w.toUpperCase()) && !CODE_WORD.test(w));
  return words
    .slice(0, 4)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

const NAME_NOISE = new Set("SRI SHRI M/S MS THE AND CO PVT LTD LIMITED ENTERPRISES ENTERPRISE TRADERS AGENCIES AGENCY STORES STORE CEMENT CEMENTS HARDWARE STEELS STEEL".split(" "));

/** The distinctive words of a party's name, for finding it in a narration. */
export function nameWords(name: string): string[] {
  return name
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter((w) => w.length >= 3 && !NAME_NOISE.has(w));
}

/**
 * The party a narration most likely means: one whose mobile number is in it, else the one with the most of its
 * name's words in it (all of them, at least one). Undefined when nothing fits.
 */
export function guessParty<P extends { id: string; name: string; mobile?: string }>(text: string, parties: P[]): P | undefined {
  const mobiles = mobilesIn(text);
  const byMobile = parties.find((p) => p.mobile && mobiles.includes(p.mobile.replace(/\D/g, "").slice(-10)));
  if (byMobile) return byMobile;
  const said = new Set(text.toUpperCase().split(/[^A-Z]+/));
  let best: { party: P; score: number } | undefined;
  for (const p of parties) {
    const words = nameWords(p.name);
    if (words.length === 0 || !words.every((w) => said.has(w))) continue;
    if (!best || words.length > best.score) best = { party: p, score: words.length };
  }
  return best?.party;
}

/** Identifies a bank account with bank/name, account number, IFSC, and optional firm. */
export function accountLabel(a: { bank: string; name?: string; accountNo: string; ifsc?: string; firmName?: string }) {
  const parts = [a.name || a.bank, a.accountNo, a.ifsc && `IFSC ${a.ifsc}`, a.firmName].filter(Boolean);
  return parts.join(" · ");
}
