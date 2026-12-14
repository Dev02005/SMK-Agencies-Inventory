"use client";

import { LoaderCircle, ShoppingCart } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { filledLines, ItemLines, newLine, toNumber, type ItemLine } from "@/components/forms/item-lines";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, inputClass } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { Product } from "@/lib/data/types";
import { todayISO } from "@/lib/format";
import { placeOrder } from "./actions";

/**
 * The customer's own order: items and quantities, when they need it and where. It goes to us as "Waiting approval";
 * we approve it and send the goods.
 */
export function PlaceOrder({ products }: { products: Product[] }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [lines, setLines] = useState<ItemLine[]>(() => [newLine(1, products[0])]);
  const [deliverBy, setDeliverBy] = useState("");
  const [destination, setDestination] = useState("");
  const [remarks, setRemarks] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function send() {
    const items = filledLines(lines).map((l) => ({ productId: l.productId, qty: toNumber(l.qty) }));
    if (items.length === 0) {
      setProblem("Choose an item and enter how much you need.");
      return;
    }
    setProblem(null);
    startTransition(async () => {
      const result = await placeOrder({ lines: items, deliverBy: deliverBy || undefined, destination, remarks });
      if (!result.ok) {
        setProblem(result.problem);
        return;
      }
      toast(`Order #${result.orderNo} sent. We'll confirm it soon.`);
      setLines([newLine(1, products[0])]);
      setDeliverBy("");
      setDestination("");
      setRemarks("");
      router.refresh();
    });
  }

  return (
    <section aria-labelledby={`${id}-title`} className="surface p-5 md:p-6" data-export-skip>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
          <ShoppingCart size={19} strokeWidth={1.9} aria-hidden />
        </span>
        <div>
          <h2 id={`${id}-title`} className="text-[17px] font-semibold tracking-[-0.3px] text-ink">
            Place an order
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-secondary">Tell us what you need. We&apos;ll confirm it and send it. You earn 10 loyalty points with every order.</p>
        </div>
      </div>

      <div className="mt-4 space-y-4">
        <ItemLines lines={lines} onChange={setLines} products={products} withRate={false} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Need it by" htmlFor={`${id}-by`} hint="Optional">
            <DatePicker id={`${id}-by`} label="Need it by" value={deliverBy} onChange={setDeliverBy} min={todayISO()} clearable />
          </Field>
          <Field label="Deliver to" htmlFor={`${id}-to`} hint="Optional: village or site">
            <input id={`${id}-to`} className={inputClass} value={destination} maxLength={120} onChange={(e) => setDestination(e.target.value)} />
          </Field>
        </div>
        <Field label="Note for us" htmlFor={`${id}-note`} hint="Optional">
          <input id={`${id}-note`} className={inputClass} value={remarks} maxLength={300} onChange={(e) => setRemarks(e.target.value)} />
        </Field>
        {problem && (
          <p role="alert" className="text-[14px] text-danger">
            {problem}
          </p>
        )}
        <button
          type="button"
          onClick={send}
          disabled={pending}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0c192c] px-5 text-[15px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 sm:w-auto"
        >
          {pending && <LoaderCircle size={17} className="animate-spin" aria-hidden />}
          {pending ? "Sending…" : "Send order"}
        </button>
      </div>
    </section>
  );
}
