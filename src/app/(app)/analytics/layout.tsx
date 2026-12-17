import type { ReactNode } from "react";
import { SubNav } from "@/components/ui/sub-nav";

export default function AnalyticsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SubNav
        label="Analytics"
        items={[
          { href: "/analytics", label: "Overview" },
          { href: "/analytics/sales", label: "Sales" },
          { href: "/analytics/employees", label: "Employees" },
        ]}
      />
      {children}
    </>
  );
}
