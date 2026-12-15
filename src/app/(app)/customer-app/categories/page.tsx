import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { getProductCategories } from "@/lib/data";
import { CustomerAppHeader } from "../customer-app-header";
import { CategoriesManager } from "./categories-manager";

export const metadata: Metadata = { title: "Categories · Customer app" };

/** Customer app › Categories: add, rename, reorder, show or hide, and delete the product categories. */
export default function CategoriesPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[1100px] space-y-4">
      <CustomerAppHeader />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  return <CategoriesManager categories={await getProductCategories()} />;
}
