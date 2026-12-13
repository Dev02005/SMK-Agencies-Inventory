import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getBanners } from "@/lib/data";
import { BannersManager } from "./banners-manager";

export const metadata: Metadata = { title: "Customer banners" };

/** Settings › Customer banners: the admin's advertisements on the customer portal (customers, dealers, sub-dealers). */
export default function BannersSettingsPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px] space-y-4">
      <PageHeader
        back={<BackLink href="/settings">Settings</BackLink>}
        title="Customer banners"
        subtitle="Advertisements at the top of every customer's, dealer's and sub-dealer's portal page"
      />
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
