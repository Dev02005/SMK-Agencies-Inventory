"use server";

import { getCustomerAccount, getCustomerOrders, getCustomerQuotations } from "@/lib/data";
import { getOptionalCustomerSession } from "@/lib/auth";
import { formatDate, formatINR } from "@/lib/format";
import type { AccountTopic, BotOption, BotReply, Lang } from "@/lib/help-bot";

const orderStatus: Record<Lang, Record<string, string>> = {
  en: {
    new: "received, waiting for us",
    under_review: "being checked",
    confirmed: "confirmed",
    processing: "being packed",
    partly_dispatched: "partly sent",
    dispatched: "on the way",
    completed: "delivered",
    cancelled: "cancelled",
  },
  te: {
    new: "అందింది, మా పరిశీలన కోసం",
    under_review: "పరిశీలనలో ఉంది",
    confirmed: "ధృవీకరించబడింది",
    processing: "సిద్ధం చేస్తున్నాం",
    partly_dispatched: "కొంత పంపాము",
    dispatched: "దారిలో ఉంది",
    completed: "డెలివరీ అయింది",
    cancelled: "రద్దు చేయబడింది",
  },
};

const S = {
  en: {
    signIn: { title: "Please sign in first", lines: ["Sign in with your mobile number and PIN to see your account."], link: "Sign in" },
    noAccount: { title: "Couldn't open your account", lines: ["Please call us and we'll sort it out."] },
    balanceTitle: "Your balance",
    owe: (a: string) => `You owe ${a}.`,
    advance: (a: string) => `We owe you ${a} (advance).`,
    clear: "Nothing to pay: your account is clear.",
    overdue: (a: string) => `${a} of it is more than 30 days old.`,
    lastPaid: (a: string, d: string) => `Last payment: ${a} on ${d}.`,
    openStatement: "Open my statement",
    noOrdersTitle: "No orders yet",
    noOrdersLine: "You haven't placed an order in the app yet.",
    startOrdering: "Start ordering",
    openTitle: (n: number) => `Your open orders (${n})`,
    latestTitle: "Your latest orders",
    orderLine: (no: number, d: string, s: string, amt: string) => `Order #${no} of ${d}: ${s}${amt ? `, ${amt}` : ""}`,
    openOrders: "Open My Orders",
    quotesTitle: (n: number) => `Your quotations (${n})`,
    noQuotesTitle: "No quotations yet",
    noQuotesLine: "We haven't sent you a quotation yet. Call us and we'll make one.",
    quoteLine: (no: string, d: string) => `Quotation #${no} of ${d}`,
    openAccount: "Open my account",
    howToPay: "How to pay",
    myOrders: "My orders",
    myBalance: "My balance",
    howToOrder: "How to order",
    menu: "Main menu",
  },
  te: {
    signIn: { title: "ముందుగా లాగిన్ అవ్వండి", lines: ["మీ ఖాతా చూడటానికి మొబైల్ నంబర్, PIN తో లాగిన్ అవ్వండి."], link: "లాగిన్" },
    noAccount: { title: "మీ ఖాతా తెరవలేకపోయాం", lines: ["దయచేసి మాకు కాల్ చేయండి, సరిచేస్తాము."] },
    balanceTitle: "మీ బాకీ",
    owe: (a: string) => `మీరు చెల్లించాల్సింది ${a}.`,
    advance: (a: string) => `మీకు మేము ${a} ఇవ్వాలి (అడ్వాన్స్).`,
    clear: "చెల్లించాల్సింది ఏమీ లేదు, మీ ఖాతా క్లియర్.",
    overdue: (a: string) => `అందులో ${a} 30 రోజులకు పైబడినది.`,
    lastPaid: (a: string, d: string) => `చివరి చెల్లింపు: ${d} న ${a}.`,
    openStatement: "నా స్టేట్‌మెంట్",
    noOrdersTitle: "ఇంకా ఆర్డర్లు లేవు",
    noOrdersLine: "యాప్‌లో ఇంకా ఆర్డర్ చేయలేదు.",
    startOrdering: "ఆర్డర్ మొదలుపెట్టండి",
    openTitle: (n: number) => `మీ నడుస్తున్న ఆర్డర్లు (${n})`,
    latestTitle: "మీ ఇటీవలి ఆర్డర్లు",
    orderLine: (no: number, d: string, s: string, amt: string) => `ఆర్డర్ #${no} (${d}): ${s}${amt ? `, ${amt}` : ""}`,
    openOrders: "నా ఆర్డర్లు",
    quotesTitle: (n: number) => `మీ కొటేషన్లు (${n})`,
    noQuotesTitle: "ఇంకా కొటేషన్లు లేవు",
    noQuotesLine: "మీకు ఇంకా కొటేషన్ పంపలేదు. కాల్ చేస్తే తయారు చేస్తాము.",
    quoteLine: (no: string, d: string) => `కొటేషన్ #${no} (${d})`,
    openAccount: "నా ఖాతా",
    howToPay: "చెల్లింపు ఎలా",
    myOrders: "నా ఆర్డర్లు",
    myBalance: "నా బాకీ",
    howToOrder: "ఆర్డర్ ఎలా చేయాలి",
    menu: "ముఖ్య మెను",
  },
} as const;

/**
 * The help bot's private answers: the signed-in customer's own balance, orders or quotations, read from their
 * account (the session decides whose; nothing else is ever asked or shown), in English or Telugu.
 */
export async function botAccountAnswer(topic: AccountTopic, lang: Lang = "en"): Promise<BotReply> {
  const s = S[lang === "te" ? "te" : "en"];
  const menu: BotOption = { label: s.menu, ask: "::menu" };
  const session = await getOptionalCustomerSession();
  if (!session) return { title: s.signIn.title, lines: [...s.signIn.lines], links: [{ label: s.signIn.link, href: "/portal/login" }], options: [menu] };

  if (topic === "balance") {
    const account = await getCustomerAccount(session.partyId);
    if (!account) return { title: s.noAccount.title, lines: [...s.noAccount.lines], options: [menu] };
    const { party, ledger, ageing } = account;
    const overdue = ageing["31-60"] + ageing["61-90"] + ageing["90+"];
    const lastPaid = [...ledger].reverse().find((e) => e.kind === "receipt");
    return {
      title: s.balanceTitle,
      lines: [
        party.balance > 0 ? s.owe(formatINR(party.balance)) : party.balance < 0 ? s.advance(formatINR(-party.balance)) : s.clear,
        ...(overdue > 0 ? [s.overdue(formatINR(overdue))] : []),
        ...(lastPaid ? [s.lastPaid(formatINR(lastPaid.credit), formatDate(lastPaid.date))] : []),
      ],
      links: [{ label: s.openStatement, href: "/portal?tab=wallet" }],
      options: [...(party.balance > 0 ? [{ label: s.howToPay, ask: "::topic:pay" }] : []), { label: s.myOrders, ask: "::acct:orders" }, menu],
    };
  }

  if (topic === "orders") {
    const orders = await getCustomerOrders(session.partyId);
    if (orders.length === 0)
      return { title: s.noOrdersTitle, lines: [s.noOrdersLine], links: [{ label: s.startOrdering, href: "/portal?tab=home" }], options: [{ label: s.howToOrder, ask: "::topic:order" }, menu] };
    const open = orders.filter((o) => o.status !== "completed" && o.status !== "cancelled");
    const shown = (open.length ? open : orders).slice(0, 4);
    const names = orderStatus[lang === "te" ? "te" : "en"];
    return {
      title: open.length ? s.openTitle(open.length) : s.latestTitle,
      lines: shown.map((o) => s.orderLine(o.orderNo, formatDate(o.date), names[o.status] ?? o.status, o.totalAmount ? formatINR(o.totalAmount) : "")),
      links: [{ label: s.openOrders, href: "/portal?tab=orders" }],
      options: [{ label: s.myBalance, ask: "::acct:balance" }, menu],
    };
  }

  const quotations = await getCustomerQuotations(session.partyId);
  return {
    title: quotations.length ? s.quotesTitle(quotations.length) : s.noQuotesTitle,
    lines: quotations.length ? quotations.slice(0, 4).map((q) => s.quoteLine(q.quoteNo, formatDate(q.date))) : [s.noQuotesLine],
    links: [{ label: s.openAccount, href: "/portal?tab=account" }],
    options: [{ label: s.myOrders, ask: "::acct:orders" }, menu],
  };
}
