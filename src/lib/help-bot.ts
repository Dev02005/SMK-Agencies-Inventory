/**
 * The customer help bot's brain: plain rules, no AI and no internet. It works out what kind of question was asked
 * (English, Tenglish or Telugu) and answers only from the shop's own data, in English or Telugu.
 *
 * It talks step by step rather than dumping lists: "price" asks cement or steel, then which brand, then which type,
 * each as choices to tap; every answer ends with sensible next choices. A choice carries an internal command
 * ("::price:pick:<ids>", "::topic:pay"…) that the next turn reads; typed questions go through the word rules.
 */
import { formatINR } from "@/lib/format";

export type Lang = "en" | "te";
export type BotProduct = { id: string; brand: string; name: string; variant?: string; category: string; unit: string; price?: number; inStock: boolean };

export type BotContext = {
  appName: string;
  firm: { name: string; phone?: string; address?: string };
  /** How to pay: UPI ID, account no., IFSC, bank (as on the customer page). */
  payLines: { label: string; value: string }[];
  products: BotProduct[];
  signedIn: boolean;
};

/** A choice under an answer: what the customer sees, and what it asks next. */
export type BotOption = { label: string; ask: string };
/** A reply: a heading, its lines, buttons that open a page or call, and choices for the next step. */
export type BotReply = { title: string; lines: string[]; links?: { label: string; href: string }[]; options?: BotOption[] };

/** Questions that need the signed-in customer's own account, answered by the server (app/portal/bot-actions.ts). */
export type AccountTopic = "balance" | "orders" | "quotations";
export type BotResult = { kind: "reply"; reply: BotReply } | { kind: "account"; topic: AccountTopic };

/** Telugu script anywhere in the question means answer in Telugu. */
export const isTelugu = (s: string) => /[\u0C00-\u0C7F]/.test(s);

// ── Words in both languages ─────────────────────────────────────────────────

const unitTe: Record<string, string> = { bag: "బస్తా", kg: "కేజీ", bar: "కడ్డీ", rod: "కడ్డీ", piece: "ముక్క", unit: "యూనిట్", box: "బాక్స్", bundle: "కట్ట", ton: "టన్ను", quintal: "క్వింటాల్" };
const categoryTe: Record<string, string> = { cement: "సిమెంట్", steel: "స్టీల్", chemicals: "కెమికల్స్", paints: "పెయింట్స్", pipes: "పైపులు" };
const catName = (cat: string, lang: Lang) => (lang === "te" ? (categoryTe[cat.toLowerCase()] ?? cat) : cat);
const payLabelTe: Record<string, string> = { "UPI ID": "UPI ID", "Account no.": "ఖాతా నంబర్", IFSC: "IFSC", Bank: "బ్యాంక్" };

const T = {
  en: {
    greetTitle: (app: string) => `Namaste! Welcome to ${app}`,
    greetLine: "What do you need help with today?",
    menuTitle: "How can I help?",
    menuLine: "Pick one below, or type your question.",
    prices: "Prices",
    stock: "Stock",
    order: "How to order",
    account: "My account",
    pay: "How to pay",
    delivery: "Delivery",
    contact: "Contact",
    signin: "Sign-in help",
    toTelugu: "తెలుగులో మాట్లాడండి",
    toEnglish: "Talk in English",
    mainMenu: "Main menu",
    askCategory: (what: string) => `${what}: which one do you need?`,
    askBrand: (cat: string) => `Which ${cat} brand?`,
    askType: (brand: string) => `Which ${brand} type?`,
    pickLine: "Tap one below.",
    allOf: (what: string) => `All ${what}`,
    priceLine: (p: BotProduct) => `${p.name}: ${p.price ? `${formatINR(p.price)} a ${p.unit}` : "ask for today's price"}${p.inStock ? "" : " (out of stock)"}`,
    stockLine: (p: BotProduct) => `${p.name}: ${p.inStock ? "in stock" : "out of stock"}`,
    priceNote: "Prices can change daily; the final price is confirmed on your order.",
    noPrices: "No price is listed for these yet: please call us for today's price.",
    isInStock: "Is it in stock?",
    priceOf: "What's the price?",
    anotherBrand: "Another brand",
    seeProducts: "See all products",
    call: (n: string) => `Call ${n}`,
    noProducts: "No products listed yet",
    callForPrices: "Please call us for today's prices.",
    signInTitle: "Please sign in first",
    signInLines: ["Your balance, orders and quotations are private. Sign in with your mobile number and PIN to see them.", "First time? Your PIN is your mobile number."],
    signInBtn: "Sign in",
    accountTitle: "Your account",
    accountLine: "What would you like to see?",
    balance: "My balance",
    orders: "My orders",
    quotations: "My quotations",
    orderTitle: "How to order",
    orderLines: [
      "1. Sign in with your mobile number and PIN.",
      "2. On Home, pick the category, the brand and the type you need.",
      "3. Add it to the cart with the quantity, then open the cart.",
      "4. Choose delivery or pick-up, add the place and date, and place the order.",
      "We confirm the order and the final price, then you can follow it under My Orders.",
    ],
    startOrdering: "Start ordering",
    signInToOrder: "Sign in to order",
    payTitle: "How to pay",
    payAfter: "After paying, share the screenshot or reference with us so we can mark it against your bills.",
    payNone: "Please call us for our payment details (UPI or bank).",
    myStatement: "See my statement",
    deliveryTitle: "Delivery",
    deliveryLines: [
      "We deliver from our godowns on our own lorries, or you can collect from the godown.",
      "When you order, choose Delivery or Pick-up and give the place and the day you need it.",
      "The delivery charge and time depend on the place and the quantity: we confirm them with your order.",
    ],
    pinTitle: "Signing in",
    pinLines: ["Sign in with your 10-digit mobile number and your PIN.", "First time? Your PIN is your mobile number. You can set your own PIN under Account.", "Forgot your PIN, or no account yet? Call us and we'll help."],
    billTitle: "Bills and statement",
    billLines: ["Every bill and payment is in your statement, with the running balance, and you can download it.", "For a GST bill copy, call us with the bill number."],
    openStatement: "Open my statement",
    address: (a: string) => `Address: ${a}`,
    phone: (p: string) => `Phone: ${p}`,
    timings: "Please call to confirm the shop and godown timings before you come.",
    sellTitle: "What we sell",
    callForList: "Please call us for the full list.",
    thanksTitle: "You're welcome",
    thanksLine: "Anything else I can help with?",
    lostTitle: "Sorry, I didn't get that",
    lostLine: "I can help only with our shop. What do you need?",
    langSwitched: "Okay, let's talk in English.",
  },
  te: {
    greetTitle: (app: string) => `నమస్తే! ${app} కి స్వాగతం`,
    greetLine: "ఈరోజు మీకు ఏ సహాయం కావాలి?",
    menuTitle: "ఎలా సహాయం చేయగలను?",
    menuLine: "కింద ఒకటి ఎంచుకోండి, లేదా మీ ప్రశ్న టైప్ చేయండి.",
    prices: "ధరలు",
    stock: "స్టాక్",
    order: "ఆర్డర్ ఎలా చేయాలి",
    account: "నా ఖాతా",
    pay: "చెల్లింపు ఎలా",
    delivery: "డెలివరీ",
    contact: "సంప్రదించండి",
    signin: "లాగిన్ సహాయం",
    toTelugu: "తెలుగులో మాట్లాడండి",
    toEnglish: "Talk in English",
    mainMenu: "ముఖ్య మెను",
    askCategory: (what: string) => `${what}: మీకు ఏది కావాలి?`,
    askBrand: (cat: string) => `ఏ ${cat} బ్రాండ్?`,
    askType: (brand: string) => `${brand} లో ఏ రకం?`,
    pickLine: "కింద ఒకటి నొక్కండి.",
    allOf: (what: string) => `అన్ని ${what}`,
    priceLine: (p: BotProduct) => `${p.name}: ${p.price ? `ఒక్కో ${unitTe[p.unit] ?? p.unit} ${formatINR(p.price)}` : "ఈరోజు ధర కోసం కాల్ చేయండి"}${p.inStock ? "" : " (స్టాక్ లేదు)"}`,
    stockLine: (p: BotProduct) => `${p.name}: ${p.inStock ? "స్టాక్ ఉంది" : "స్టాక్ లేదు"}`,
    priceNote: "ధరలు రోజూ మారవచ్చు; మీ ఆర్డర్‌పై తుది ధర ధృవీకరిస్తాము.",
    noPrices: "వీటికి ఇంకా ధర పెట్టలేదు: ఈరోజు ధర కోసం మాకు కాల్ చేయండి.",
    isInStock: "స్టాక్ ఉందా?",
    priceOf: "ధర ఎంత?",
    anotherBrand: "వేరే బ్రాండ్",
    seeProducts: "అన్ని ఉత్పత్తులు",
    call: (n: string) => `కాల్ ${n}`,
    noProducts: "ఇంకా ఉత్పత్తులు జాబితాలో లేవు",
    callForPrices: "ఈరోజు ధరల కోసం మాకు కాల్ చేయండి.",
    signInTitle: "ముందుగా లాగిన్ అవ్వండి",
    signInLines: ["మీ బాకీ, ఆర్డర్లు, కొటేషన్లు మీకు మాత్రమే కనిపిస్తాయి. మీ మొబైల్ నంబర్, PIN తో లాగిన్ అవ్వండి.", "మొదటిసారి అయితే, మీ PIN మీ మొబైల్ నంబరే."],
    signInBtn: "లాగిన్",
    accountTitle: "మీ ఖాతా",
    accountLine: "ఏమి చూడాలనుకుంటున్నారు?",
    balance: "నా బాకీ",
    orders: "నా ఆర్డర్లు",
    quotations: "నా కొటేషన్లు",
    orderTitle: "ఆర్డర్ ఎలా చేయాలి",
    orderLines: [
      "1. మీ మొబైల్ నంబర్, PIN తో లాగిన్ అవ్వండి.",
      "2. Home లో కేటగిరీ, బ్రాండ్, రకం ఎంచుకోండి.",
      "3. కావాల్సిన పరిమాణంతో కార్ట్‌లో వేసి, కార్ట్ తెరవండి.",
      "4. డెలివరీ లేదా పికప్ ఎంచుకుని, ప్రదేశం, తేదీ ఇచ్చి ఆర్డర్ చేయండి.",
      "ఆర్డర్ ధృవీకరించి తుది ధర చెబుతాము; My Orders లో చూసుకోవచ్చు.",
    ],
    startOrdering: "ఆర్డర్ మొదలుపెట్టండి",
    signInToOrder: "ఆర్డర్ కోసం లాగిన్",
    payTitle: "చెల్లింపు ఎలా",
    payAfter: "చెల్లించిన తర్వాత స్క్రీన్‌షాట్ లేదా రిఫరెన్స్ మాకు పంపండి, మీ బిల్లులకు జమ చేస్తాము.",
    payNone: "మా చెల్లింపు వివరాల (UPI లేదా బ్యాంక్) కోసం కాల్ చేయండి.",
    myStatement: "నా స్టేట్‌మెంట్",
    deliveryTitle: "డెలివరీ",
    deliveryLines: [
      "మా గోడౌన్ల నుండి మా లారీలపై డెలివరీ చేస్తాము, లేదా మీరు గోడౌన్ నుండి తీసుకెళ్లవచ్చు.",
      "ఆర్డర్ చేసేటప్పుడు డెలివరీ లేదా పికప్ ఎంచుకుని, ప్రదేశం, కావాల్సిన రోజు ఇవ్వండి.",
      "డెలివరీ ఛార్జీ, సమయం ప్రదేశం, పరిమాణం బట్టి ఉంటాయి; ఆర్డర్‌తో పాటు ధృవీకరిస్తాము.",
    ],
    pinTitle: "లాగిన్",
    pinLines: ["మీ 10 అంకెల మొబైల్ నంబర్, PIN తో లాగిన్ అవ్వండి.", "మొదటిసారి అయితే మీ PIN మీ మొబైల్ నంబరే. Account లో మీ సొంత PIN పెట్టుకోవచ్చు.", "PIN మర్చిపోయారా, లేదా ఖాతా లేదా? మాకు కాల్ చేయండి."],
    billTitle: "బిల్లులు, స్టేట్‌మెంట్",
    billLines: ["ప్రతి బిల్లు, చెల్లింపు మీ స్టేట్‌మెంట్‌లో బ్యాలెన్స్‌తో ఉంటాయి; డౌన్‌లోడ్ కూడా చేసుకోవచ్చు.", "GST బిల్లు కాపీ కోసం బిల్లు నంబర్‌తో మాకు కాల్ చేయండి."],
    openStatement: "నా స్టేట్‌మెంట్",
    address: (a: string) => `చిరునామా: ${a}`,
    phone: (p: string) => `ఫోన్: ${p}`,
    timings: "రావడానికి ముందు షాప్, గోడౌన్ సమయాల కోసం కాల్ చేయండి.",
    sellTitle: "మేము అమ్మేవి",
    callForList: "పూర్తి జాబితా కోసం మాకు కాల్ చేయండి.",
    thanksTitle: "సంతోషం!",
    thanksLine: "ఇంకేమైనా సహాయం కావాలా?",
    lostTitle: "క్షమించండి, అర్థం కాలేదు",
    lostLine: "నేను మా షాప్ విషయాల్లో మాత్రమే సహాయం చేయగలను. మీకు ఏమి కావాలి?",
    langSwitched: "సరే, తెలుగులో మాట్లాడుకుందాం.",
  },
} as const;

// ── Reading typed questions ─────────────────────────────────────────────────

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{M}\p{N}\s.+]/gu, " ")
    .replace(/(\d)\s*mm\b/g, "$1mm")
    .replace(/\s+/g, " ")
    .trim();

/** A whole-word match that also works for Telugu letters (JavaScript's \b only knows English ones). */
const words = (alternatives: string) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${alternatives})(?![\\p{L}\\p{M}\\p{N}])`, "u");

/** Words (English, Tenglish, Telugu) that mark each kind of question. Order matters: the first match wins. */
const topics: { key: string; words: RegExp }[] = [
  { key: "thanks", words: words("thanks?|thank you|thx|dhanyavad\\p{L}*|ధన్యవాద[\\p{L}\\p{M}]*|థాంక్స్") },
  { key: "greet", words: /^(hi+|hello+|hey|namaste|namaskaram|good (morning|afternoon|evening)|నమస్తే|నమస్కారం|హాయ్)(?![\p{L}\p{M}\p{N}])/u },
  { key: "balance", words: words("balance|dues?|outstanding|owe|pending amount|how much (do )?i (have to )?pay|baki|bakee|bakaya|బాకీ|బకాయి|బ్యాలెన్స్|wallet") },
  { key: "quotations", words: words("quotations?|quotes?|estimates?|కొటేషన్[\\p{L}\\p{M}]*") },
  { key: "order", words: words("how (to|do i|can i) (order|buy|book)|place (an )?order|want to (order|buy)|book (an )?order|ela order|order cheyy?\\p{L}*|ఆర్డర్ ఎలా|కొనాలి") },
  { key: "orders", words: words("my orders?|order status|track|where is my|orders?|ఆర్డర్[\\p{L}\\p{M}]*|dispatch\\p{L}*|delivered") },
  { key: "pay", words: words("pay|payment|upi|gpay|google pay|phonepe|paytm|account (no|number)|ifsc|bank details|neft|imps|cheque|చెల్లింపు|చెల్లించ[\\p{L}\\p{M}]*|dabbulu|డబ్బులు") },
  { key: "account", words: words("my account|account|ఖాతా|అకౌంట్") },
  { key: "delivery", words: words("deliver\\p{L}*|transport|lorry|freight|shipping|unload\\p{L}*|door|site|డెలివరీ|లారీ|రవాణా") },
  { key: "signin", words: words("pin|password|log ?in|sign ?in|forgot|reset|లాగిన్|పిన్") },
  { key: "bill", words: words("bill|invoice|gst|statement|ledger|receipt|బిల్లు|బిల్[\\p{L}\\p{M}]*|స్టేట్‌మెంట్") },
  { key: "contact", words: words("contact|phone|call|mobile number|number|address|location|where (are|is) (you|the shop|your)|shop|godown|timings?|open|close|hours|map|ఫోన్|చిరునామా|అడ్రస్|ఎక్కడ ఉంది|షాప్") },
  { key: "price", words: words("price|prices|rate|rates|cost|dhara|dara|entha|ధర|ధరలు|రేటు|ఎంత") },
  { key: "stock", words: words("stock|available|availability|in stock|unda|undi|undha|ఉందా|ఉంది|స్టాక్") },
  { key: "brands", words: words("brands?|which cement|types?|products?|items?|catalogue|list|what do you sell|బ్రాండ్[\\p{L}\\p{M}]*|రకాలు") },
];

/** Products the question names: a brand, a type (PPC, OPC, 8mm…), a category, or none. */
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
  if (words("steel|tmt|rods?|bars?|స్టీల్|కడ్డీ[\\p{L}\\p{M}]*").test(q)) return products.filter((p) => /steel/i.test(p.category));
  return [];
}

// ── Building replies ────────────────────────────────────────────────────────

type Mode = "price" | "stock";
const idsOf = (list: BotProduct[]) => list.map((p) => p.id).join(",");
const uniq = <T,>(xs: T[]) => [...new Set(xs)];

/** Answers one question (typed, or a tapped choice), in English or Telugu, or says it needs the customer's account. */
export function answer(question: string, ctx: BotContext, lang: Lang): BotResult {
  const t = T[lang];
  const reply = (r: BotReply): BotResult => ({ kind: "reply", reply: r });
  const callLinks = ctx.firm.phone ? [{ label: t.call(ctx.firm.phone), href: `tel:+91${ctx.firm.phone}` }] : [];
  const menuOption: BotOption = { label: t.mainMenu, ask: "::menu" };
  const mainOptions: BotOption[] = [
    { label: t.prices, ask: "::price" },
    { label: t.stock, ask: "::stock" },
    { label: t.order, ask: "::topic:order" },
    { label: t.account, ask: "::account" },
    { label: t.pay, ask: "::topic:pay" },
    { label: t.delivery, ask: "::topic:delivery" },
    { label: t.contact, ask: "::topic:contact" },
    { label: t.signin, ask: "::topic:signin" },
    lang === "en" ? { label: t.toTelugu, ask: "::lang:te" } : { label: t.toEnglish, ask: "::lang:en" },
  ];
  const menu = (title: string, line: string) => reply({ title, lines: [line], options: mainOptions });
  const byId = (list: string) => {
    const want = new Set(list.split(","));
    return ctx.products.filter((p) => want.has(p.id));
  };

  /** The answer for chosen products, with the natural next steps. */
  const final = (mode: Mode, list: BotProduct[]): BotResult => {
    if (!list.length) return reply({ title: t.noProducts, lines: [t.callForPrices], links: callLinks, options: [menuOption] });
    const shown = list.slice(0, 12);
    const other = mode === "price" ? { label: t.isInStock, ask: `::stock:show:${idsOf(list)}` } : { label: t.priceOf, ask: `::price:show:${idsOf(list)}` };
    const sameCategory = ctx.products.filter((p) => p.category === list[0].category);
    const next: BotOption[] = [
      other,
      { label: t.order, ask: "::topic:order" },
      ...(uniq(sameCategory.map((p) => p.brand)).length > 1 ? [{ label: t.anotherBrand, ask: `::${mode}:pick:${idsOf(sameCategory)}` }] : []),
      menuOption,
    ];
    if (mode === "stock") return reply({ title: t.stock, lines: shown.map(t.stockLine), links: callLinks, options: next });
    const anyPrice = shown.some((p) => p.price);
    return reply({ title: t.prices, lines: [...shown.map(t.priceLine), anyPrice ? t.priceNote : t.noPrices], links: [{ label: t.seeProducts, href: "/portal?tab=home" }, ...callLinks], options: next });
  };

  /** Narrows a list one step (category, then brand, then type); one product, or "All …", gives the answer. */
  const narrow = (mode: Mode, list: BotProduct[]): BotResult => {
    const heading = mode === "price" ? t.prices : t.stock;
    if (list.length <= 1) return final(mode, list);
    const cats = uniq(list.map((p) => p.category));
    if (cats.length > 1)
      return reply({
        title: t.askCategory(heading),
        lines: [t.pickLine],
        options: [...cats.map((c) => ({ label: catName(c, lang), ask: `::${mode}:pick:${idsOf(list.filter((p) => p.category === c))}` })), menuOption],
      });
    const cat = catName(cats[0], lang);
    const brands = uniq(list.map((p) => p.brand));
    if (brands.length > 1)
      return reply({
        title: t.askBrand(cat),
        lines: [t.pickLine],
        options: [
          ...brands.map((b) => ({ label: b, ask: `::${mode}:pick:${idsOf(list.filter((p) => p.brand === b))}` })),
          ...(list.length <= 30 ? [{ label: t.allOf(lang === "en" ? `${cat} ${heading}`.toLowerCase() : `${cat} ${heading}`), ask: `::${mode}:show:${idsOf(list)}` }] : []),
          menuOption,
        ],
      });
    return reply({
      title: t.askType(brands[0]),
      lines: [t.pickLine],
      options: [...list.map((p) => ({ label: p.variant || p.name, ask: `::${mode}:show:${p.id}` })), { label: t.allOf(brands[0]), ask: `::${mode}:show:${idsOf(list)}` }, menuOption],
    });
  };

  const accountMenu = (): BotResult =>
    ctx.signedIn
      ? reply({
          title: t.accountTitle,
          lines: [t.accountLine],
          options: [{ label: t.balance, ask: "::acct:balance" }, { label: t.orders, ask: "::acct:orders" }, { label: t.quotations, ask: "::acct:quotations" }, menuOption],
        })
      : reply({ title: t.signInTitle, lines: [...t.signInLines], links: [{ label: t.signInBtn, href: "/portal/login" }], options: [menuOption] });

  const topicReply = (key: string): BotResult => {
    const after = (opts: BotOption[]) => [...opts, menuOption];
    switch (key) {
      case "order":
        return reply({
          title: t.orderTitle,
          lines: [...t.orderLines],
          links: [{ label: ctx.signedIn ? t.startOrdering : t.signInToOrder, href: ctx.signedIn ? "/portal?tab=home" : "/portal/login" }, ...callLinks],
          options: after([{ label: t.prices, ask: "::price" }, { label: t.delivery, ask: "::topic:delivery" }, { label: t.pay, ask: "::topic:pay" }]),
        });
      case "pay":
        return reply({
          title: t.payTitle,
          lines: ctx.payLines.length ? [...ctx.payLines.map((l) => `${lang === "te" ? (payLabelTe[l.label] ?? l.label) : l.label}: ${l.value}`), t.payAfter] : [t.payNone],
          links: [...(ctx.signedIn ? [{ label: t.myStatement, href: "/portal?tab=wallet" }] : []), ...callLinks],
          options: after([{ label: t.balance, ask: "::acct:balance" }]),
        });
      case "delivery":
        return reply({ title: t.deliveryTitle, lines: [...t.deliveryLines], links: callLinks, options: after([{ label: t.order, ask: "::topic:order" }, { label: t.contact, ask: "::topic:contact" }]) });
      case "signin":
        return reply({ title: t.pinTitle, lines: [...t.pinLines], links: [{ label: t.signInBtn, href: "/portal/login" }, ...callLinks], options: [menuOption] });
      case "bill":
        return reply({
          title: t.billTitle,
          lines: [...t.billLines],
          links: [{ label: ctx.signedIn ? t.openStatement : t.signInBtn, href: ctx.signedIn ? "/portal?tab=wallet" : "/portal/login" }, ...callLinks],
          options: after([{ label: t.balance, ask: "::acct:balance" }]),
        });
      case "contact":
        return reply({
          title: ctx.firm.name,
          lines: [ctx.firm.address ? t.address(ctx.firm.address) : "", ctx.firm.phone ? t.phone(ctx.firm.phone) : "", t.timings].filter(Boolean),
          links: callLinks,
          options: after([{ label: t.delivery, ask: "::topic:delivery" }]),
        });
      case "brands": {
        const byCat = new Map<string, string[]>();
        for (const p of ctx.products) byCat.set(p.category, uniq([...(byCat.get(p.category) ?? []), p.brand]));
        return reply({
          title: t.sellTitle,
          lines: byCat.size ? [...byCat].map(([cat, brands]) => `${catName(cat, lang)}: ${brands.join(", ")}`) : [t.callForList],
          links: [{ label: t.seeProducts, href: "/portal?tab=home" }],
          options: after([{ label: t.prices, ask: "::price" }, { label: t.stock, ask: "::stock" }]),
        });
      }
      default:
        return menu(t.lostTitle, t.lostLine);
    }
  };

  // A tapped choice carries a command.
  const cmd = question.trim();
  if (cmd.startsWith("::")) {
    const [, head, sub, rest] = cmd.match(/^::([a-z]+)(?::([a-z]+))?(?::(.*))?$/) ?? [];
    if (head === "menu") return menu(t.menuTitle, t.menuLine);
    if (head === "lang") return menu(t.langSwitched, t.greetLine);
    if (head === "account") return accountMenu();
    if (head === "acct" && (sub === "balance" || sub === "orders" || sub === "quotations")) return ctx.signedIn ? { kind: "account", topic: sub } : accountMenu();
    if (head === "topic" && sub) return topicReply(sub);
    if (head === "price" || head === "stock") {
      if (sub === "show" && rest) return final(head, byId(rest));
      if (sub === "pick" && rest) return narrow(head, byId(rest));
      return narrow(head, ctx.products);
    }
    return menu(t.menuTitle, t.menuLine);
  }

  // A typed question.
  const q = norm(question);
  if (!q) return menu(t.menuTitle, t.menuLine);
  const topic = topics.find((x) => x.words.test(q))?.key;
  const named = productsIn(q, ctx.products);
  switch (topic) {
    case "thanks":
      return menu(t.thanksTitle, t.thanksLine);
    case "greet":
      return menu(t.greetTitle(ctx.appName), t.greetLine);
    case "balance":
    case "quotations":
      return ctx.signedIn ? { kind: "account", topic } : accountMenu();
    case "orders":
      return ctx.signedIn ? { kind: "account", topic: "orders" } : accountMenu();
    case "account":
      return accountMenu();
    case "stock":
      return narrow("stock", named.length ? named : ctx.products);
    case "price":
      return narrow("price", named.length ? named : ctx.products);
    case "brands":
      // "Which brands" lists them; "cement brands" or a named brand narrows to prices.
      return named.length && !words("brands?|list|catalogue|what do you sell|రకాలు").test(q) ? narrow("price", named) : topicReply("brands");
    case undefined:
      // A product named on its own is a price question.
      return named.length ? narrow("price", named) : menu(t.lostTitle, t.lostLine);
    default:
      return topicReply(topic);
  }
}
