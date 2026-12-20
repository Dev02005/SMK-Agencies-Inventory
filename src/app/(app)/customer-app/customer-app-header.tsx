import type { ReactNode } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { SubNav } from "@/components/ui/sub-nav";

/** The title and the tabs over every Customer app page. */
export function CustomerAppHeader({ actions }: { actions?: ReactNode }) {
  return (
    <>
      <PageHeader title="Customer app" subtitle="What customers, dealers and sub-dealers see when they sign in to their page" actions={actions} />
      <SubNav
        label="Customer app"
        items={[
          // The owner's order: what customers see first (banners), then how products are grouped, then the products.
          { href: "/customer-app/banners", label: "Banners", roles: ["owner"] },
          { href: "/customer-app/categories", label: "Categories" },
          { href: "/customer-app", label: "Products & prices" },
          { href: "/customer-app/offers", label: "Offers", roles: ["owner"] },
          { href: "/customer-app/loyalty", label: "Loyalty points", roles: ["owner"] },
          { href: "/customer-app/preview", label: "Preview" },
        ]}
      />
    </>
  );
}
