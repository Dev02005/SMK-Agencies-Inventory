import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getBanners } from "@/lib/data";
import { CustomerAppHeader } from "../customer-app-header";
import { BannersManager } from "./banners-manager";

export const metadata: Metadata = { title: "Banners · Customer app" };

/** Customer app › Banners: the owner's advertisements at the top of every customer's, dealer's and sub-dealer's page. */
export default function BannersPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[1100px] space-y-4">
      <CustomerAppHeader />
      <RoleGuard roles={["owner"]}>
        <Suspense fallback={<ListSkeleton rows={4} />}>
          <Content />
        </Suspense>
      </RoleGuard>
    </div>
  );
}

async function Content() {
  return <BannersManager banners={await getBanners()} />;
}
