"use client";

import {
  BadgePercent,
  ChevronRight,
  Gift,
  FileText,
  House,
  Layers,
  LayoutGrid,
  LogIn,
  Package,
  ReceiptText,
  Search,
  ShoppingBag,
  ShoppingCart,
  Store,
  Truck,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import type { Banner, getCustomerOrders, getCustomerQuotations, PortalOffer } from "@/lib/data";
import type { LedgerEntry, OrderPaymentStatus, OrderStatus } from "@/lib/data/types";
import type { AboutUsContent, FaqItem } from "@/lib/faq-about-types";

type CustomerOrders = Awaited<ReturnType<typeof getCustomerOrders>>;
type CustomerQuotations = Awaited<ReturnType<typeof getCustomerQuotations>>;
import { formatDate, formatINR, formatNumber } from "@/lib/format";
import { lineQty } from "@/lib/quantities";
import { unitLabel } from "@/lib/sales";
import { BannerPanel } from "@/app/portal/banner-panel";
import { Catalogue, type CatalogueGroup } from "@/app/portal/catalogue";
import { CartCheckoutView, type CartItem } from "@/app/portal/place-order";
import { StatementView } from "@/app/portal/statement-view";
import { VoiceMicButton, useVoiceSupported } from "@/components/ui/voice-search";
import { AccountPanel, type AccountProfileProps } from "./account-panel";
import { AboutUsPageView, FaqPageView } from "./info-pages";
import { PRIMARY_LOGO } from "@/lib/firm-logo";

export type PortalTab = "home" | "orders" | "wallet" | "account" | "cart" | "about" | "faq";

const TABS: { key: PortalTab; label: string; icon: typeof House }[] = [
  { key: "home", label: "Home", icon: House },
  { key: "orders", label: "My Orders", icon: ShoppingBag },
  { key: "wallet", label: "Wallet", icon: Wallet },
  { key: "account", label: "Account", icon: UserRound },
];

const customerOrderState: Record<OrderStatus, { label: string; tone: string }> = {
  new: { label: "New", tone: "bg-warning-soft text-warning" },
  under_review: { label: "Under Review", tone: "bg-warning-soft text-warning" },
  confirmed: { label: "Confirmed", tone: "bg-accent-soft text-accent" },
  processing: { label: "Processing", tone: "bg-accent-soft text-accent" },
  partly_dispatched: { label: "Part Sent", tone: "bg-warning-soft text-warning" },
  dispatched: { label: "Dispatched", tone: "bg-good-soft text-good" },
  completed: { label: "Completed", tone: "bg-good-soft text-good" },
  cancelled: { label: "Cancelled", tone: "bg-danger-soft text-danger" },
};

const customerPaymentState: Record<OrderPaymentStatus, { label: string; tone: string }> = {
  unpaid: { label: "Payment: Unpaid", tone: "bg-warning-soft text-warning" },
  partial: { label: "Payment: Part Paid", tone: "bg-accent-soft text-accent" },
  paid: { label: "Payment: Paid", tone: "bg-good-soft text-good" },
};

const ORDER_STEPS: { key: OrderStatus; label: string }[] = [
  { key: "new", label: "New" },
  { key: "under_review", label: "Review" },
  { key: "confirmed", label: "Confirmed" },
  { key: "processing", label: "Processing" },
  { key: "dispatched", label: "Dispatched" },
  { key: "completed", label: "Completed" },
];

const bucketTone = { "0-7": "bg-[#0d9488]", "8-30": "bg-[#0d9488]/65", "31-60": "bg-warning", "61-90": "bg-danger/70", "90+": "bg-danger" };
const qtyText = (qty: number, unit: string) => `${formatNumber(qty)} ${unitLabel[unit] ?? unit}`;

export type CustomerPortalData = {
  profile: AccountProfileProps;
  billed: number;
  paid: number;
  overdue: number;
  ageing: { "0-7": number; "8-30": number; "31-60": number; "61-90": number; "90+": number };
  ledger: LedgerEntry[];
  orders: CustomerOrders;
  quotations: CustomerQuotations;
  /** Their loyalty points, how points are earned, and the latest changes. */
  loyalty?: {
    points: number;
    enabled: boolean;
    pointsPerOrder: number;
    perAmount?: { points: number; every: number };
    pointValue?: number;
    minRedeem?: number;
    note?: string;
    history: { id: string; points: number; reason: string; at: string }[];
  };
};

/**
 * Unified Customer Application used by both `/portal` and `/customer-app/preview` so both always stay in sync.
 */
export function CustomerAppShell({
  mode,
  initialTab = "home",
  firm,
  shortName,
  appName,
  banners,
  catalogue,
  payLines,
  customer,
  about,
  faqs,
  offers = [],
}: {
  mode: "live" | "preview";
  /** Offers running today that this customer (or a visitor) can use. */
  offers?: PortalOffer[];
  initialTab?: PortalTab;
  firm: { name: string; phone?: string; address?: string; gstin?: string };
  shortName: string;
  /** The app's name for the header (Settings › App name); the firm's name when not given. */
  appName?: string;
  banners: Banner[];
  catalogue: CatalogueGroup[];
  payLines: { label: string; value: string }[];
  customer?: CustomerPortalData;
  about?: AboutUsContent;
  faqs?: FaqItem[];
}) {
  const [tab, setTab] = useState<PortalTab>(initialTab);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [cartMap, setCartMap] = useState<Record<string, number>>({});
  const voiceSupported = useVoiceSupported();

  const isPreview = mode === "preview";
  const orderable = catalogue.flatMap((c) => c.products).filter((p) => p.inStock);
  const cartStorageKey = `ska_portal_cart_${customer?.profile.id ?? (isPreview ? "preview" : "guest")}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(cartStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, number>;
        if (parsed && typeof parsed === "object") {
          queueMicrotask(() => setCartMap(parsed));
        }
      }
    } catch {}
  }, [cartStorageKey]);

  function saveCart(next: Record<string, number>) {
    setCartMap(next);
    try {
      localStorage.setItem(cartStorageKey, JSON.stringify(next));
    } catch {}
  }

  function handleAddToCart(productId: string) {
    const next = { ...cartMap, [productId]: (cartMap[productId] ?? 0) + 1 };
    saveCart(next);
  }

  function handleStepCart(productId: string, delta: number) {
    const cur = cartMap[productId] ?? 0;
    const nextQty = cur + delta;
    if (nextQty <= 0) {
      const rest = { ...cartMap };
      delete rest[productId];
      saveCart(rest);
      return;
    }
    saveCart({ ...cartMap, [productId]: nextQty });
  }

  function handleSetCartQty(productId: string, qty: number) {
    if (!Number.isFinite(qty) || qty <= 0) {
      const rest = { ...cartMap };
      delete rest[productId];
      saveCart(rest);
      return;
    }
    saveCart({ ...cartMap, [productId]: qty });
  }

  function handleRemoveCartItem(productId: string) {
    const rest = { ...cartMap };
    delete rest[productId];
    saveCart(rest);
  }

  const cartItems: CartItem[] = Object.entries(cartMap)
    .map(([pid, qty]) => {
      const product = orderable.find((p) => p.id === pid);
      return product && qty > 0 ? { product, qty } : null;
    })
    .filter((x): x is CartItem => Boolean(x));

  const cartSubtotal = cartItems.reduce((s, x) => s + (x.product.price ? x.product.price * x.qty : 0), 0);
  const openOrders = customer
    ? customer.orders.filter((o) => o.status !== "dispatched" && o.status !== "completed" && o.status !== "cancelled")
    : [];
  const pastOrders = customer
    ? customer.orders.filter((o) => o.status === "dispatched" || o.status === "completed" || o.status === "cancelled")
    : [];
  const q = search.trim().toLowerCase();

  // Filter catalogue cleanly by chosen category tile and search query.
  const filteredGroups: CatalogueGroup[] = catalogue
    .filter((g) => selectedCategory === "all" || g.name === selectedCategory)
    .map((g) => ({
      ...g,
      products: q
        ? g.products.filter((p) => `${p.name} ${p.brand ?? ""} ${p.variant ?? ""} ${p.note ?? ""} ${g.label}`.toLowerCase().includes(q))
        : g.products,
    }))
    .filter((g) => g.products.length > 0);

  const categoryLimit = showAllCategories || catalogue.length <= 8 ? catalogue.length : 7;
  const shownCategories = catalogue.slice(0, categoryLimit);
  const hasMoreCategories = catalogue.length > 8 && !showAllCategories;

  function openTab(next: PortalTab) {
    setTab(next);
    if (!isPreview && typeof window !== "undefined") {
      const url = next === "home" ? "/portal" : `/portal?tab=${next}`;
      window.history.replaceState(null, "", url);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }
  const ageingTotal = customer ? Object.values(customer.ageing).reduce((s, v) => s + v, 0) : 0;

  return (
    <div className={isPreview ? "@container flex min-h-full flex-col overflow-x-clip bg-[#f6f7f9]" : "@container flex min-h-dvh flex-col overflow-x-clip bg-[#f6f7f9]"}>
      {/* Clean top header across all screen sizes; navigation sits in the bottom dock */}
      <header className="sticky top-0 z-20 border-b border-[#e5e7eb] bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1160px] items-center justify-between gap-2 px-3.5 py-2.5 @md:gap-4 @md:px-6 @2xl:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Image src={PRIMARY_LOGO} alt={firm.name} width={38} height={38} unoptimized className="size-8 shrink-0 object-contain @md:size-9" />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-bold tracking-[-0.2px] text-[#0f172a] @md:text-[15.5px]">{appName ?? firm.name}</p>
              <p className="truncate text-[11px] font-medium text-[#64748b] @md:text-[11.5px]">
                {customer ? `Namaste, ${customer.profile.name}` : isPreview ? "Namaste, Customer" : "Welcome"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => openTab(tab === "cart" ? "home" : "cart")}
              aria-current={tab === "cart" ? "page" : undefined}
              aria-label={`Shopping cart (${cartItems.length} items)`}
              className={`relative inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-semibold transition-colors @md:h-9 @md:px-3 ${
                tab === "cart"
                  ? "border-[#f97316] bg-[#fff7ed] text-[#ea580c]"
                  : "border-[#e2e8f0] bg-[#f8fafc] text-[#0f172a] hover:bg-[#f1f5f9]"
              }`}
            >
              <ShoppingCart size={15} className="text-[#ea580c]" aria-hidden />
              <span className="hidden @md:inline">Cart</span>
              {cartItems.length > 0 && (
                <span className="grid min-w-[18px] place-items-center rounded-full bg-[#f97316] px-1 text-[10.5px] font-bold text-white">
                  {cartItems.length}
                </span>
              )}
            </button>
            {!customer && !isPreview && (
              <Link
                href="/portal/login"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#f97316] px-3 text-[12px] font-semibold text-white transition-colors hover:bg-[#ea580c] @md:h-9 @md:px-3.5 @md:text-[13px]"
              >
                <LogIn size={14} strokeWidth={2} aria-hidden />
                <span>Login</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main"
        data-firm={firm.name}
        data-short={shortName}
        tabIndex={-1}
        className={`mx-auto flex w-full max-w-[1160px] min-w-0 flex-1 flex-col px-3.5 pt-3.5 focus:outline-none @md:px-6 @md:pt-5 ${isPreview ? "pb-6" : "pb-28"}`}
      >
        <div className={tab === "home" ? "min-w-0 flex-1 space-y-4 @md:space-y-5" : "mx-auto w-full max-w-[880px] min-w-0 flex-1 space-y-4 @md:space-y-5"}>
        {tab === "home" && (
          <>
            {/* Search bar */}
            <div className="relative">
              <Search size={17} strokeWidth={2} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search cement, steel or brands..."
                aria-label="Search products"
                className={`h-11 w-full rounded-2xl border border-[#e5e7eb] bg-white pl-10 text-[14px] text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#f97316] focus:outline-none focus:ring-2 focus:ring-[#f97316]/15 [&::-webkit-search-cancel-button]:hidden ${
                  voiceSupported ? "pr-18" : "pr-10"
                }`}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className={`absolute top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-[#64748b] hover:bg-[#f1f5f9] ${
                    voiceSupported ? "right-10" : "right-2.5"
                  }`}
                >
                  <X size={15} aria-hidden />
                </button>
              )}
              <VoiceMicButton onTranscript={setSearch} className="absolute right-2.5 top-1/2 size-7 -translate-y-1/2" />
            </div>

            {/* Special Offers Carousel */}
            {banners.length > 0 ? (
              <BannerPanel banners={banners} />
            ) : (
              isPreview && (
                <p className="rounded-2xl border border-dashed border-[#cbd5e1] bg-white px-4 py-3 text-center text-[13px] text-[#64748b]">
                  No banners shown right now. Add promotional banners under Customer app › Banners.
                </p>
              )
            )}

            {offers.length > 0 ? (
              <OffersStrip offers={offers} />
            ) : (
              isPreview && (
                <p className="rounded-2xl border border-dashed border-[#cbd5e1] bg-white px-4 py-3 text-center text-[13px] text-[#64748b]">
                  No offers running today. Add offers under Customer app › Offers.
                </p>
              )
            )}

            {/* Category Icon Grid (container-responsive 4 -> 6 -> 8 columns) */}
            {catalogue.length > 0 && (
              <section aria-label="Categories" className="space-y-2.5">
                <div className="grid grid-cols-4 gap-2.5 @md:grid-cols-6 @2xl:grid-cols-8">
                  <CategoryTile
                    label="All"
                    active={selectedCategory === "all"}
                    onClick={() => setSelectedCategory("all")}
                    icon={<LayoutGrid size={22} strokeWidth={1.8} aria-hidden />}
                  />
                  {shownCategories.map((g) => {
                    const thumb = g.products.find((p) => p.image)?.image;
                    return (
                      <CategoryTile
                        key={g.name}
                        label={g.label}
                        image={thumb}
                        active={selectedCategory === g.name}
                        onClick={() => setSelectedCategory(selectedCategory === g.name ? "all" : g.name)}
                        icon={<Package size={22} strokeWidth={1.8} aria-hidden />}
                      />
                    );
                  })}
                  {hasMoreCategories && (
                    <CategoryTile
                      label="More"
                      active={false}
                      onClick={() => setShowAllCategories(true)}
                      icon={<Layers size={22} strokeWidth={1.8} aria-hidden />}
                    />
                  )}
                </div>
              </section>
            )}

            {/* Products by Category — directly on Home */}
            {filteredGroups.length > 0 ? (
              <Catalogue
                groups={filteredGroups}
                cartQuantities={cartMap}
                onAddToCart={handleAddToCart}
                onStepCart={handleStepCart}
                expandAll={Boolean(q) || selectedCategory !== "all"}
              />
            ) : (
              <div className="rounded-2xl border border-dashed border-[#cbd5e1] bg-white px-4 py-8 text-center">
                <p className="text-[14.5px] font-medium text-[#0f172a]">No matching products found</p>
                <p className="mt-1 text-[13px] text-[#64748b]">
                  {q ? "Try clearing the search or picking All categories." : "No products are currently shown in the Customer app."}
                </p>
                {(q || selectedCategory !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setSelectedCategory("all");
                    }}
                    className="mt-3 rounded-xl bg-[#fff7ed] px-4 py-2 text-[13px] font-semibold text-[#ea580c] hover:bg-[#ffedd5]"
                  >
                    Show all products
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {tab === "orders" && (
          <>
            {isPreview ? (
              <div className="space-y-4">
                <Section title="My Orders" hint="Order history, itemized pricing, delivery/collection details, order progress, and payment status.">
                  <p className="rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-4 py-4 text-center text-[13px] text-[#64748b]">
                    Active orders (New → Under Review → Confirmed → Processing → Dispatched → Completed), past orders, and offline Payment Status appear here. Customers browse and add items to cart on Home.
                  </p>
                </Section>
              </div>
            ) : customer ? (
              <>
                {customer.orders.length === 0 ? (
                  <Section title="My Orders" hint="Track current orders, order status, and payment status here.">
                    <div className="rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-4 py-6 text-center">
                      <Package size={24} strokeWidth={1.7} className="mx-auto text-[#94a3b8]" aria-hidden />
                      <p className="mt-2 text-[14.5px] font-semibold text-[#0f172a]">No orders yet</p>
                      <p className="mt-0.5 text-[13px] text-[#64748b]">
                        Add products to your cart on Home and complete checkout to place your first order.
                      </p>
                      <button
                        type="button"
                        onClick={() => openTab("home")}
                        className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#f97316] px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#ea580c]"
                      >
                        Browse products on Home
                      </button>
                    </div>
                  </Section>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                      <div>
                        <h1 className="text-[19px] font-bold tracking-[-0.2px] text-[#0f172a]">My Orders</h1>
                        <p className="text-[12.5px] text-[#64748b]">Track your order fulfilment stage and offline payment status separately.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openTab("home")}
                        className="shrink-0 rounded-xl bg-[#fff7ed] px-3 py-1.5 text-[12.5px] font-semibold text-[#ea580c] hover:bg-[#ffedd5]"
                      >
                        + Add items on Home
                      </button>
                    </div>
                    {openOrders.length > 0 && <OrdersList title={`Active orders (${openOrders.length})`} hint="Orders currently being reviewed, confirmed, or fulfilled." orders={openOrders} />}
                    {pastOrders.length > 0 && <OrdersList title={`Order history (${pastOrders.length})`} hint="Dispatched, completed, and cancelled orders." orders={pastOrders.slice(0, 30)} />}
                  </>
                )}
                {customer.quotations.length > 0 && <QuotationsList quotations={customer.quotations} />}
              </>
            ) : (
              <GuestSignInPrompt
                title="Sign in to view My Orders"
                text="Log in with your mobile number to view your order history, fulfilment stage, and payment status."
              />
            )}
          </>
        )}

        {tab === "wallet" && (
          <>
            {isPreview ? (
              <Section title="Statement & wallet" hint="Running ledger of all bills debited, payments credited, overdue ageing, and balance.">
                <p className="rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-4 py-6 text-center text-[13.5px] text-[#64748b]">
                  Each signed-in customer&apos;s account statement, unpaid ageing breakdown, and Excel/PDF export appear here.
                </p>
              </Section>
            ) : customer ? (
              <>
                {ageingTotal > 0 && (
                  <Section title="Still to pay, by age" hint="How long each unpaid amount has been waiting.">
                    <ul className="space-y-2.5">
                      {(Object.keys(customer.ageing) as (keyof typeof customer.ageing)[]).map((bucket) => (
                        <li key={bucket} className="grid grid-cols-[76px_1fr_auto] items-center gap-3 text-[13px]">
                          <span className="text-[#64748b]">{bucket} days</span>
                          <span className="h-2 overflow-hidden rounded-full bg-[#e2e8f0]">
                            <span className={`block h-full ${bucketTone[bucket]}`} style={{ width: `${(customer.ageing[bucket] / ageingTotal) * 100}%` }} />
                          </span>
                          <span className="text-right tabular-nums text-[#0f172a]">{formatINR(customer.ageing[bucket])}</span>
                        </li>
                      ))}
                    </ul>
                  </Section>
                )}
                {customer.loyalty && <LoyaltyCard loyalty={customer.loyalty} />}
                <StatementView entries={customer.ledger} title={`Statement ${customer.profile.name}`} />
              </>
            ) : (
              <GuestSignInPrompt
                title="Sign in to view your statement"
                text="Log in with your mobile number to view your balance, ageing, and ledger statement."
              />
            )}
          </>
        )}

        {tab === "account" && (
          <AccountPanel
            customer={customer?.profile}
            firm={firm}
            payLines={payLines}
            onOpenAbout={() => openTab("about")}
            onOpenFaq={() => openTab("faq")}
            preview={isPreview}
          />
        )}

        {tab === "about" && about && (
          <AboutUsPageView firm={firm} about={about} onBack={() => openTab("account")} backLabel="Account" />
        )}

        {tab === "faq" && (
          <FaqPageView firm={firm} faqs={faqs ?? []} onBack={() => openTab("account")} backLabel="Account" />
        )}

        {tab === "cart" && (
          <CartCheckoutView
            items={cartItems}
            signedIn={Boolean(customer)}
            preview={isPreview}
            customerDefaults={customer ? { name: customer.profile.name, mobile: customer.profile.mobile, place: customer.profile.place } : undefined}
            onSetQty={handleSetCartQty}
            onRemoveItem={handleRemoveCartItem}
            onClearCart={() => saveCart({})}
            onBackToShop={() => openTab("home")}
            onViewMyOrders={() => openTab("orders")}
            offers={offers}
          />
        )}
        </div>

        <footer className="mt-auto pt-6 text-center text-[12px] font-medium text-[#94a3b8]">
          © 2026 D2W
        </footer>
      </main>

      {/* Floating Shopping Cart summary bar when items are in cart */}
      {cartItems.length > 0 && tab === "home" && (
        <div className={isPreview ? "sticky bottom-14 z-20 mx-auto mb-2 w-fit px-3" : "fixed inset-x-0 bottom-[62px] z-25 mx-auto w-fit px-3"}>
          <button
            type="button"
            onClick={() => openTab("cart")}
            className="flex items-center gap-2.5 rounded-full bg-[#0f172a] px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg transition-transform hover:scale-[1.02]"
          >
            <ShoppingCart size={16} className="text-[#fb923c]" aria-hidden />
            <span>
              Cart ({cartItems.length})
              {cartSubtotal > 0 ? ` · ${formatINR(cartSubtotal)}` : ""} · View & Checkout
            </span>
          </button>
        </div>
      )}

      {/* Bottom 4-tab navigation dock across both mobile and PC screens */}
      <nav
        aria-label="Customer app navigation"
        data-export-skip
        className={
          isPreview
            ? "sticky bottom-0 z-20 border-t border-[#e5e7eb] bg-white/95 px-2 pb-1.5 pt-1 backdrop-blur @2xl:py-2"
            : "fixed inset-x-0 bottom-0 z-30 border-t border-[#e5e7eb] bg-white/95 px-2 pb-[max(0.45rem,env(safe-area-inset-bottom))] pt-1 backdrop-blur @2xl:py-2"
        }
      >
        <div className="mx-auto grid max-w-[640px] grid-cols-4 @2xl:flex @2xl:w-fit @2xl:max-w-full @2xl:items-center @2xl:gap-1 @2xl:rounded-full @2xl:bg-[#f1f5f9] @2xl:p-1">
          {TABS.map((t) => {
            const active = t.key === tab;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => openTab(t.key)}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] transition-colors @2xl:flex-row @2xl:gap-1.5 @2xl:rounded-full @2xl:px-3.5 @2xl:py-1.5 @2xl:text-[13px] ${
                  active
                    ? "font-bold text-[#ea580c] @2xl:bg-white @2xl:font-semibold @2xl:shadow-xs"
                    : "font-medium text-[#64748b] hover:text-[#0f172a] @2xl:text-[#475569]"
                }`}
              >
                <t.icon size={20} strokeWidth={active ? 2.2 : 1.8} className="@2xl:size-[15px]" aria-hidden />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function CategoryTile({
  label,
  image,
  icon,
  active,
  onClick,
}: {
  label: string;
  image?: string;
  icon: ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="group flex flex-col items-center gap-1.5 text-center"
    >
      <span
        className={`relative grid size-12 place-items-center overflow-hidden rounded-2xl border transition-all @md:size-14 ${
          active
            ? "border-[#f97316] bg-[#fff7ed] text-[#ea580c] ring-2 ring-[#f97316]/20"
            : "border-[#e5e7eb] bg-white text-[#475569] group-hover:border-[#cbd5e1]"
        }`}
      >
        {image ? (
          <Image src={image} alt="" fill unoptimized className="object-cover" />
        ) : (
          icon
        )}
      </span>
      <span className={`line-clamp-1 max-w-full text-[12px] ${active ? "font-bold text-[#ea580c]" : "font-medium text-[#334155]"}`}>
        {label}
      </span>
    </button>
  );
}

function GuestSignInPrompt({ title, text }: { title: string; text: string }) {
  return (
    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-6 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#fff7ed] text-[#ea580c]">
        <LogIn size={20} aria-hidden />
      </span>
      <h2 className="mt-3 text-[17px] font-bold text-[#0f172a]">{title}</h2>
      <p className="mx-auto mt-1 max-w-sm text-[13.5px] text-[#64748b]">{text}</p>
      <Link
        href="/portal/login"
        className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-[#f97316] px-5 text-[14.5px] font-semibold text-white transition-colors hover:bg-[#ea580c]"
      >
        <LogIn size={16} aria-hidden />
        Login in Account
      </Link>
    </section>
  );
}

/** Today's offers on the home page: a row of cards that scrolls sideways on phones. */
function OffersStrip({ offers }: { offers: PortalOffer[] }) {
  return (
    <section aria-label="Offers" className="space-y-2">
      <h2 className="flex items-center gap-1.5 text-[15px] font-bold text-[#0f172a]">
        <BadgePercent size={17} className="text-[#ea580c]" aria-hidden /> Offers for you
      </h2>
      <ul className="-mx-3.5 flex snap-x gap-2.5 overflow-x-auto px-3.5 pb-1 @md:mx-0 @md:grid @md:grid-cols-2 @md:overflow-visible @md:px-0 @2xl:grid-cols-3">
        {offers.map((o) => (
          <li key={o.id} className="w-[78%] max-w-[320px] shrink-0 snap-start rounded-2xl border border-[#fed7aa] bg-gradient-to-br from-[#fff7ed] to-white p-3.5 @md:w-auto @md:max-w-none">
            <p className="text-[14.5px] font-bold text-[#0f172a]">{o.title}</p>
            {o.kind !== "custom" && <p className="mt-0.5 text-[16px] font-extrabold text-[#ea580c]">{o.text}</p>}
            {o.details && <p className="mt-1 text-[12.5px] text-[#334155]">{o.details}</p>}
            <p className="mt-1.5 text-[12px] text-[#64748b]">{o.conditions.join(" · ")}</p>
            {o.usesLeft !== undefined && o.usesLeft <= 10 && (
              <p className="mt-1 text-[12px] font-semibold text-[#b45309]">{o.usesLeft === 1 ? "Only 1 left" : `Only ${o.usesLeft} left`}</p>
            )}
          </li>
        ))}
      </ul>
      <p className="text-[12px] text-[#64748b]">Choose an offer at checkout. It is applied by our team when your bill is made.</p>
    </section>
  );
}

/** The customer's loyalty points in the Wallet: how many, what they are worth, how to earn more, and the latest changes. */
function LoyaltyCard({ loyalty }: { loyalty: NonNullable<CustomerPortalData["loyalty"]> }) {
  const earn = [
    loyalty.pointsPerOrder > 0 ? `${loyalty.pointsPerOrder} points for every order on this app` : "",
    loyalty.perAmount ? `${loyalty.perAmount.points} ${loyalty.perAmount.points === 1 ? "point" : "points"} for every ${formatINR(loyalty.perAmount.every)} you order` : "",
  ].filter(Boolean);
  return (
    <Section title="Loyalty points" hint={loyalty.note}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-[#fff7ed] text-[#ea580c]">
            <Gift size={22} aria-hidden />
          </span>
          <div>
            <p className="text-[26px] font-extrabold leading-none tabular-nums text-[#0f172a]">{formatNumber(loyalty.points)}</p>
            <p className="text-[12.5px] text-[#64748b]">points{loyalty.pointValue ? ` · worth ${formatINR(loyalty.points * loyalty.pointValue)}` : ""}</p>
          </div>
        </div>
        {loyalty.minRedeem ? <p className="text-[12.5px] text-[#64748b]">Use from {formatNumber(loyalty.minRedeem)} points</p> : null}
      </div>
      {loyalty.enabled && earn.length > 0 && <p className="mt-3 text-[13px] text-[#334155]">Earn {earn.join(", and ")}.</p>}
      {loyalty.history.length > 0 && (
        <ul className="mt-3 divide-y divide-[#f1f5f9] border-t border-[#f1f5f9]">
          {loyalty.history.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
              <span className="min-w-0">
                <span className="block truncate text-[#0f172a]">{h.reason}</span>
                <span className="text-[12px] text-[#94a3b8]">{formatDate(h.at.slice(0, 10))}</span>
              </span>
              <span className={`shrink-0 font-semibold tabular-nums ${h.points > 0 ? "text-[#15803d]" : "text-[#dc2626]"}`}>
                {h.points > 0 ? "+" : "−"}
                {formatNumber(Math.abs(h.points))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-4 md:p-6" data-export-skip>
      <div className="mb-3">
        <h2 className="text-[17px] font-bold tracking-[-0.2px] text-[#0f172a]">{title}</h2>
        {hint && <p className="mt-0.5 text-[13px] text-[#64748b]">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function OrdersList({ title, hint = "Order details, fulfilment progress, and payment status.", orders }: { title: string; hint?: string; orders: CustomerOrders }) {
  return (
    <Section title={title} hint={hint}>
      <ul className="divide-y divide-[#f1f5f9]">
        {orders.map((o) => {
          const state = customerOrderState[o.status] ?? { label: o.status, tone: "bg-[#f1f5f9] text-[#475569]" };
          const payState = customerPaymentState[o.paymentStatus ?? "unpaid"];
          const activeStepIdx = ORDER_STEPS.findIndex((s) => s.key === (o.status === "partly_dispatched" ? "processing" : o.status));

          return (
            <li key={o.id} className="flex items-start gap-3 py-4 first:pt-1 last:pb-1">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#fff7ed] text-[#ea580c]">
                <Package size={17} strokeWidth={2} aria-hidden />
              </span>
              <span className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#0f172a]">Order #{o.orderNo}</span>
                      <span className="rounded bg-[#f1f5f9] px-1.5 py-0.5 font-mono text-[10.5px] text-[#64748b]">{o.id}</span>
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-[#64748b]">
                      <span>{formatDate(o.date)}</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#334155]">
                        {o.fulfilment === "collection" ? (
                          <>
                            <Store size={12} className="text-[#ea580c]" aria-hidden /> Self collection
                          </>
                        ) : (
                          <>
                            <Truck size={12} className="text-[#ea580c]" aria-hidden /> Delivery
                          </>
                        )}
                      </span>
                      {o.destination && <span>· {o.destination}</span>}
                      {o.deliverBy && <span>· by {formatDate(o.deliverBy)}</span>}
                    </p>
                    {o.offer && (
                      <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#dcfce7] px-2 py-0.5 text-[11.5px] font-semibold text-[#15803d]">
                        <BadgePercent size={12} aria-hidden /> {o.offer.title}: {o.offer.text}
                      </p>
                    )}
                  </div>

                  {o.totalAmount !== undefined && (
                    <div className="text-right">
                      <span className="block text-[11px] text-[#64748b]">Order Total</span>
                      <span className="text-[14.5px] font-bold tabular-nums text-[#0f172a]">{formatINR(o.totalAmount)}</span>
                    </div>
                  )}
                </div>

                {/* Separate Order Status & Offline Payment Status pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${state.tone}`}>
                    Order: {state.label}
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${payState.tone}`}>
                    {payState.label}
                  </span>
                  {o.paymentRef && <span className="text-[11px] text-[#64748b]">Ref: {o.paymentRef}</span>}
                </div>

                {/* Stage Tracker on Active Non-Cancelled Orders */}
                {o.status !== "cancelled" && activeStepIdx >= 0 && (
                  <div className="grid grid-cols-6 gap-1 pt-0.5" aria-label="Order progress stages">
                    {ORDER_STEPS.map((st, idx) => {
                      const reached = idx <= activeStepIdx;
                      return (
                        <div key={st.key} className="space-y-1">
                          <div className={`h-1.5 rounded-full ${reached ? "bg-[#f97316]" : "bg-[#e2e8f0]"}`} />
                          <p className={`truncate text-[10px] ${reached ? "font-semibold text-[#0f172a]" : "text-[#94a3b8]"}`}>{st.label}</p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Itemized Order Products & Individual Prices */}
                <div className="rounded-xl border border-[#f1f5f9] bg-[#f8fafc] p-2.5 text-[12.5px]">
                  <ul className="space-y-1">
                    {o.lines.map((l) => (
                      <li key={l.productId} className="flex flex-wrap items-baseline justify-between gap-x-2">
                        <span className="text-[#334155]">
                          <span className="font-medium text-[#0f172a]">{l.name}</span> × {lineQty(l.qty, { unit: l.unit } as never)}
                          {l.rate ? ` @ ${formatINR(l.rate)}` : ""}
                          {l.sent > 0 && l.sent < l.qty ? ` (${lineQty(l.sent, { unit: l.unit } as never)} sent)` : ""}
                        </span>
                        {l.amount !== undefined && <span className="font-semibold tabular-nums text-[#0f172a]">{formatINR(l.amount)}</span>}
                      </li>
                    ))}
                  </ul>
                </div>

                {o.bills.length > 0 && (
                  <div className="space-y-1.5">
                    {o.bills.map((b) => (
                      <div key={b.id} className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-[12.5px]">
                        <div className="flex flex-wrap items-center justify-between gap-x-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0f172a]">
                            <ReceiptText size={13} className="text-[#0f766e]" aria-hidden />
                            Bill {b.billNo || "—"}
                            <span className="font-normal text-[#64748b]">
                              {b.date ? `· ${formatDate(b.date)}` : ""} · from {b.from}
                            </span>
                          </span>
                          <span className="font-bold tabular-nums text-[#0f172a]">{formatINR(b.amount)}</span>
                        </div>
                        {b.items.length > 0 && (
                          <p className="mt-0.5 text-[12px] text-[#475569]">
                            {b.items.map((it) => `${it.name} ${qtyText(it.qty, it.unit)}`).join(", ")}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function QuotationsList({ quotations }: { quotations: CustomerQuotations }) {
  return (
    <Section title="Quotations for you" hint="Open one to read it or download it as a PDF.">
      <ul className="divide-y divide-[#f1f5f9]">
        {quotations.map((q) => (
          <li key={q.id}>
            <Link href={`/portal/quotations/${q.id}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-[#f8fafc]">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#fff7ed] text-[#ea580c]">
                <FileText size={17} strokeWidth={2} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-[#0f172a]">Quotation {q.quoteNo}</span>
                <span className="block truncate text-[13px] text-[#64748b]">
                  {formatDate(q.date)} · {q.lines.map((l) => l.description).join(", ")}
                </span>
              </span>
              <span className="shrink-0 font-bold tabular-nums text-[#0f172a]">
                {formatINR(q.lines.reduce((s, l) => s + l.qty * l.rate, 0) + (q.charges ?? []).reduce((s, c) => s + c.amount, 0))}
              </span>
              <ChevronRight size={17} strokeWidth={2} className="shrink-0 text-[#94a3b8]" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
