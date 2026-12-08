import * as base from "./masters";
import type { Sale, VehicleLoad } from "./types";

/**
 * Sample (mock) suspense loads and bills waiting for approval, so the owner can try those screens. Delete this file's
 * use (set MOCK_DATA to false, or remove the file and its imports in index.ts) when the owner says.
 *
 * They are built here on every read and never saved: their ids start with "mock-", they show a "Sample" chip, and only
 * the suspense-load and sales lists, a bill's page and the home cards show them. Stock, ledgers, balances and ageing
 * read the saved records only, and every save refuses a "mock-" id.
 */
export const MOCK_DATA = true;

export const isMockId = (id: string | undefined) => Boolean(id?.startsWith("mock-"));

/** "YYYY-MM-DD" a few days before `today`. */
function daysBefore(today: string, days: number) {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/** The godown and items the samples use: our own first godown and its first bag and kg items. */
function picks() {
  const godown = base.godowns.find((g) => g.own) ?? base.godowns[0];
  const bags = base.products.filter((p) => p.active && p.unit === "bag");
  const kg = base.products.find((p) => p.active && p.unit === "kg");
  return { godown, bags, kg };
}

export function mockVehicleLoads(today: string): VehicleLoad[] {
  const { godown, bags, kg } = picks();
  if (!MOCK_DATA || !godown || bags.length === 0) return [];
  const second = bags[1] ?? bags[0];
  return [
    {
      id: "mock-load-1",
      loadNo: 901,
      date: today,
      godownId: godown.id,
      vehicleNo: "AP 00 MK 1001",
      rented: false,
      driver: { name: "Sample driver" },
      lines: [
        { productId: bags[0].id, qty: 120 },
        { productId: second.id, qty: 80 },
      ],
      note: "Sample load to try the screens",
      createdBy: "mock",
      sample: true,
    },
    {
      id: "mock-load-2",
      loadNo: 902,
      date: daysBefore(today, 1),
      godownId: godown.id,
      vehicleNo: "AP 00 MK 2002",
      rented: true,
      driver: { name: "Sample rented driver" },
      lines: kg ? [{ productId: kg.id, qty: 750 }] : [{ productId: bags[0].id, qty: 60 }],
      createdBy: "mock",
      sample: true,
    },
    {
      id: "mock-load-3",
      loadNo: 903,
      date: daysBefore(today, 2),
      godownId: godown.id,
      vehicleNo: "AP 00 MK 3003",
      rented: false,
      driver: { name: "Sample driver" },
      lines: [{ productId: second.id, qty: 150 }],
      createdBy: "mock",
      assigned: { partyId: "mock-party-c", saleId: "mock-sale-billed", date: daysBefore(today, 1) },
      sample: true,
      samplePartyName: "Sample customer C",
    },
  ];
}

export function mockSales(today: string): Sale[] {
  const { godown, bags } = picks();
  if (!MOCK_DATA || !godown || bags.length === 0) return [];
  const second = bags[1] ?? bags[0];
  const sale = (id: string, partyName: string, date: string, lines: { productId: string; qty: number }[]): Sale => ({
    id,
    partyId: `mock-party-${id}`,
    billDate: date,
    source: "godown",
    godownId: godown.id,
    transportMode: "EX",
    transportCharge: 0,
    unloadingCharge: 0,
    otherCharge: 0,
    discountAmount: 0,
    subtotal: 0,
    total: 0,
    status: "pending_approval",
    createdBy: "mock",
    lines: lines.map((l) => ({ ...l, rate: 0 })),
    remarks: "Sample bill to try approving",
    sample: true,
    samplePartyName: partyName,
  });
  return [
    sale("mock-sale-1", "Sample customer A", today, [{ productId: bags[0].id, qty: 50 }]),
    sale("mock-sale-2", "Sample customer B", daysBefore(today, 1), [
      { productId: bags[0].id, qty: 20 },
      { productId: second.id, qty: 30 },
    ]),
  ];
}

export const SAMPLE_REFUSAL = {
  load: "This is a sample load (mock data), so it can't be billed or cancelled.",
  sale: "This is a sample bill (mock data), so it can't be approved, rejected, changed or deleted.",
};
