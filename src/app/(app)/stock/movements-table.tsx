import { DataTable } from "@/components/ui/data-table";
import { damageLine, withDamage, type DamageKind, type DamageLine } from "@/lib/damaged-bags";
import type { Product, StockMovement } from "@/lib/data/types";
import { formatDate, formatShortDate } from "@/lib/format";
import { lineQty } from "@/lib/quantities";

type Movement = StockMovement & { line?: DamageLine };

/** Newest first: by day, then by when it was saved (the id carries the time). */
export const newestFirst = (a: StockMovement, b: StockMovement) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);

/** The stock movements table (Godown stock and Stock › Movements): day, item, godown, what it was against, in / out. */
export function MovementsTable({ movements, products, godowns, empty }: { movements: Movement[]; products: Product[]; godowns: { id: string; name: string }[]; empty: string }) {
  const product = (id: string) => products.find((p) => p.id === id);
  // "Maha PPC (Torn)" and "Maha PPC (Clotted)": each kind of damaged bag kept apart from the good stock.
  const itemName = (m: { productId: string; damaged?: boolean; damage?: DamageKind; line?: DamageLine }) =>
    withDamage(product(m.productId)?.name ?? "Unknown product", m.line ?? damageLine(m));
  const godownName = (id: string) => godowns.find((g) => g.id === id)?.name;
  const qty = (m: Movement) => (
    <span className={m.qty > 0 ? "text-good" : undefined}>
      {m.qty > 0 ? "+" : "−"} {lineQty(Math.abs(m.qty), product(m.productId))}
    </span>
  );
  return (
    <DataTable
      rows={movements}
      empty={empty}
      rowKey={(m) => m.id}
      mobile={(m) => ({ title: itemName(m), subtitle: `${formatShortDate(m.date)} · ${godownName(m.godownId)} · ${m.ref}`, value: qty(m) })}
      columns={[
        { key: "date", header: "Date", cell: (m) => formatDate(m.date), className: "whitespace-nowrap" },
        { key: "product", header: "Product", cell: (m) => itemName(m) },
        { key: "godown", header: "Godown", cell: (m) => godownName(m.godownId), className: "text-ink-secondary" },
        { key: "ref", header: "Against", cell: (m) => m.ref, className: "text-ink-secondary" },
        { key: "qty", header: "In / out", align: "right", cell: qty },
      ]}
    />
  );
}
