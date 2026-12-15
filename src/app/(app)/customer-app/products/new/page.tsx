import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getProductCategories, getProducts } from "@/lib/data";
import { brandsByCategory } from "../../brands";
import { ProductForm } from "../../product-form";

export const metadata: Metadata = { title: "Add product" };

export default function NewProductPage({ searchParams }: PageProps<"/customer-app/products/new">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <PageHeader back={<BackLink href="/customer-app">Customer app</BackLink>} title="Add product" />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/customer-app/products/new">["searchParams"] }) {
  const [{ category }, products, categories] = await Promise.all([searchParams, getProducts(), getProductCategories()]);
  return (
    <ProductForm
      categories={categories.map((c) => c.name)}
      brands={brandsByCategory(products)}
      preselectedCategory={typeof category === "string" ? category : undefined}
    />
  );
}
