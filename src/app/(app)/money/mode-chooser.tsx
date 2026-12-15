import { Banknote, ChevronRight, Landmark } from "lucide-react";
import Link from "next/link";

/** "cash" or "bank" from the address (?mode=), or undefined when it doesn't say. */
export function modeFrom(value: string | string[] | undefined): "cash" | "bank" | undefined {
  return value === "cash" || value === "bank" ? value : undefined;
}

/**
 * Opened without saying cash or bank (Quick add, the field staff's home): two choices first, so the form itself never
 * shows both.
 */
export function ModeChooser({ kind }: { kind: "receipt" | "payment" }) {
  const base = kind === "receipt" ? "/money/receipts/new" : "/money/payments/new";
  const word = kind === "receipt" ? "receipt" : "payment";
  const options = [
    { mode: "cash", label: `Cash ${word}`, hint: kind === "receipt" ? "Money received in cash" : "Money paid in cash", icon: Banknote, tone: "bg-good-soft text-good" },
    { mode: "bank", label: `Bank ${word}`, hint: kind === "receipt" ? "Money received into a bank account" : "Money paid from a bank account", icon: Landmark, tone: "bg-accent-soft text-accent" },
  ];
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {options.map((o) => (
        <li key={o.mode}>
          <Link href={`${base}?mode=${o.mode}`} className="surface flex items-center gap-3 p-5 transition-colors hover:bg-card-subtle">
            <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${o.tone}`}>
              <o.icon size={21} strokeWidth={1.9} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold text-ink">{o.label}</span>
              <span className="block text-[13px] text-ink-secondary">{o.hint}</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-ink-tertiary" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
