import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { ExportTable } from "@/components/ui/export-table";
import { PageHeader } from "@/components/ui/page-header";
import { PageSettings } from "@/components/ui/page-settings";
import { RowActions } from "@/components/ui/row-actions";
import { getCurrentUser, getMyGodowns, getProducts, getStockOuts, getToday, getTransfers, type StockOutView, type TransferView } from "@/lib/data";
import type { Product } from "@/lib/data/types";
import { cn } from "@/lib/cn";
import { inDateFilter } from "@/lib/date-filter";
import { formatDate, formatShortDate } from "@/lib/format";
import { pageDateFilter } from "@/lib/page-dates";
import { describeQuantities, lineQty } from "@/lib/quantities";
import { deleteStockOutAction, deleteTransferAction } from "./actions";
import { ReceiveButton } from "./receive-button";

export const metadata: Metadata = { title: "Transfers" };

type Kind = "self" | "others";

/**
 * Stock › Transfers, two kinds: self transfers (our stock moved between our own godowns; it leaves one at once and
 * joins the other when received) and carry forward (stock carried from a godown to someone else, bag count only: it leaves
 * the count, with no bill and no money).
 */
export default function TransfersPage({ searchParams }: PageProps<"/stock/transfers">) {
  return (
    <Suspense fallback={<ListSkeleton rows={6} />}>
      <TransfersContent searchParams={searchParams} />
    </Suspense>
  );
}

async function TransfersContent({ searchParams }: { searchParams: PageProps<"/stock/transfers">["searchParams"] }) {
  const kind: Kind = (await searchParams).kind === "others" ? "others" : "self";
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Transfers"
        settings={<PageSettings keys={["godowns"]} from="/stock/transfers" />}
        subtitle={
          kind === "self"
            ? "Self transfers: our stock moved between our own godowns. It leaves one godown at once and joins the other when received."
            : "Carry forward: stock carried from the selected godown to someone else. Only the bag count moves: no bill, no money."
        }
        actions={<ButtonLink href={kind === "self" ? "/stock/transfers/new" : "/stock/transfers/new?kind=others"}>{kind === "self" ? "New self transfer" : "New carry forward"}</ButtonLink>}
      />
      <nav aria-label="Kind of transfer" className="mb-4 flex flex-wrap gap-2">
        {(
          [
            { value: "self", label: "Self transfers", href: "/stock/transfers" },
            { value: "others", label: "Carry forward", href: "/stock/transfers?kind=others" },
          ] as const
        ).map((t) => (
          <Link
            key={t.value}
            href={t.href}
            aria-current={kind === t.value ? "page" : undefined}
            className={cn(
              "rounded-full border px-4 py-2 text-[14px] font-medium transition-colors",
              kind === t.value ? "border-accent bg-accent-soft text-accent" : "border-hairline bg-card text-ink-secondary hover:text-ink",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <Suspense fallback={<ListSkeleton />}>{kind === "self" ? <SelfTransfers searchParams={searchParams} /> : <OthersTransfers searchParams={searchParams} />}</Suspense>
    </div>
  );
}

/** Item names in bold with their quantity beside, as on godown sales. */
function Items({ lines, products }: { lines: { productId: string; qty: number }[]; products: Product[] }) {
  return (
    <ul className="space-y-0.5">
      {lines.map((l) => {
        const p = products.find((x) => x.id === l.productId);
        return (
          <li key={l.productId} className="flex items-baseline gap-2 whitespace-nowrap">
            <span className="font-medium text-ink">{p?.name ?? "Item"}</span>
            <span className="tabular-nums text-ink-secondary">{lineQty(l.qty, p)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Number over its date, as on godown sales. */
function NoDate({ no, date }: { no: number; date: string }) {
  return (
    <div className="py-0.5">
      <span className="font-medium text-ink">#{no}</span>
      <span className="mt-0.5 block whitespace-nowrap text-ink-secondary">{formatDate(date)}</span>
    </div>
  );
}

async function SelfTransfers({ searchParams }: { searchParams: PageProps<"/stock/transfers">["searchParams"] }) {
  const [all, products, dates, me, mine, today] = await Promise.all([getTransfers(), getProducts(), pageDateFilter(searchParams), getCurrentUser(), getMyGodowns(), getToday()]);
  // On the way ones always show (whatever the dates), so none is forgotten; then the rest in the dates picked.
  const transfers = all.filter((t) => t.status === "in_transit" || inDateFilter(t.date, dates)).sort((a, b) => Number(b.status === "in_transit") - Number(a.status === "in_transit") || a.date.localeCompare(b.date) || a.transferNo - b.transferNo);
  const owner = me.role === "owner";
  const canReceive = (t: TransferView) => t.status === "in_transit" && me.role !== "field" && me.role !== "driver" && mine.some((g) => g.id === t.to);
  const status = (t: TransferView) => (t.status === "received" ? <Chip tone="good">Received {t.receivedOn ? formatShortDate(t.receivedOn) : ""}</Chip> : <Chip tone="warning">On the way</Chip>);
  const actions = (t: TransferView) => (
    <div className="flex items-center justify-end gap-1">
      {canReceive(t) && <ReceiveButton id={t.id} number={t.transferNo} today={today} />}
      {owner && <RowActions what={`Transfer #${t.transferNo}`} editHref={`/stock/transfers/${t.id}/edit`} onDelete={deleteTransferAction.bind(null, t.id)} />}
    </div>
  );
  return (
    <div className="space-y-4">
      <DataTools title="Self transfers" />
      <ExportTable
        title="Self transfers"
        columns={["Transfer no.", "Date", "From godown", "To godown", "Items", "Vehicle", "Status", "Received on", "Note"]}
        rows={transfers.map((t) => [`#${t.transferNo}`, formatDate(t.date), t.fromName, t.toName, describeQuantities(t.lines, products), t.vehicle, t.status === "received" ? "Received" : "On the way", t.receivedOn ? formatDate(t.receivedOn) : "", t.note ?? ""])}
      />
      <DataTable
        rows={transfers}
        empty="No self transfers for these dates."
        rowKey={(t) => t.id}
        mobile={(t) => ({
          title: `${t.fromName} → ${t.toName}`,
          subtitle: `#${t.transferNo} · ${formatShortDate(t.date)} · ${describeQuantities(t.lines, products)}${t.vehicle ? ` · ${t.vehicle}` : ""}`,
          meta: (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {status(t)}
              {actions(t)}
            </div>
          ),
        })}
        columns={[
          { key: "no", header: "No. / date", cell: (t) => <NoDate no={t.transferNo} date={t.date} />, className: "w-[130px]" },
          {
            key: "route",
            header: "From → to",
            cell: (t) => (
              <span className="text-ink">
                {t.fromName} <span className="text-ink-tertiary">→</span> {t.toName}
              </span>
            ),
          },
          { key: "items", header: "Items", cell: (t) => <Items lines={t.lines} products={products} /> },
          { key: "vehicle", header: "Vehicle", cell: (t) => <span className="whitespace-nowrap text-ink-secondary">{t.vehicle || "—"}</span>, className: "hidden lg:table-cell" },
          { key: "status", header: "Status", cell: status },
          { key: "actions", header: "", srHeader: "Receive, edit or delete", align: "right", cell: actions },
        ]}
      />
    </div>
  );
}

async function OthersTransfers({ searchParams }: { searchParams: PageProps<"/stock/transfers">["searchParams"] }) {
  const [all, products, dates, me] = await Promise.all([getStockOuts(), getProducts(), pageDateFilter(searchParams), getCurrentUser()]);
  const outs = all.filter((o) => inDateFilter(o.date, dates));
  const owner = me.role === "owner";
  const actions = (o: StockOutView) =>
    owner ? <RowActions what={`Carry forward #${o.outNo}`} editHref={`/stock/transfers/${o.id}/edit`} onDelete={deleteStockOutAction.bind(null, o.id)} /> : null;
  const who = (o: StockOutView) => (
    <div className="py-0.5">
      <span className="flex flex-wrap items-center gap-2 text-ink">
        {o.partyId ? (
          <Link href={`/parties/${o.partyId}`} className="hover:underline">
            {o.toName}
          </Link>
        ) : (
          o.toName
        )}
      </span>
      {o.place && <span className="block text-[13px] text-ink-secondary">{o.place}</span>}
    </div>
  );
  return (
    <div className="space-y-4">
      <DataTools title="Carry forward" />
      <ExportTable
        title="Carry forward"
        columns={["Carry forward no.", "Date", "From godown", "Carried to", "Place", "Items", "Vehicle", "Note"]}
        rows={outs.map((o) => [`#${o.outNo}`, formatDate(o.date), o.godownName, o.toName, o.place ?? "", describeQuantities(o.lines, products), o.vehicle ?? "", o.note ?? ""])}
      />
      <DataTable
        rows={outs}
        empty="Nothing carried forward on these dates."
        rowKey={(o) => o.id}
        mobile={(o) => ({
          title: o.toName,
          subtitle: `#${o.outNo} · ${formatShortDate(o.date)} · ${o.godownName} · ${describeQuantities(o.lines, products)}`,
          meta: actions(o),
        })}
        columns={[
          { key: "no", header: "No. / date", cell: (o) => <NoDate no={o.outNo} date={o.date} />, className: "w-[130px]" },
          { key: "to", header: "Carried to", cell: who },
          { key: "from", header: "From godown", cell: (o) => <span className="text-ink-secondary">{o.godownName}</span> },
          { key: "items", header: "Items", cell: (o) => <Items lines={o.lines} products={products} /> },
          { key: "vehicle", header: "Vehicle", cell: (o) => <span className="whitespace-nowrap text-ink-secondary">{o.vehicle || "—"}</span>, className: "hidden lg:table-cell" },
          { key: "actions", header: "", srHeader: "Edit or delete", align: "right", cell: actions },
        ]}
      />
    </div>
  );
}
