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

/**
 * Builds payment receipt WhatsApp message (Bilingual Telugu & English).
 */
export function buildReceiptMessage(
  params: SendReceiptParams,
  firm: FirmLines,
): string {
  const modeLabel: Record<string, string> = {
    cash: "నగదు (Cash)",
    upi: "UPI / PhonePe / GPay",
    neft: "బ్యాంక్ బదిలీ (Bank Transfer / NEFT)",
    rtgs: "RTGS",
    cheque: "చెక్ (Cheque)",
  };

  const modeText = modeLabel[params.mode.toLowerCase()] ?? params.mode;
  const balanceText =
    params.balanceAfter > 0
      ? `${formatINR(params.balanceAfter)} (Pending / బాకీ)`
      : params.balanceAfter === 0
        ? "₹0 (Nil / ఖాతా క్లియర్)"
        : `${formatINR(Math.abs(params.balanceAfter))} (Advance / అడ్వాన్స్)`;

  return `🧾 *PAYMENT RECEIPT / చెల్లింపు రసీదు*
━━━━━━━━━━━━━━━━━━━
${firmHeader(firm)}

Dear *${params.partyName}*, we have received your payment. Thank you! 🙏
నమస్కారం *${params.partyName}* గారు, మీ నుండి చెల్లింపు అందినది. ధన్యవాదాలు!

• *Receipt No / రసీదు నం:* #${params.receiptNo}
• *Date / తేదీ:* ${params.date}
• *Amount Received / అందిన మొత్తం:* *${formatINR(params.amount)}*
• *Payment Mode / చెల్లింపు విధానం:* ${modeText}${params.remarks ? `\n• *Remarks / వివరాలు:* ${params.remarks}` : ""}
• *Remaining Balance / మిగిలిన బాకీ:* *${balanceText}*

For any questions, contact us. / ఏవైనా సందేహాలుంటే మమ్మల్ని సంప్రదించండి.${contactLine(firm)}
━━━━━━━━━━━━━━━━━━━`;
}

/**
 * Builds payment reminder WhatsApp message with bank details & UPI ID.
 */
export function buildReminderMessage(
  params: SendReminderParams,
  firm: FirmLines,
  bank: { bankName: string; accountNo: string; ifsc: string; upiId: string },
): string {
  const daysText =
    params.overdueDays && params.overdueDays > 0
      ? `\n• *Overdue / గడువు దాటి:* ${params.overdueDays} days / రోజులు`
      : "";

  // Only the payment details filled in under Settings › WhatsApp are shown.
  const payLines = [
    bank.bankName && `🏦 *Bank / బ్యాంక్:* ${bank.bankName}`,
    bank.accountNo && `🔢 *A/C No / ఖాతా నం:* \`${bank.accountNo}\``,
    bank.ifsc && `🏛️ *IFSC:* \`${bank.ifsc}\``,
    bank.upiId && `📱 *UPI ID:* \`${bank.upiId}\``,
  ].filter(Boolean);
  const payBlock = payLines.length
    ? `\n\nPlease pay to our bank account or UPI below.\nదయచేసి క్రింది మా బ్యాంక్ ఖాతా లేదా UPI ద్వారా చెల్లించగలరు:\n${payLines.join("\n")}`
    : "";

  return `🔔 *PAYMENT REMINDER / చెల్లింపు రిమైండర్*
━━━━━━━━━━━━━━━━━━━
${firmHeader(firm)}

Dear *${params.partyName}*, here are your account dues.
నమస్కారం *${params.partyName}* గారు, మీ ఖాతా బకాయి వివరాలు:

• *Total Outstanding / మొత్తం బకాయి:* *${formatINR(params.balance)}*${daysText}${payBlock}

_After paying, please send the receipt or a screenshot._
_చెల్లించిన తర్వాత దయచేసి రసీదు లేదా స్క్రీన్‌షాట్ పంపగలరు._

Contact / సంప్రదించండి:${contactLine(firm)}
━━━━━━━━━━━━━━━━━━━`;
}

/**
 * Builds sales invoice & dispatch dispatch message.
 */
export function buildInvoiceMessage(
  params: SendInvoiceParams,
  firm: FirmLines,
): string {
  const itemsText = params.items
    .map((item) => `  ▫️ ${item.name}: *${item.qty} ${item.unit}*`)
    .join("\n");

  const balanceText =
    params.balanceAfter !== undefined
      ? `\n• *Your balance / మీ బాకీ:* ${formatINR(params.balanceAfter)}`
      : "";

  return `📦 *SALE & DISPATCH / సరుకు డెలివరీ*
━━━━━━━━━━━━━━━━━━━
${firmHeader(firm)}

Dear *${params.partyName}*, here are your bill and goods details.
నమస్కారం *${params.partyName}* గారు, మీ బిల్లు & సరుకు వివరాలు:

• *Bill No / బిల్లు నం:* #${params.billNo}
• *Date / తేదీ:* ${params.date}
• *Items Loaded / లోడ్ చేసిన సరుకు:*
${itemsText}
• *Total Bill Amount / మొత్తం బిల్లు:* *${formatINR(params.total)}*${params.vehicleNo ? `\n• *Vehicle / వాహనం:* ${params.vehicleNo}` : ""}${balanceText}

Please check the goods when they arrive. / సరుకు అందిన వెంటనే పరిశీలించగలరు.${contactLine(firm)}
━━━━━━━━━━━━━━━━━━━`;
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
 * The message the owner sends a customer once their bill is approved (bilingual, like the other messages): the bill
 * no., items with rates, discount and charges, the total and, for credit customers, their balance with us.
 */
export function buildApprovedBillMessage(params: ApprovedBillMessageParams, firm: FirmLines): string {
  const items = params.items.map((i) => `  ▫️ ${i.name}: ${i.qty} @ ${formatINR(i.rate)} = ${formatINR(i.amount)}`).join("\n");
  const extras = [
    params.discount > 0 ? `• *Discount / డిస్కౌంట్:* −${formatINR(params.discount)}` : "",
    ...params.charges.filter((c) => c.amount > 0).map((c) => `• *${c.name}:* ${formatINR(c.amount)}`),
  ].filter(Boolean);
  const balance =
    params.balance === undefined
      ? ""
      : params.balance > 0
        ? `\n• *Your balance with us / మీ బాకీ:* ${formatINR(params.balance)}`
        : params.balance < 0
          ? `\n• *Advance with us / మీ అడ్వాన్స్:* ${formatINR(-params.balance)}`
          : "\n• *Your account / మీ ఖాతా:* clear / క్లియర్";

  return `✅ *BILL APPROVED / బిల్లు ఆమోదించబడింది*
━━━━━━━━━━━━━━━━━━━
${firmHeader(firm)}

Dear *${params.partyName}*, your bill is approved. Details below.
నమస్కారం *${params.partyName}* గారు, మీ బిల్లు ఆమోదించబడింది. వివరాలు:

• *Bill No / బిల్లు నం:* #${params.billNo}
• *Date / తేదీ:* ${params.date}
• *Items / సరుకులు:*
${items}${extras.length ? `\n${extras.join("\n")}` : ""}
• *Total Bill Amount / మొత్తం బిల్లు:* *${formatINR(params.total)}*${balance}

Thank you for your business. / మీ వ్యాపారానికి ధన్యవాదాలు! 🙏${contactLine(firm)}
━━━━━━━━━━━━━━━━━━━`;
}
