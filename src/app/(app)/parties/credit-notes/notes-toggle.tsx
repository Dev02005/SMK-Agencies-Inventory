"use client";

import { usePathname, useRouter } from "next/navigation";
import { Segmented } from "@/components/ui/segmented";

/** Customers or Suppliers, as on the bank pages: switches the log below (kept in the address as ?show=). */
export function NotesToggle({ show }: { show: "customers" | "suppliers" }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <Segmented
      label="Whose notes"
      className="w-full max-w-[360px]"
      value={show}
      onChange={(v) => router.replace(v === "suppliers" ? `${pathname}?show=suppliers` : pathname, { scroll: false })}
      options={[
        { value: "customers", label: "Customers" },
        { value: "suppliers", label: "Suppliers" },
      ]}
    />
  );
}
