"use client";

import { useRouter } from "next/navigation";
import { Segmented } from "@/components/ui/segmented";

/** Offers or Loyalty points: the two halves of the Offers & points tab. */
export function OffersPointsSwitch({ value }: { value: "offers" | "points" }) {
  const router = useRouter();
  return (
    <Segmented
      label="Offers or loyalty points"
      className="w-full max-w-[380px]"
      value={value}
      onChange={(v) => router.push(v === "points" ? "/customer-app/offers/points" : "/customer-app/offers")}
      options={[
        { value: "offers", label: "Offers" },
        { value: "points", label: "Loyalty points" },
      ]}
    />
  );
}
