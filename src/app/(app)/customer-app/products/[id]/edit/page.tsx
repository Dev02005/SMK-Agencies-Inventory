import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getProductCategories, getProducts } from "@/lib/data";
import { brandsByCategory } from "../../../brands";
import { ProductForm } from "../../../product-form";

export const metadata: Metadata = { title: "Edit product" };

export default function EditProductPage({ params }: PageProps<"/customer-app/products/[id]/edit">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Form params={params} />
      </Suspense>
    </div>
  );
}

async function Form({ params }: { params: PageProps<"/customer-app/products/[id]/edit">["params"] }) {
  const [{ id }, products, categories] = await Promise.all([params, getProducts(), getProductCategories()]);
  const product = products.find((p) => p.id === id);
  if (!product) notFound();
  return (
    <>
      <PageHeader back={<BackLink href="/customer-app">Customer app</BackLink>} title={`Edit ${product.name}`} />
      <ProductForm product={product} categories={categories.map((c) => c.name)} brands={brandsByCategory(products)} />
    </>
  );
}
