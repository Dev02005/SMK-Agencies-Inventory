import { formatINR } from "@/lib/format";
import type {
  SendDailySummaryParams,
  SendInvoiceParams,
  SendReceiptParams,
  SendReminderParams,
} from "./types";

type FirmLines = { name: string; phone: string; address?: string };

/** The firm's name and address as saved in Settings › Firms (nothing about the firm is written into these messages). */
const firmHeader = (firm: FirmLines) => `*${firm.name}*${firm.address ? `\n${firm.address}` : ""}`;
const contactLine = (firm: FirmLines) => (firm.phone ? `\n📞 *${firm.phone}*` : "");

const RULE = "━━━━━━━━━━━━━━━━━━━";

/** The whole message in English first, then the whole message in Telugu, never mixed line by line. */
const twoLanguages = (english: string, telugu: string) => `${english}\n${RULE}\n${telugu}\n${RULE}`;

/** Payment receipt: the English message, then the same in Telugu. */
export function buildReceiptMessage(
  params: SendReceiptParams,
  firm: FirmLines,
): string {
  const modeEn: Record<string, string> = { cash: "Cash", upi: "UPI / PhonePe / GPay", neft: "Bank transfer (NEFT)", rtgs: "RTGS", cheque: "Cheque" };
  const modeTe: Record<string, string> = { cash: "నగదు", upi: "UPI / PhonePe / GPay", neft: "బ్యాంక్ బదిలీ (NEFT)", rtgs: "RTGS", cheque: "చెక్" };
  const mode = params.mode.toLowerCase();
  const left = params.balanceAfter;
  const leftEn = left > 0 ? `${formatINR(left)} pending` : left === 0 ? "₹0, account clear" : `${formatINR(-left)} advance`;
  const leftTe = left > 0 ? `${formatINR(left)} బాకీ` : left === 0 ? "₹0, ఖాతా క్లియర్" : `${formatINR(-left)} అడ్వాన్స్`;

  const english = `🧾 *PAYMENT RECEIPT*
${RULE}
${firmHeader(firm)}

Dear *${params.partyName}*, we have received your payment. Thank you! 🙏

• *Receipt No:* #${params.receiptNo}
• *Date:* ${params.date}
• *Amount Received:* *${formatINR(params.amount)}*
• *Payment Mode:* ${modeEn[mode] ?? params.mode}${params.remarks ? `\n• *Remarks:* ${params.remarks}` : ""}
• *Remaining Balance:* *${leftEn}*

For any questions, contact us.${contactLine(firm)}`;

  const telugu = `🧾 *చెల్లింపు రసీదు*

నమస్కారం *${params.partyName}* గారు, మీ నుండి చెల్లింపు అందినది. ధన్యవాదాలు! 🙏

• *రసీదు నం:* #${params.receiptNo}
• *తేదీ:* ${params.date}
• *అందిన మొత్తం:* *${formatINR(params.amount)}*
• *చెల్లింపు విధానం:* ${modeTe[mode] ?? params.mode}${params.remarks ? `\n• *వివరాలు:* ${params.remarks}` : ""}
• *మిగిలిన బాకీ:* *${leftTe}*

ఏవైనా సందేహాలుంటే మమ్మల్ని సంప్రదించండి.`;

  return twoLanguages(english, telugu);
}

/**
 * Builds payment reminder WhatsApp message with bank details & UPI ID.
 */
export function buildReminderMessage(
  params: SendReminderParams,
  firm: FirmLines,
  bank: { bankName: string; accountNo: string; ifsc: string; upiId: string },
): string {
  const overdue = params.overdueDays && params.overdueDays > 0 ? params.overdueDays : 0;
  // Only the payment details filled in under Settings › WhatsApp are shown.
  const pay = (bankWord: string, acWord: string) =>
    [
      bank.bankName && `🏦 *${bankWord}:* ${bank.bankName}`,
      bank.accountNo && `🔢 *${acWord}:* \`${bank.accountNo}\``,
      bank.ifsc && `🏛️ *IFSC:* \`${bank.ifsc}\``,
      bank.upiId && `📱 *UPI ID:* \`${bank.upiId}\``,
    ].filter(Boolean);
  const payEn = pay("Bank", "A/C No");
  const payTe = pay("బ్యాంక్", "ఖాతా నం");

  const english = `🔔 *PAYMENT REMINDER*
${RULE}
${firmHeader(firm)}

Dear *${params.partyName}*, here are your account dues.

• *Total Outstanding:* *${formatINR(params.balance)}*${overdue ? `\n• *Overdue:* ${overdue} days` : ""}${payEn.length ? `\n\nPlease pay to our bank account or UPI below.\n${payEn.join("\n")}` : ""}

_After paying, please send the receipt or a screenshot._

Contact:${contactLine(firm)}`;

  const telugu = `🔔 *చెల్లింపు రిమైండర్*

నమస్కారం *${params.partyName}* గారు, మీ ఖాతా బకాయి వివరాలు:

• *మొత్తం బకాయి:* *${formatINR(params.balance)}*${overdue ? `\n• *గడువు దాటి:* ${overdue} రోజులు` : ""}${payTe.length ? `\n\nదయచేసి క్రింది మా బ్యాంక్ ఖాతా లేదా UPI ద్వారా చెల్లించగలరు:\n${payTe.join("\n")}` : ""}

_చెల్లించిన తర్వాత దయచేసి రసీదు లేదా స్క్రీన్‌షాట్ పంపగలరు._`;

  return twoLanguages(english, telugu);
}

/**
 * Builds sales invoice & dispatch dispatch message.
 */
export function buildInvoiceMessage(
  params: SendInvoiceParams,
  firm: FirmLines,
): string {
  const itemsText = params.items.map((item) => `  ▫️ ${item.name}: *${item.qty} ${item.unit}*`).join("\n");
  const hasBalance = params.balanceAfter !== undefined;

  const english = `📦 *SALE & DISPATCH*
${RULE}
${firmHeader(firm)}

Dear *${params.partyName}*, here are your bill and goods details.

• *Bill No:* #${params.billNo}
• *Date:* ${params.date}
• *Items Loaded:*
${itemsText}
• *Total Bill Amount:* *${formatINR(params.total)}*${params.vehicleNo ? `\n• *Vehicle:* ${params.vehicleNo}` : ""}${hasBalance ? `\n• *Your balance:* ${formatINR(params.balanceAfter!)}` : ""}

Please check the goods when they arrive.${contactLine(firm)}`;

  const telugu = `📦 *సరుకు డెలివరీ*

నమస్కారం *${params.partyName}* గారు, మీ బిల్లు & సరుకు వివరాలు:

• *బిల్లు నం:* #${params.billNo}
• *తేదీ:* ${params.date}
• *లోడ్ చేసిన సరుకు:*
${itemsText}
• *మొత్తం బిల్లు:* *${formatINR(params.total)}*${params.vehicleNo ? `\n• *వాహనం:* ${params.vehicleNo}` : ""}${hasBalance ? `\n• *మీ బాకీ:* ${formatINR(params.balanceAfter!)}` : ""}

సరుకు అందిన వెంటనే పరిశీలించగలరు.`;

  return twoLanguages(english, telugu);
}

/**
 * Builds the daily summary briefing for the owner.
 */
export function buildDailySummaryMessage(
  params: SendDailySummaryParams,
  firm: { name: string },
): string {
  return `📊 *DAILY BUSINESS SUMMARY · ${firm.name}*
━━━━━━━━━━━━━━━━━━━
📅 *Date:* ${params.date}

💰 *Today's Sales:* ${formatINR(params.totalSales)}
💵 *Collections / Receipts:* ${formatINR(params.totalReceipts)}
🚚 *Lorry Dispatches:* ${params.lorryCount} loads
⚠️ *Total Market Outstanding:* ${formatINR(params.overdueTotal)}

_Live report generated from SKA Management Suite._
━━━━━━━━━━━━━━━━━━━`;
}

/**
 * Builds interactive bot welcome menu for customers and staff.
 */
export function buildBotWelcomeMenu(
  userName: string,
  firm: { name: string; phone: string },
  isStaff: boolean,
): string {
  if (isStaff) {
    return `👋 *నమస్కారం ${userName} గారు! (Staff Portal)*
Welcome to *${firm.name}* Automated Assistant.

Staff Commands (Type any keyword):
• *today* - Today's sales, collections & lorry count
• *stock* - Live stock balances across our godowns
• *due* - High outstanding parties list
• *contact* - Firm & proprietor emergency numbers

Type *menu* at any time to return here.`;
  }

  return `🙏 *నమస్కారం ${userName} గారు!*
Welcome to *${firm.name}*.
సిమెంట్ & ఐరన్ వ్యాపారంలో మీ నమ్మకమైన భాగస్వామి.

దయచేసి క్రింది ఆప్షన్లలో ఒకదాన్ని ఎంచుకోండి (నంబర్ లేదా పదం టైప్ చేయండి):

1️⃣ *Balance* - మీ ఖాతా బాకీ వివరాలు
2️⃣ *Receipt* - చివరి పేమెంట్ రసీదు వివరాలు
3️⃣ *Bank* - పేమెంట్ బ్యాంక్ ఖాతా & UPI వివరాలు
4️⃣ *Rates* - నేటి సిమెంట్ & స్టీల్ రేట్లు
5️⃣ *Contact* - ఆఫీస్ / ప్రొప్రైటర్ సంప్రదింపు నంబర్లు

_Type 1, 2, 3, 4, or 5 to continue._`;
}

export type ApprovedBillMessageParams = {
  billNo: number | string;
  /** Already formatted for reading, like "7 Dec 2026". */
  date: string;
  partyName: string;
  items: { name: string; qty: string; rate: number; amount: number }[];
  discount: number;
  /** Transport, unloading and other charges on the bill, each with its name. */
  charges: { name: string; amount: number }[];
  total: number;
  /** What the customer owes us after this bill; left out for cash customers. */
  balance?: number;
};

/**
 * The message the owner sends a customer once their bill is approved (English, then the same in Telugu): the bill
 * no., items with rates, discount and charges, the total and, for credit customers, their balance with us.
 */
export function buildApprovedBillMessage(params: ApprovedBillMessageParams, firm: FirmLines): string {
  const items = params.items.map((i) => `  ▫️ ${i.name}: ${i.qty} @ ${formatINR(i.rate)} = ${formatINR(i.amount)}`).join("\n");
  const charges = params.charges.filter((c) => c.amount > 0).map((c) => `• *${c.name}:* ${formatINR(c.amount)}`);
  const extras = (discountWord: string) => [params.discount > 0 ? `• *${discountWord}:* −${formatINR(params.discount)}` : "", ...charges].filter(Boolean);
  const extrasEn = extras("Discount");
  const extrasTe = extras("డిస్కౌంట్");
  const b = params.balance;
  const balanceEn = b === undefined ? "" : b > 0 ? `\n• *Your balance with us:* ${formatINR(b)}` : b < 0 ? `\n• *Advance with us:* ${formatINR(-b)}` : "\n• *Your account:* clear";
  const balanceTe = b === undefined ? "" : b > 0 ? `\n• *మీ బాకీ:* ${formatINR(b)}` : b < 0 ? `\n• *మీ అడ్వాన్స్:* ${formatINR(-b)}` : "\n• *మీ ఖాతా:* క్లియర్";

  const english = `✅ *BILL APPROVED*
${RULE}
${firmHeader(firm)}

Dear *${params.partyName}*, your bill is approved. Details below.

• *Bill No:* #${params.billNo}
• *Date:* ${params.date}
• *Items:*
${items}${extrasEn.length ? `\n${extrasEn.join("\n")}` : ""}
• *Total Bill Amount:* *${formatINR(params.total)}*${balanceEn}

Thank you for your business. 🙏${contactLine(firm)}`;

  const telugu = `✅ *బిల్లు ఆమోదించబడింది*

నమస్కారం *${params.partyName}* గారు, మీ బిల్లు ఆమోదించబడింది. వివరాలు:

• *బిల్లు నం:* #${params.billNo}
• *తేదీ:* ${params.date}
• *సరుకులు:*
${items}${extrasTe.length ? `\n${extrasTe.join("\n")}` : ""}
• *మొత్తం బిల్లు:* *${formatINR(params.total)}*${balanceTe}

మీ వ్యాపారానికి ధన్యవాదాలు! 🙏`;

  return twoLanguages(english, telugu);
}
