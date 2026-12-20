import { getCurrentUser, getGodowns, getMyGodowns, getParties, getProducts, getStockBalances, getToday, getVehicles } from "@/lib/data";
import { isBuyer } from "@/lib/party-kinds";
import { partyOptions } from "@/lib/party-options";
import { TransferForm, type TransferFormInitial } from "./transfer-form";

/** Loads what the transfer form needs (godowns, stock, parties, vehicles) and shows it, new or for editing. */
export async function FormFor({ kind, initial }: { kind: "self" | "others"; initial?: TransferFormInitial }) {
  const [today, me, mine, godowns, products, balances, parties, vehicles] = await Promise.all([
    getToday(),
    getCurrentUser(),
    getMyGodowns(),
    getGodowns(),
    getProducts(),
    getStockBalances(),
    getParties(),
    getVehicles(),
  ]);
  // On an edit the record's own godown stays in the list even when it's not one of the editor's.
  const fromGodowns = [...mine, ...(initial && !mine.some((g) => g.id === initial.godownId) ? godowns.filter((g) => g.id === initial.godownId) : [])];
  return (
    <TransferForm
      kind={kind}
      today={today}
      fromGodowns={fromGodowns.map((g) => ({ id: g.id, name: g.name }))}
      allGodowns={godowns.map((g) => ({ id: g.id, name: g.name }))}
      products={products.filter((p) => p.active || initial?.lines.some((l) => l.productId === p.id))}
      stock={balances.filter((b) => b.qty > 0).map((b) => ({ godownId: b.godownId, productId: b.productId, qty: b.qty }))}
      // Anyone we deal with except walk-in cash: customers, sub-dealers, other dealers.
      parties={partyOptions(parties.filter((p) => p.kind !== "cash" && isBuyer(p.kind)))}
      vehicles={vehicles.map((v) => v.number || v.label).filter(Boolean)}
      canSetReceived={me.role === "owner"}
      initial={initial}
    />
  );
}
