"use server";

import { getCustomerAccount, getCustomerOrders, getCustomerQuotations } from "@/lib/data";
import { getOptionalCustomerSession } from "@/lib/auth";
import { formatDate, formatINR } from "@/lib/format";
import type { AccountTopic, BotReply } from "@/lib/help-bot";

const orderStatus: Record<string, string> = {
  new: "received, waiting for us",
  under_review: "being checked",
  confirmed: "confirmed",
  processing: "being packed",
  partly_dispatched: "partly sent",
  dispatched: "on the way",
  completed: "delivered",
  cancelled: "cancelled",
};

/**
 * The help bot's private answers: the signed-in customer's own balance, orders or quotations, read from their
 * account (the session decides whose; nothing else is ever asked or shown).
 */
export async function botAccountAnswer(topic: AccountTopic): Promise<BotReply> {
  const session = await getOptionalCustomerSession();
  if (!session) return { title: "Please sign in first", lines: ["Sign in with your mobile number and PIN to see your account."], links: [{ label: "Sign in", href: "/portal/login" }] };

  if (topic === "balance") {
    const account = await getCustomerAccount(session.partyId);
    if (!account) return { title: "Couldn't open your account", lines: ["Please call us and we'll sort it out."] };
    const { party, ledger, ageing } = account;
    const overdue = ageing["31-60"] + ageing["61-90"] + ageing["90+"];
    const lastPaid = [...ledger].reverse().find((e) => e.kind === "receipt");
    return {
      title: "Your balance",
      lines: [
        party.balance > 0 ? `You owe ${formatINR(party.balance)}.` : party.balance < 0 ? `We owe you ${formatINR(-party.balance)} (advance).` : "Nothing to pay: your account is clear.",
        ...(overdue > 0 ? [`${formatINR(overdue)} of it is more than 30 days old.`] : []),
        ...(lastPaid ? [`Last payment: ${formatINR(lastPaid.credit)} on ${formatDate(lastPaid.date)}.`] : []),
      ],
      links: [{ label: "Open my statement", href: "/portal?tab=wallet" }],
    };
  }

  if (topic === "orders") {
    const orders = await getCustomerOrders(session.partyId);
    if (orders.length === 0) return { title: "No orders yet", lines: ["You haven't placed an order in the app yet."], links: [{ label: "Start ordering", href: "/portal?tab=home" }] };
    const open = orders.filter((o) => o.status !== "completed" && o.status !== "cancelled");
    const shown = (open.length ? open : orders).slice(0, 4);
    return {
      title: open.length ? `Your open orders (${open.length})` : "Your latest orders",
      lines: shown.map((o) => `Order #${o.orderNo} of ${formatDate(o.date)}: ${orderStatus[o.status] ?? o.status}${o.totalAmount ? `, ${formatINR(o.totalAmount)}` : ""}`),
      links: [{ label: "Open My Orders", href: "/portal?tab=orders" }],
    };
  }

  const quotations = await getCustomerQuotations(session.partyId);
  return {
    title: quotations.length ? `Your quotations (${quotations.length})` : "No quotations yet",
    lines: quotations.length
      ? quotations.slice(0, 4).map((q) => `Quotation #${q.quoteNo} of ${formatDate(q.date)}`)
      : ["We haven't sent you a quotation yet. Call us and we'll make one."],
    links: [{ label: "Open my account", href: "/portal?tab=account" }],
  };
}
