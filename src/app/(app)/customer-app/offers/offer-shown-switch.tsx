"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { setOfferShownAction } from "./actions";

/** Shows or hides an offer on the customer app straight from the list. */
export function OfferShownSwitch({ id, shown, title }: { id: string; shown: boolean; title: string }) {
  const router = useRouter();
  const toast = useToast();
  const [on, setOn] = useState(shown);
  const [pending, start] = useTransition();
  return (
    <Switch
      label={on ? "Shown" : "Hidden"}
      aria-label={`Show “${title}” to customers`}
      checked={on}
      className="w-auto gap-2.5 py-0"
      onChange={(next) => {
        if (pending) return;
        setOn(next);
        start(async () => {
          const result = await setOfferShownAction(id, next);
          if (!result.ok) {
            setOn(!next);
            toast(result.problem, "error");
            return;
          }
          toast(next ? `“${title}” is shown to customers` : `“${title}” is hidden`);
          router.refresh();
        });
      }}
    />
  );
}
