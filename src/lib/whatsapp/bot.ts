import {
  getFirm,
  getGodowns,
  getOwnerName,
  getParties,
  getProducts,
  getReceipts,
  getSales,
  getSignInPeople,
  getStockBalances,
  getToday,
} from "@/lib/data";
import { formatINR } from "@/lib/format";
import { mobileOf } from "@/lib/mobile";
import { buildBotWelcomeMenu } from "./templates";
import type { WhatsAppConfig } from "./types";

export type BotResponse = {
  replyText: string;
  recipientMobile: string;
  recipientName: string;
};

/**
 * Intelligent Inbound WhatsApp Bot Message Processor.
 * Works with Meta WhatsApp Webhooks or direct chat simulator.
 */
export async function processInboundWhatsAppMessage(
  fromRaw: string,
  messageBody: string,
  config: WhatsAppConfig,
): Promise<BotResponse> {
  const cleanPhone = mobileOf(fromRaw);
  const text = messageBody.trim().toLowerCase();

  const [parties, people, firm, today] = await Promise.all([
    getParties(),
    getSignInPeople(),
    getFirm(),
    getToday(),
  ]);

  // Check if sender is registered staff/owner
  const staff = people.find((p) => mobileOf(p.mobile) === cleanPhone);
  const isStaff = Boolean(staff);

  // Check if sender is registered party/customer
  const party = parties.find((p) => p.mobile && mobileOf(p.mobile) === cleanPhone);

  const senderName = staff?.fullName || party?.name || "Customer";

  // 1. Staff Commands
  if (isStaff) {
    if (text.includes("today") || text.includes("summary") || text.includes("sales")) {
      const [sales, receipts] = await Promise.all([getSales(), getReceipts()]);
      const todaySales = sales
        .filter((s) => s.billDate === today)
        .reduce((sum, s) => sum + s.total, 0);
      const todayReceipts = receipts
        .filter((r) => r.date === today)
        .reduce((sum, r) => sum + r.amount, 0);

      return {
        recipientMobile: cleanPhone,
        recipientName: senderName,
        replyText: `📊 *Today's Live Report (${today})*
━━━━━━━━━━━━━━━━━━━
💰 *Sales Total:* ${formatINR(todaySales)}
💵 *Collections:* ${formatINR(todayReceipts)}
👤 *Requested by:* ${senderName} (${staff?.designation || staff?.role})

_${firm.name}_`,
      };
    }

    if (text.includes("stock") || text.includes("godown")) {
      const [balances, products] = await Promise.all([getStockBalances(), getProducts()]);
      const productMap = new Map(products.map((p) => [p.id, p]));

      const stockLines = balances.slice(0, 5).map((b) => {
        const p = productMap.get(b.productId);
        return `• *${p?.name ?? b.productId}:* ${b.qty} ${p?.unit ?? "bags"}`;
      });

      return {
        recipientMobile: cleanPhone,
        recipientName: senderName,
        replyText: `📦 *Live Godown Stock Highlights:*
━━━━━━━━━━━━━━━━━━━
${stockLines.join("\n")}

_Detailed godown report available on dashboard._`,
      };
    }

    if (text.includes("due") || text.includes("outstanding")) {
      const topDebtors = [...parties]
        .filter((p) => p.balance > 0)
        .sort((a, b) => b.balance - a.balance)
        .slice(0, 5);

      const debtorLines = topDebtors.map(
        (p, i) => `${i + 1}. *${p.name}*${p.place ? ` (${p.place})` : ""}: ${formatINR(p.balance)}`,
      );

      return {
        recipientMobile: cleanPhone,
        recipientName: senderName,
        replyText: `⚠️ *Top Outstanding Accounts:*
━━━━━━━━━━━━━━━━━━━
${debtorLines.join("\n")}

_Send reminders from Money › Ageing & Reminders screen._`,
      };
    }
  }

  // 2. Customer / General Commands
  // Greeting / Menu
  if (
    text === "hi" ||
    text === "hello" ||
    text === "start" ||
    text === "menu" ||
    text === "help" ||
    text.includes("నమస్కారం") ||
    text.includes("హలో")
  ) {
    return {
      recipientMobile: cleanPhone,
      recipientName: senderName,
      replyText: buildBotWelcomeMenu(senderName, firm, isStaff),
    };
  }

  // Option 1: Outstanding Balance
  if (text === "1" || text.includes("balance") || text.includes("due") || text.includes("బాకీ")) {
    if (party) {
      const balanceStatus =
        party.balance > 0
          ? `మీ ఖాతా బకాయి మొత్తం: *${formatINR(party.balance)}* (Pending Payment)`
          : party.balance === 0
            ? "మీ ఖాతాలో ఎలాంటి బకాయి లేదు. (No Pending Due - Thank you!)"
            : `మీ ఖాతాలో అడ్వాన్స్ క్రెడిట్ ఉంది: *${formatINR(Math.abs(party.balance))}* (Advance)`;

      return {
        recipientMobile: cleanPhone,
        recipientName: senderName,
        replyText: `📋 *Account Ledger Summary / ఖాతా వివరాలు*
━━━━━━━━━━━━━━━━━━━
*${firm.name}*

నమస్కారం *${party.name}* గారు,
${balanceStatus}

• *Customer ID:* ${party.id}
• *Location:* ${party.place || "-"}
${party.creditLimit ? `• *Credit Limit:* ${formatINR(party.creditLimit)}` : ""}

దయచేసి క్రింది UPI / బ్యాంక్ ఖాతాకు చెల్లించగలరు:
${config.upiId ? `📱 *UPI ID:* \`${config.upiId}\`` : ""}
${config.accountNo ? `🏦 *A/C:* \`${config.accountNo}\`${config.ifsc ? ` (${config.ifsc})` : ""}` : `📞 *${firm.phone}*`}

ధన్యవాదాలు! 🙏`,
      };
    }

    return {
      recipientMobile: cleanPhone,
      recipientName: senderName,
      replyText: `నమస్కారం! మీ ఫోన్ నంబర్ (+91 ${cleanPhone}) మా కస్టమర్ డైరెక్టరీలో నమోదు కాలేదు.
దయచేసి మీ పేరు మరియు విలేజ్ పేరు పంపండి, లేదా ఆఫీస్ నంబర్ కి సంప్రదించండి:
📞 *${firm.phone}*`,
    };
  }

  // Option 2: Payment Receipt Details
  if (text === "2" || text.includes("receipt") || text.includes("రసీదు") || text.includes("payment")) {
    if (party) {
      const receipts = await getReceipts();
      const lastReceipt = receipts
        .filter((r) => r.partyId === party.id)
        .sort((a, b) => b.date.localeCompare(a.date))[0];

      if (lastReceipt) {
        return {
          recipientMobile: cleanPhone,
          recipientName: senderName,
          replyText: `🧾 *Last Payment Received / చివరి రసీదు*
━━━━━━━━━━━━━━━━━━━
నమస్కారం *${party.name}* గారు,
మీ చివరి పేమెంట్ వివరాలు:

• *Receipt No:* #${lastReceipt.receiptNo}
• *Date:* ${lastReceipt.date}
• *Amount:* *${formatINR(lastReceipt.amount)}*
• *Mode:* ${lastReceipt.mode === "cash" ? "Cash / నగదు" : "Bank / బ్యాంక్"}
• *Current Remaining Balance:* *${formatINR(party.balance)}*

ఏవైనా ప్రశ్నలుంటే ఆఫీస్‌ను సంప్రదించండి:
📞 *${firm.phone}*`,
        };
      }

      return {
        recipientMobile: cleanPhone,
        recipientName: senderName,
        replyText: `నమస్కారం *${party.name}* గారు! మీ ఖాతాలో ఇటీవల ఎలాంటి రసీదులు లేవు.
ప్రస్తుత బాకీ: *${formatINR(party.balance)}*.`,
      };
    }

    return {
      recipientMobile: cleanPhone,
      recipientName: senderName,
      replyText: `రసీదు వివరాల కోసం దయచేసి మా ఆఫీస్‌ను సంప్రదించండి:
📞 *${firm.phone}*`,
    };
  }

  // Option 3: Bank & UPI details
  if (text === "3" || text.includes("bank") || text.includes("upi") || text.includes("qr") || text.includes("ఖాతా")) {
    const bankDetails = {
      bankName: config.bankName || "Ask us for the bank details",
      accountNo: config.accountNo || "-",
      ifsc: config.ifsc || "-",
      upiId: config.upiId || "-",
    };

    return {
      recipientMobile: cleanPhone,
      recipientName: senderName,
      replyText: `🏦 *Official Payment Bank Details / బ్యాంక్ ఖాతా*
━━━━━━━━━━━━━━━━━━━
*${firm.name}*${firm.address ? `
${firm.address}` : ""}

• *Account Name:* ${firm.name}
• *Bank Name:* ${bankDetails.bankName}
• *Account No:* \`${bankDetails.accountNo}\`
• *IFSC Code:* \`${bankDetails.ifsc}\`
• *UPI ID / GPay / PhonePe:* \`${bankDetails.upiId}\`

_చెల్లించిన తర్వాత స్క్రీన్‌షాట్ లేదా రసీదు మెమో నంబర్ ఇక్కడ పంపగలరు._
📞 *${firm.phone}*`,
    };
  }

  // Option 4: Cement & Steel Rates
  if (
    text === "4" ||
    text.includes("rate") ||
    text.includes("rates") ||
    text.includes("cement") ||
    text.includes("steel") ||
    text.includes("ధరలు")
  ) {
    // What we sell, from Settings › Products.
    const products = (await getProducts()).filter((p) => p.active);
    const listOf = (category: string) =>
      [...new Set(products.filter((p) => p.category === category).map((p) => [p.brand, p.variant].filter(Boolean).join(" ")))]
        .map((name) => `• ${name}`)
        .join("\n");
    const cement = listOf("cement");
    const steel = listOf("steel");
    return {
      recipientMobile: cleanPhone,
      recipientName: senderName,
      replyText: `🏗️ *What we sell / మా వద్ద లభించే సరుకు*
━━━━━━━━━━━━━━━━━━━
*${firm.name}*${firm.address ? `
${firm.address}` : ""}
${cement ? `
🔹 *CEMENT (సిమెంట్):*
${cement}
` : ""}${steel ? `
🔹 *STEEL (స్టీల్):*
${steel}
` : ""}
_For today's rates and lorry deliveries, call us. / నేటి ధరలు & లారీ డెలివరీల కోసం సంప్రదించండి:_
📞 *${firm.phone}*`,
    };
  }

  // Option 5: Contact
  if (text === "5" || text.includes("contact") || text.includes("owner") || text.includes("phone")) {
    const [owner, godowns] = await Promise.all([getOwnerName(), getGodowns()]);
    const ownGodowns = godowns.filter((g) => g.own).map((g) => [g.name, g.place].filter(Boolean).join(", "));
    return {
      recipientMobile: cleanPhone,
      recipientName: senderName,
      replyText: `📞 *Contact Us / మమ్మల్ని సంప్రదించండి*
━━━━━━━━━━━━━━━━━━━
*${firm.name}*${firm.address ? `
${firm.address}` : ""}
${owner ? `
• *Proprietor / యజమాని:* ${owner}` : ""}
  📱 *Mobile:* ${firm.phone}${ownGodowns.length ? `
• *Godowns / గోడౌన్లు:* ${ownGodowns.join("; ")}` : ""}${firm.gstin ? `
• *GSTIN:* ${firm.gstin}` : ""}`,
    };
  }

  // Default Fallback
  return {
    recipientMobile: cleanPhone,
    recipientName: senderName,
    replyText: `నమస్కారం! మీ సందేశం అందినది.
ఆప్షన్ల కొరకు *menu* లేదా *hi* అని టైప్ చేయండి.
లేదా నేరుగా సంప్రదించండి: 📞 *${firm.phone}*`,
  };
}
