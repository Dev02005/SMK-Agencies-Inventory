/**
 * The customer help bot's brain: plain rules, no AI and no internet. It works out what kind of question was asked
 * (English, Tenglish or a few Telugu words) and answers only from the shop's own data: products, prices and stock,
 * how to order and pay, contact details, and (once signed in) the customer's own balance, orders and quotations.
 * Anything else gets a polite "I can only help with…".
 */
import { formatINR } from "@/lib/format";

export type BotProduct = { id: string; brand: string; name: string; variant?: string; category: string; unit: string; price?: number; inStock: boolean; note?: string };

export type BotContext = {
  appName: string;
  firm: { name: string; phone?: string; address?: string };
  /** How to pay: UPI ID, account no., IFSC, bank (as on the customer page). */
  payLines: { label: string; value: string }[];
  products: BotProduct[];
  signedIn: boolean;
};

/** A reply: a heading, its lines, and buttons that open a page or call. */
export type BotReply = { title: string; lines: string[]; links?: { label: string; href: string }[] };

/** Questions that need the signed-in customer's own account, answered by the server (app/portal/bot-actions.ts). */
export type AccountTopic = "balance" | "orders" | "quotations";

export type BotResult = { kind: "reply"; reply: BotReply } | { kind: "account"; topic: AccountTopic };

/** The quick questions under the answers. */
export const SUGGESTIONS = ["Cement prices", "Is it in stock?", "How to order", "My balance", "My orders", "How to pay", "Delivery", "Contact & address"];

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{M}\p{N}\s.]/gu, " ")
    .replace(/(\d)\s*mm\b/g, "$1mm")
    .replace(/\s+/g, " ")
    .trim();

/** A whole-word match that also works for Telugu letters (JavaScript's \\b only knows English ones). */
const words = (alternatives: string) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${alternatives})(?![\\p{L}\\p{M}\\p{N}])`, "u");

/** Words (and Telugu or Tenglish ones) that mark each kind of question. Order matters: the first match wins. */
const topics: { key: string; words: RegExp }[] = [
  { key: "thanks", words: words("thanks?|thank you|thx|dhanyavad\\p{L}*|ధన్యవాద[\\p{L}\\p{M}]*") },
  { key: "greet", words: /^(hi+|hello+|hey|namaste|namaskaram|good (morning|afternoon|evening)|నమస్తే|నమస్కారం)(?![\p{L}\p{M}\p{N}])/u },
  { key: "balance", words: words("balance|dues?|outstanding|owe|pending amount|how much (do )?i (have to )?pay|baki|bakee|bakaya|బాకీ|బకాయి|my account|wallet") },
  { key: "quotations", words: words("quotations?|quotes?|estimates?|కొటేషన్") },
  { key: "howToOrder", words: words("how (to|do i|can i) (order|buy|book)|place (an )?order|want to (order|buy)|book (an )?order|ela order|order cheyy?\\p{L}*") },
  { key: "orders", words: words("my orders?|order status|track|where is my|orders?|ఆర్డర్[\\p{L}\\p{M}]*|dispatch\\p{L}*|delivered") },
  { key: "pay", words: words("pay|payment|upi|gpay|google pay|phonepe|paytm|account (no|number)|ifsc|bank details|neft|imps|cheque|చెల్లింపు|dabbulu") },
  { key: "delivery", words: words("deliver\\p{L}*|transport|lorry|freight|shipping|unload\\p{L}*|door|site|డెలివరీ") },
  { key: "pin", words: words("pin|password|log ?in|sign ?in|forgot|reset") },
  { key: "bill", words: words("bill|invoice|gst|statement|ledger|receipt") },
  { key: "contact", words: words("contact|phone|call|mobile number|number|address|location|where (are|is) (you|the shop|your)|shop|godown|timings?|open|close|hours|map|ఫోన్|చిరునామా") },
  { key: "price", words: words("price|prices|rate|rates|cost|dhara|dara|entha|ధర|ధరలు") },
  { key: "stock", words: words("stock|available|availability|in stock|unda|undi|undha|ఉందా|ఉంది") },
  { key: "brands", words: words("brands?|which cement|types?|products?|items?|catalogue|list|what do you sell|cement|steel|tmt|rods?|bars?|సిమెంట్|స్టీల్") },
];

/** Products the question names: a brand, a type (PPC, OPC, 8 mm…) or both. */
function productsIn(q: string, products: BotProduct[]) {
  const tokens = new Set(q.split(" "));
  const has = (s: string) =>
    norm(s)
      .split(" ")
      .filter((w) => w.length > 1)
      .every((w) => tokens.has(w) || q.includes(w));
  // A brand is named by its own words: "beekay" finds "Beekay tmt", "ultratech" finds "UltraTech".
  const generic = new Set(["tmt", "steel", "cement", "cements", "others", "other", "dry", "mix", "bars", "rods"]);
  const brandNamed = (brand: string) => {
    const own = norm(brand).split(" ").filter((w) => w.length > 2 && !generic.has(w));
    return own.length ? own.every((w) => tokens.has(w)) : has(brand);
  };
  const byBrand = products.filter((p) => brandNamed(p.brand));
  const pool = byBrand.length ? byBrand : products;
  const typed = pool.filter((p) => (p.variant && has(p.variant)) || norm(p.name).split(" ").some((w) => w.length > 2 && !norm(p.brand).includes(w) && tokens.has(w)));
  if (typed.length) return typed;
  if (byBrand.length) return byBrand;
  // A category word alone ("cement", "steel") picks that category.
  if (words("cement|సిమెంట్").test(q)) return products.filter((p) => /cement/i.test(p.category));
  if (words("steel|tmt|rods?|bars?|స్టీల్").test(q)) return products.filter((p) => /steel/i.test(p.category));
  return [];
}

const priceLine = (p: BotProduct) => `${p.name}: ${p.price ? `${formatINR(p.price)} a ${p.unit}` : "ask for today's price"}${p.inStock ? "" : " (out of stock)"}`;
const callLink = (ctx: BotContext) => (ctx.firm.phone ? [{ label: `Call ${ctx.firm.phone}`, href: `tel:+91${ctx.firm.phone}` }] : []);
const MAX = 8;

/** Answers one question, or says it needs the customer's own account. */
export function answer(question: string, ctx: BotContext): BotResult {
  const q = norm(question);
  const reply = (r: BotReply): BotResult => ({ kind: "reply", reply: r });
  if (!q) return reply({ title: "Ask me something", lines: ["Type a question, or tap one of the questions below."] });

  const topic = topics.find((t) => t.words.test(q))?.key;
  const named = productsIn(q, ctx.products);

  // A product named with no other topic is a price question; with stock words, a stock question. "Which brands" lists them.
  const asksList = words("brands?|types?|list|catalogue|what do you sell").test(q);
  const kind = topic === "brands" && asksList ? "brands" : named.length && (!topic || topic === "brands") ? "price" : topic;

  switch (kind) {
    case "thanks":
      return reply({ title: "You're welcome", lines: ["Happy to help. Ask anything else about our products, orders or your account."] });
    case "greet":
      return reply({
        title: `Namaste! Welcome to ${ctx.appName}`,
        lines: ["I can tell you our prices and stock, how to order and pay, delivery, and (once you sign in) your balance and orders.", "Tap a question below or type your own."],
      });
    case "balance":
    case "orders":
    case "quotations":
      if (!ctx.signedIn)
        return reply({
          title: "Please sign in first",
          lines: ["Your balance, orders and quotations are private. Sign in with your mobile number and PIN to see them.", "First time? Your PIN is your mobile number."],
          links: [{ label: "Sign in", href: "/portal/login" }],
        });
      return { kind: "account", topic: kind };
    case "howToOrder":
      return reply({
        title: "How to order",
        lines: [
          "1. Sign in with your mobile number and PIN.",
          "2. On Home, pick the category, the brand and the type you need.",
          "3. Add it to the cart with the quantity, then open the cart.",
          "4. Choose delivery or pick-up, add the place and date, and place the order.",
          "We confirm the order and the final price, then you can follow it under My Orders.",
        ],
        links: [{ label: ctx.signedIn ? "Start ordering" : "Sign in to order", href: ctx.signedIn ? "/portal?tab=home" : "/portal/login" }, ...callLink(ctx)],
      });
    case "pay":
      return reply({
        title: "How to pay",
        lines: ctx.payLines.length
          ? [...ctx.payLines.map((l) => `${l.label}: ${l.value}`), "After paying, share the screenshot or reference with us so we can mark it against your bills."]
          : ["Please call us for our payment details (UPI or bank)."],
        links: [...(ctx.signedIn ? [{ label: "See my statement", href: "/portal?tab=wallet" }] : []), ...callLink(ctx)],
      });
    case "delivery":
      return reply({
        title: "Delivery",
        lines: [
          "We deliver from our godowns on our own lorries, or you can collect from the godown.",
          "When you order, choose Delivery or Pick-up and give the place and the day you need it.",
          "The delivery charge and time depend on the place and the quantity: we confirm them with your order.",
        ],
        links: callLink(ctx),
      });
    case "pin":
      return reply({
        title: "Signing in",
        lines: ["Sign in with your 10-digit mobile number and your PIN.", "First time? Your PIN is your mobile number. You can set your own PIN under Account.", "Forgot your PIN, or no account yet? Call us and we'll help."],
        links: [{ label: "Sign in", href: "/portal/login" }, ...callLink(ctx)],
      });
    case "bill":
      return reply({
        title: "Bills and statement",
        lines: ["Every bill and payment is in your statement, with the running balance, and you can download it.", "For a GST bill copy, call us with the bill number."],
        links: [{ label: ctx.signedIn ? "Open my statement" : "Sign in", href: ctx.signedIn ? "/portal?tab=wallet" : "/portal/login" }, ...callLink(ctx)],
      });
    case "contact":
      return reply({
        title: ctx.firm.name,
        lines: [ctx.firm.address ? `Address: ${ctx.firm.address}` : "", ctx.firm.phone ? `Phone: ${ctx.firm.phone}` : "", "Please call to confirm the shop and godown timings before you come."].filter(Boolean),
        links: callLink(ctx),
      });
    case "price":
    case "stock": {
      const list = named.length ? named : ctx.products;
      if (!list.length) return reply({ title: "No products listed yet", lines: ["Please call us for today's prices."], links: callLink(ctx) });
      if (kind === "stock") {
        const shown = list.slice(0, MAX);
        return reply({
          title: named.length ? "Stock" : "What's in stock",
          lines: [...shown.map((p) => `${p.name}: ${p.inStock ? "in stock" : "out of stock"}`), ...(list.length > MAX ? [`…and ${list.length - MAX} more. Name a brand to narrow it down.`] : [])],
          links: callLink(ctx),
        });
      }
      const shown = list.slice(0, MAX);
      return reply({
        title: named.length ? "Prices" : "Our prices",
        lines: [
          ...shown.map(priceLine),
          ...(list.length > MAX ? [`…and ${list.length - MAX} more. Name a brand (like "${list[0].brand}") to see its types.`] : []),
          "Prices can change daily; the final price is confirmed on your order.",
        ],
        links: [{ label: "See all products", href: "/portal?tab=home" }, ...callLink(ctx)],
      });
    }
    case "brands": {
      const byCat = new Map<string, Set<string>>();
      for (const p of ctx.products) byCat.set(p.category, (byCat.get(p.category) ?? new Set()).add(p.brand));
      return reply({
        title: "What we sell",
        lines: byCat.size ? [...byCat].map(([cat, brands]) => `${cat[0].toUpperCase()}${cat.slice(1)}: ${[...brands].join(", ")}`) : ["Please call us for the full list."],
        links: [{ label: "See all products", href: "/portal?tab=home" }],
      });
    }
    default:
      return reply({
        title: "I can only help with our shop",
        lines: ["Ask me about cement and steel prices, stock, how to order or pay, delivery, contact details, or your own balance and orders."],
      });
  }
}
