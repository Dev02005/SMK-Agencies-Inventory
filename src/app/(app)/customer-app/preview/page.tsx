import { ShoppingCart } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { getBanners, getCustomerCatalogue, getFirm } from "@/lib/data";
import { BannerPanel } from "@/app/portal/banner-panel";
import { Catalogue } from "@/app/portal/catalogue";
import { CustomerAppHeader } from "../customer-app-header";
import { PreviewFrame } from "./preview-frame";
import { PreviewTabs } from "./preview-tabs";

export const metadata: Metadata = { title: "Preview · Customer app" };

/** Customer app › Preview: the customer's page as they see it, built from the same parts as the portal. */
export default function PreviewPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[1100px] space-y-4">
      <CustomerAppHeader />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Preview />
      </Suspense>
    </div>
  );
}

async function Preview() {
  const [firm, banners, catalogue] = await Promise.all([getFirm(), getBanners({ shown: true }), getCustomerCatalogue()]);
  const orderable = catalogue.flatMap((c) => c.products).filter((p) => p.inStock);
  const empty = (text: string) => <p className="rounded-xl border border-dashed border-divider px-4 py-3 text-center text-[13px] text-ink-tertiary">{text}</p>;
  return (
    <PreviewFrame>
      {/* The customer page's short header, with a sample customer in place of their name and balance. */}
      <header className="relative overflow-hidden bg-gradient-to-br from-[#03201e] via-[#06302c] to-[#021614] px-4 pb-5 pt-4 text-white md:px-8">
        <div className="blueprint-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <div className="relative flex items-center gap-2.5">
          <Image src="/logo-mark-clear.png" alt="" width={40} height={40} className="size-9 shrink-0 object-contain" />
          <p className="truncate text-[14px] font-bold tracking-tight">{firm.name}</p>
        </div>
        <div className="relative mt-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#fbbf24]">Sub-dealer account</p>
            <p className="mt-1 font-serif text-[24px] leading-tight">
              Namaste, <span className="italic text-[#fcd34d]">Customer</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-[12px] text-slate-300/80">You owe us</p>
            <p className="text-[26px] font-semibold leading-tight tabular-nums">₹ —</p>
          </div>
        </div>
      </header>

      <PreviewTabs
        home={
          <>
            <BannerPanel banners={banners} />
            {banners.length === 0 && empty("No banners shown. Add one under Banners.")}
            <div className="grid grid-cols-2 gap-2.5">
              {["Order goods", "My purchases", "Pay us", "WhatsApp us"].map((label) => (
                <div key={label} className="surface p-3 text-[13.5px] font-semibold text-ink">
                  {label}
                  {label === "Order goods" && <span className="block text-[12px] font-normal text-ink-secondary">{orderable.length} in stock</span>}
                </div>
              ))}
            </div>
            {empty("Their orders and recent purchases show below, from their own account.")}
          </>
        }
        products={
          <>
            <Catalogue groups={catalogue} />
            {catalogue.length === 0 && empty("No products shown to customers.")}
            <section className="surface p-4" aria-label="Place an order (preview)">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                  <ShoppingCart size={19} strokeWidth={1.9} aria-hidden />
                </span>
                <div>
                  <h2 className="text-[16px] font-semibold tracking-[-0.3px] text-ink">Place an order</h2>
                  <p className="mt-0.5 text-[13px] text-ink-secondary">
                    {orderable.length === 0 ? "Nothing can be ordered: no product is shown and in stock." : `They can order ${orderable.length} ${orderable.length === 1 ? "product" : "products"}: the ones shown and in stock.`}
                  </p>
                </div>
              </div>
            </section>
          </>
        }
      />
    </PreviewFrame>
  );
}
