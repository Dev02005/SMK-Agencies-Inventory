import { LorryMeta, LorryStateChip, LorryTitle } from "@/components/lorries/lorry-bits";
import { LorryProgress } from "@/components/lorries/lorry-progress";
import { lorryMissing, receivedDate, soldBills } from "@/lib/lorries";
import { SectionCard } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { DataTools } from "@/components/ui/data-tools";
import { UrlFilterSort } from "@/components/ui/filter-sort";
import { JumpToRecentButton } from "@/components/ui/jump-to-recent";
import { UrlSearch } from "@/components/ui/url-search";
import { ExportTable } from "@/components/ui/export-table";
import { getFirms, getLorries, getParties, getProducts } from "@/lib/data";
import { defaultPresets, inDateFilter, salesPresets } from "@/lib/date-filter";
import { cn } from "@/lib/cn";
import { formatDate, formatINR } from "@/lib/format";
import { lorryCost, lorryLeft, lorrySaleValue, lorryState, type LorryState } from "@/lib/lorries";
import { pageDateFilter } from "@/lib/page-dates";
import { describeQuantities, lineMT, sumQuantities } from "@/lib/quantities";
import { isBuyer } from "@/lib/party-kinds";
import { variantOf } from "@/lib/product-options";
import { toMT, unitLabel } from "@/lib/sales";
import { buildInvoiceMessage } from "@/lib/whatsapp/templates";
import { whatsappUrl } from "@/lib/whatsapp/url";
import { LorryBrandGroup } from "./lorry-brand-group";

const tabs: { value: LorryState; label: string }[] = [
  { value: "selling", label: "Selling lorries" },
  { value: "sold", label: "Sold out lorries" },
];

/**
 * The lorries, filtered by dates (today first on the main page, this month on See all; no All dates, as on every list), selling or sold out, and the
 * search; the main page also has the See all button.
 */
export async function Lorries({ searchParams, recent = false }: { searchParams: Promise<Record<string, string | string[] | undefined>>; recent?: boolean }) {
  const presets = recent ? salesPresets : defaultPresets;
  const [all, products, dates, firms, params, allParties] = await Promise.all([
    getLorries(),
    getProducts(),
    pageDateFilter(searchParams, presets),
    getFirms(),
    searchParams,
    getParties(),
  ]);

  const parties = allParties
    .filter((p) => p.kind === "cash" || isBuyer(p.kind))
    .map((p) => ({
      id: p.id,
      name: p.name,
      place: p.place,
      kind: p.kind,
      creditLimit: p.creditLimit,
      outstanding: Math.max(p.balance, 0),
      mobile: p.mobile,
    }));

  // Two lists: lorries still selling (the default) and lorries sold out.
  const show: LorryState = params.show === "sold" ? "sold" : "selling";
  // The sale bills dated in the period; a lorry shows when it was bought then or sold any of these.
  const billsIn = (l: (typeof all)[number]) => soldBills(l).filter((b) => inDateFilter(b.date, dates));
  // Lorries count from the day the truck was received, not the invoice date.
  const dated = all.filter((l) => dates.kind === "all" || inDateFilter(receivedDate(l), dates) || billsIn(l).length > 0);
  const count = (state: LorryState) => dated.filter((l) => lorryState(l) === state).length;
  const newestFirst = params.sort === "newest";
  // Search: truck, company, invoice, driver's phone, and each bill's number, buyer and place.
  const q = (typeof params.q === "string" ? params.q : "").trim().toLowerCase();
  const matches = (l: (typeof all)[number]) =>
    !q ||
    [l.lorryNo, l.companyName, l.invoiceNo, l.driverMobile, firms.find((f) => f.id === l.firmId)?.name, ...soldBills(l).flatMap((b) => [b.billNo, b.soldTo, b.cashName, b.place])]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(q);
  const lorries = dated
    .filter((l) => lorryState(l) === show && matches(l))
    .sort((a, b) => (newestFirst ? -1 : 1) * (receivedDate(a).localeCompare(receivedDate(b)) || a.id.localeCompare(b.id)));
  const firmName = (id?: string) => firms.find((f) => f.id === id)?.name;

  // Each sale bill's WhatsApp message (English, then Telugu): items, amount, lorry number and, for a saved
  // customer, their balance with us; sent to the customer's mobile when one is saved.
  const sharesFor = (l: (typeof all)[number]) =>
    Object.fromEntries(
      (l.sale?.bills ?? [])
        .filter((b) => b.billNo)
        .map((b) => {
          const party = allParties.find((p) => p.id === b.partyId || (b.soldTo && p.name.trim().toLowerCase() === b.soldTo.trim().toLowerCase()));
          const credit = party && party.kind !== "cash" ? party : undefined;
          const mobile = (credit?.mobile ?? b.cashMobile ?? "").replace(/\D/g, "").slice(-10);
          const text = buildInvoiceMessage(
            {
              billNo: b.billNo,
              partyName: credit?.name ?? b.cashName ?? b.soldTo ?? "Customer",
              partyMobile: mobile,
              items: b.lines.map((x) => {
                const product = products.find((p) => p.id === x.productId);
                return { name: product?.name ?? "Item", qty: x.qty, unit: unitLabel[product?.unit ?? "bag"] ?? "bags" };
              }),
              total: b.amount,
              vehicleNo: l.lorryNo,
              date: formatDate(b.date ?? l.sale?.updatedOn ?? receivedDate(l)),
              balanceAfter: credit?.balance,
            },
            firms.find((f) => f.id === l.firmId) ?? firms[0],
          );
          return [b.billNo, { href: whatsappUrl(text, mobile), toNumber: mobile.length === 10 }];
        }),
    );

  // One table per brand (company), A to Z, matching how Godown sales groups bills by godown: closed until tapped,
  // each header showing the brand's top items, bills and amount, and tonnes out in the chosen dates.
  const productName = (id: string) => products.find((p) => p.id === id)?.name ?? "Item";
  const groups = [...new Set(lorries.map((l) => l.companyName))]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ name, lorries: lorries.filter((l) => l.companyName === name) }));
  // Per-product lines, unlike billsIn/soldBills which flattens qty to one number for the simple lists.
  const rawBillsIn = (l: (typeof all)[number]) => (l.sale?.bills ?? []).filter((b) => inDateFilter(b.date, dates));
  const billsOf = (group: (typeof groups)[number]) => group.lorries.flatMap(rawBillsIn);
  const tonnesOut = (bills: ReturnType<typeof billsOf>) => {
    const q = sumQuantities(bills.flatMap((b) => b.lines), products);
    return Math.round((q.cementMT + q.steelMT) * 100) / 100;
  };
  const amountOf = (bills: ReturnType<typeof billsOf>) => bills.reduce((s, b) => s + b.amount, 0);
  const topItems = (bills: ReturnType<typeof billsOf>) => {
    const qty = new Map<string, number>();
    for (const l of bills.flatMap((b) => b.lines)) qty.set(l.productId, (qty.get(l.productId) ?? 0) + l.qty);
    const top = [...qty]
      .map(([id, n]) => ({ id, n, p: products.find((x) => x.id === id) }))
      .sort((a, b) => toMT(b.n, b.p?.unit ?? "bag") - toMT(a.n, a.p?.unit ?? "bag") || b.n - a.n)
      .slice(0, 3);
    // "PPC" alone, unless two brands' PPC are both in the top three.
    const short = top.map((t) => (t.p ? variantOf(t.p) : productName(t.id)));
    return top.map((t, i) => ({ id: t.id, label: short.filter((x) => x === short[i]).length > 1 ? productName(t.id) : short[i], qty: lineMT(t.n, t.p) }));
  };
  const outSuffix = `out${dates.kind === "all" ? "" : dates.kind === "today" ? " today" : dates.kind === "yesterday" ? " yesterday" : `, ${dates.label}`}`;

  return (
    <div className="space-y-4">
      {/* One Filter & sort button: dates, selling or sold out, and the order. */}
      <DataTools
        title="Lorry sales"
        presets={presets}
        filters={
          <>
            <UrlFilterSort
              presets={presets}
              result={`Show ${lorries.length} ${lorries.length === 1 ? "lorry" : "lorries"}`}
              filters={[
                { param: "show", title: "Lorries", options: tabs.map((t) => ({ value: t.value, label: `${t.label} (${count(t.value)})` })) },
                { param: "sort", title: "Sort by", options: [{ value: "oldest", label: "Oldest first" }, { value: "newest", label: "Newest first" }] },
              ]}
            />
            {recent && <JumpToRecentButton href="/sales/lorries/all" what="lorry sales" />}
          </>
        }
      >
        <UrlSearch placeholder="Search truck, company, bill or buyer" className="min-w-0 flex-1 md:w-80 md:flex-none" />
      </DataTools>
      <h2 className="text-[15px] font-semibold text-ink">
        {show === "sold" ? "Sold out lorries" : "Selling lorries"} <span className="font-normal tabular-nums text-ink-secondary">{lorries.length}</span>
      </h2>
      {/* What Download gives: the lorry sale bills in the chosen dates, only lorry sales. */}
      <ExportTable
        title="Lorry sale bills"
        columns={["Date", "Bill no.", "Truck number", "Company", "Customer", "Place", "Phone", "Bags", "Amount"]}
        rows={lorries.flatMap((l) =>
          billsIn(l).map((b) => {
            const p = parties.find((x) => x.id === b.partyId || (b.soldTo && x.name.toLowerCase() === b.soldTo.toLowerCase()));
            return [
              b.date ? formatDate(b.date) : "",
              b.billNo,
              l.lorryNo,
              l.companyName,
              p?.name ?? b.cashName ?? b.soldTo ?? "",
              p?.place ?? b.place ?? "",
              p?.mobile ?? b.cashMobile ?? "",
              b.qty,
              formatINR(b.amount),
            ];
          }),
        )}
      />
      {lorries.length === 0 && (
        <SectionCard>
          {all.length === 0
            ? "No lorries yet. Add one under Purchases › Lorry."
            : show === "selling"
              ? dates.kind === "all" ? "No lorry is selling right now." : "No lorry selling for these dates."
              : dates.kind === "all" ? "No lorry has sold out yet." : "No lorry sold out on these dates."}
          {q && " Try another search."}
        </SectionCard>
      )}
      {groups.map((g) => {
        const bills = billsOf(g);
        return (
          <LorryBrandGroup
            key={g.name}
            name={g.name}
            bills={bills.length}
            amount={amountOf(bills)}
            tonnesOut={tonnesOut(bills)}
            outSuffix={outSuffix}
            topItems={topItems(bills)}
          >
            {g.lorries.map((l) => {
              const cost = lorryCost(l);
              const value = l.sold?.value ?? lorrySaleValue(l);
              const left = lorryLeft(l).filter((x) => x.qty > 0);
              return (
                <SectionCard key={l.id} title={<LorryTitle lorry={l} />} action={<LorryStateChip lorry={l} />}>
                  <LorryMeta lorry={l} firmName={firmName(l.firmId)} />
                  <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <Figure label="Came on it" value={describeQuantities(l.lines, products)} />
                    <Figure label={l.sold ? "Sold out on" : "Left on it"} value={l.sold ? formatDate(l.sold.on) : left.length ? describeQuantities(left, products) : "Nothing"} />
                    <Figure label={l.sold ? "Sold for" : "Sold so far"} value={formatINR(value)} strong />
                    {/* Margin only once it is sold out: before that the sale so far is set against the whole lorry's invoice. */}
                    {cost && l.sold ? <Figure label="Margin" value={formatINR(l.sold.value - cost)} tone={l.sold.value >= cost ? "good" : "danger"} /> : null}
                  </dl>
                  <div className="mt-4">
                    <LorryProgress loaded={l.lines} sold={(pid) => l.sale?.lines.find((x) => x.productId === pid)?.qty ?? 0} products={products} bills={billsIn(l)} parties={parties} editHref={`/sales/lorries/${l.id}`} lorryId={l.id} shares={sharesFor(l)} />
                  </div>
                  {lorryMissing(l).length > 0 && (
                    <p className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">Missing: {lorryMissing(l).join(", ")}</p>
                  )}
                  {l.sale?.notes && <p className="mt-2 text-[13px] text-ink-secondary">{l.sale.notes}</p>}
                  <ButtonLink href={`/sales/lorries/${l.id}`} variant={l.sold ? "secondary" : "primary"} className="mt-4">
                    {l.sold ? "View or correct" : "Update sale"}
                  </ButtonLink>
                </SectionCard>
              );
            })}
          </LorryBrandGroup>
        );
      })}
    </div>
  );
}

function Figure({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: "good" | "danger" }) {
  return (
    <div>
      <dt className="text-[13px] text-ink-secondary">{label}</dt>
      <dd className={cn("text-[15px] tabular-nums", strong && "text-[17px] font-semibold", tone === "good" ? "text-good" : tone === "danger" ? "text-danger" : "text-ink")}>{value}</dd>
    </div>
  );
}
