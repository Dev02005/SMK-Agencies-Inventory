import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton, StatCard, StatRow } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { getBanners, getCatalogueProducts, getProductCategories } from "@/lib/data";
import { CustomerAppHeader } from "./customer-app-header";
import { ProductsTable } from "./products-table";

export const metadata: Metadata = { title: "Customer app" };

/** Customer app › Products & prices: every product as customers see it, its price, stock and whether it is shown. */
export default function CustomerAppPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[1100px] space-y-4">
      <CustomerAppHeader
        actions={
          <ButtonLink href="/customer-app/products/new" icon={Plus}>
            Add product
          </ButtonLink>
        }
      />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <Products />
      </Suspense>
    </div>
  );
}

async function Products() {
  const [products, categories, banners] = await Promise.all([getCatalogueProducts(), getProductCategories(), getBanners({ shown: true })]);
  const hiddenCategories = new Set(categories.filter((c) => !c.shown).map((c) => c.name.toLowerCase()));
  const seen = products.filter((p) => p.active && !p.hidden && !hiddenCategories.has(p.category.toLowerCase()));
  const outOfStock = seen.filter((p) => !p.inStock).length;
  const noPrice = seen.filter((p) => !p.price).length;

  return (
    <>
      <StatRow label="What customers see">
        <StatCard label="Shown to customers" value={`${seen.length} of ${products.length}`} hint="products on their page" tone="good" />
        <StatCard label="Out of stock" value={String(outOfStock)} hint="they can't order these" tone={outOfStock > 0 ? "danger" : undefined} />
        <StatCard label="No price yet" value={String(noPrice)} hint="shown as “Ask for price”" tone={noPrice > 0 ? "warning" : undefined} />
        <StatCard label="Banners shown" value={String(banners.length)} hint="at the top of their page" />
      </StatRow>
      <ProductsTable products={products} categories={categories} />
    </>
  );
}
