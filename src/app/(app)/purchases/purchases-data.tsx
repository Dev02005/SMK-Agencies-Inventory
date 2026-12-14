import { getFirms, getGodowns, getProducts, getPurchases } from "@/lib/data";
import { PurchasesList } from "./purchases-list";

/** Godown purchases (waiting ones too) for the list; `recent` for the main page. */
export async function PurchasesData({ recent = false }: { recent?: boolean }) {
  const [all, products, godowns, firms] = await Promise.all([getPurchases({ pending: true }), getProducts(), getGodowns(), getFirms()]);
  // Lorries sold straight off the truck are under Lorry purchases.
  const purchases = all.filter((p) => !p.onLorry);
  const godownNames = Object.fromEntries(godowns.map((g) => [g.id, g.name]));

  return <PurchasesList purchases={purchases} products={products} firms={firms} godownNames={godownNames} recent={recent} />;
}
