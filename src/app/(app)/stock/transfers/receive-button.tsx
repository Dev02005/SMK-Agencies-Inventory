"use client";

import { PackageCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useToast } from "@/components/ui/toast";
import { receiveTransferAction } from "./actions";

/** Marks a self transfer received today: its stock joins the receiving godown. */
export function ReceiveButton({ id, number, today }: { id: string; number: number; today: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        start(async () => {
          const result = await receiveTransferAction(id, today);
          if (!result.ok) {
            toast(result.problem, "error");
            return;
          }
          toast(`Transfer #${number} received`);
          router.refresh();
        });
      }}
      className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
    >
      <PackageCheck size={15} strokeWidth={2} aria-hidden />
      {pending ? "Saving…" : "Mark received"}
    </button>
  );
}
