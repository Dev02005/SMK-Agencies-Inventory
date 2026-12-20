export type FaqItem = {
  id: string;
  question: string;
  answer: string;
  category: string;
  shownInPortal: boolean;
};

export type AboutUsContent = {
  headline: string;
  summary: string;
  story: string;
  mission: string;
  established: string;
  serviceArea: string;
  supportHours: string;
  highlights: string[];
};

export const FAQ_CATEGORIES = [
  "Orders & Pricing",
  "Delivery & Pickup",
  "Payments & Credit",
  "Account & Support",
] as const;

export const DEFAULT_FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-order-pricing",
    question: "How are product prices and final bill amounts confirmed?",
    answer:
      "Cement and TMT steel rates change with daily market movements. Catalogue prices are indicative — our office confirms the final approved rate and bill total once your order is reviewed.",
    category: "Orders & Pricing",
    shownInPortal: true,
  },
  {
    id: "faq-order-status",
    question: "How do I track my order after placing it?",
    answer:
      "Open My Orders in the Customer App to track every stage from New and Under Review to Confirmed, Processing, Dispatched, and Completed. You also receive WhatsApp updates when your bill is approved.",
    category: "Orders & Pricing",
    shownInPortal: true,
  },
  {
    id: "faq-delivery",
    question: "Do you arrange lorry delivery or godown pickup?",
    answer:
      "Both options are supported. Choose Godown Pickup during checkout if sending your own vehicle, or Delivery to Site to receive dispatch from our nearest godown or company lorry.",
    category: "Delivery & Pickup",
    shownInPortal: true,
  },
  {
    id: "faq-payment",
    question: "What payment methods are accepted?",
    answer:
      "You can pay via UPI, NEFT/RTGS/IMPS bank transfer to our firm bank accounts shown in the Account tab, or cash at the counter. Payments are verified by our accounts team and credited straight to your ledger.",
    category: "Payments & Credit",
    shownInPortal: true,
  },
  {
    id: "faq-statement",
    question: "Where can I check my balance, overdue bills, and statement?",
    answer:
      "Sign in to the Customer App with your registered mobile number and open the Wallet tab to view your running statement, unpaid ageing breakdown, and Excel or PDF downloads.",
    category: "Payments & Credit",
    shownInPortal: true,
  },
  {
    id: "faq-pin",
    question: "How do I sign in and change my Customer App PIN?",
    answer:
      "Your default sign-in PIN is your registered 10-digit mobile number. Once signed in, open Account › Password / PIN to set your personal 4 to 8-digit PIN anytime.",
    category: "Account & Support",
    shownInPortal: true,
  },
];

export const DEFAULT_ABOUT_US: AboutUsContent = {
  headline: "Trusted wholesale supplier of Cement & TMT Steel",
  summary:
    "Serving builders, contractors, sub-dealers, and homeowners across Srikakulam district with genuine factory-direct building materials and transparent billing.",
  story:
    "Sri Kameswari Agencies supplies leading cement brands and ISI-certified TMT steel across Polaki and surrounding mandals. With multi-godown storage, dedicated company lorries, and live digital billing, we make bulk and retail material procurement reliable and fast.",
  mission:
    "Deliver genuine quality bags and steel at fair market prices, backed by honest weight, clear GST billing, and on-time site delivery.",
  established: "Polaki, Srikakulam Dist. (A.P.)",
  serviceArea: "Polaki, Narasannapeta, Srikakulam & nearby mandals",
  supportHours: "Mon – Sat · 8:00 AM to 8:00 PM",
  highlights: [
    "Authorized multi-brand cement & TMT steel stockist",
    "Direct company lorry & local godown dispatch",
    "Transparent GST billing & live WhatsApp updates",
    "Dedicated sub-dealer & contractor credit support",
  ],
};
