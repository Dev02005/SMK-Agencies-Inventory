"use client";

import { useState } from "react";
import { StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { Choices, FilterSection, ListFilterSort } from "@/components/ui/filter-sort";
import { SearchInput } from "@/components/ui/filters";
import type { PartyWithBalance } from "@/lib/data";
import { formatBalance, formatINR } from "@/lib/format";
import { partyKindLabels } from "@/lib/labels";

type KindFilter = "all" | "customers" | "sub_dealers" | "contractors" | "builders" | "suppliers";

const matchesKind: Record<KindFilter, (p: PartyWithBalance) => boolean> = {
  all: () => true,
  customers: (p) => p.kind === "customer" || p.kind === "cash",
  sub_dealers: (p) => p.kind === "sub_dealer",
  contractors: (p) => p.kind === "contractor",
  builders: (p) => p.kind === "builder",
  suppliers: (p) => p.kind === "company" || p.kind === "lorry_owner",
};

type Sort = "name" | "owes" | "pay";
const sortLabels: Record<Sort, string> = { name: "Name A to Z", owes: "Owes us most", pay: "We owe most" };

const overLimit = (p: PartyWithBalance) => p.creditLimit !== null && p.balance > p.creditLimit;

function StatusChips({ party }: { party: PartyWithBalance }) {
  if (overLimit(party)) return <Chip tone="danger">Over limit</Chip>;
  if (party.overdue30 > 0) return <Chip tone="warning">Overdue</Chip>;
  return null;
}

export function PartiesList({ parties, staff }: { parties: PartyWithBalance[]; staff: Record<string, string> }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<KindFilter>("all");
  const [sort, setSort] = useState<Sort>("name");

  const q = query.trim().toLowerCase();
  const rows = parties.filter(
    (p) =>
      matchesKind[kind](p) &&
      (!q || `${p.name} ${p.place ?? ""} ${p.gstin ?? ""} ${p.mobile ?? ""}`.toLowerCase().includes(q)),
  ).sort((a, b) => (sort === "owes" ? b.balance - a.balance : sort === "pay" ? a.balance - b.balance : 0) || a.name.localeCompare(b.name));

  const receivable = parties.filter((p) => p.balance > 0).reduce((s, p) => s + p.balance, 0);
  const payable = parties.filter((p) => p.balance < 0).reduce((s, p) => s - p.balance, 0);
  const count = (k: KindFilter) => parties.filter(matchesKind[k]).length;
  const kindOptions: { value: KindFilter; label: string }[] = [
    { value: "all", label: `All (${count("all")})` },
    { value: "customers", label: `Customers (${count("customers")})` },
    { value: "sub_dealers", label: `Sub-dealers (${count("sub_dealers")})` },
    { value: "contractors", label: `Contractors (${count("contractors")})` },
    { value: "builders", label: `Builders (${count("builders")})` },
    { value: "suppliers", label: `Suppliers (${count("suppliers")})` },
  ];

  return (
    <div className="space-y-4">
      <StatRow>
        <StatCard label="To receive" value={formatINR(receivable)} />
        <StatCard label="To pay" value={formatINR(payable)} />
        <StatCard label="Over limit" value={parties.filter(overLimit).length} tone="danger" hint="parties" />
      </StatRow>

      {/* One Filter & sort button: order and party type; then search and Download. */}
      <DataTools
        title="Parties"
        dated={false}
        filters={
          <ListFilterSort
            active={(kind !== "all" ? 1 : 0) + (sort !== "name" ? 1 : 0)}
            onClear={() => {
              setKind("all");
              setSort("name");
            }}
            result={`Show ${rows.length} ${rows.length === 1 ? "party" : "parties"}`}
          >
            <FilterSection title="Sort by" summary={sortLabels[sort]} changed={sort !== "name"}>
              <Choices<Sort> label="Sort by" value={sort} onChange={setSort} options={(Object.keys(sortLabels) as Sort[]).map((s) => ({ value: s, label: sortLabels[s] }))} />
            </FilterSection>
            <FilterSection title="Party type" summary={kindOptions.find((o) => o.value === kind)?.label} changed={kind !== "all"}>
              <Choices<KindFilter> label="Party type" value={kind} onChange={setKind} options={kindOptions} />
            </FilterSection>
          </ListFilterSort>
        }
      >
        <SearchInput value={query} onChange={setQuery} placeholder="Search name, place or GSTIN" className="min-w-0 flex-1 md:w-80 md:flex-none" />
      </DataTools>

      <DataTable
        rows={rows}
        rowKey={(p) => p.id}
        rowHref={(p) => `/parties/${p.id}`}
        empty="No parties match your search."
        mobile={(p) => ({
          title: (
            <>
              {p.name}
            </>
          ),
          subtitle: [p.place, partyKindLabels[p.kind]].filter(Boolean).join(" · "),
          value: formatBalance(p.balance),
          meta: <StatusChips party={p} />,
        })}
        columns={[
          {
            key: "name",
            header: "Party",
            cell: (p) => (
              <>
                {p.name}
              </>
            ),
          },
          { key: "place", header: "Place", cell: (p) => p.place ?? "–", className: "text-ink-secondary" },
          { key: "kind", header: "Type", cell: (p) => partyKindLabels[p.kind], className: "text-ink-secondary" },
          {
            key: "staff",
            header: "Staff",
            cell: (p) => (p.assignedTo ? staff[p.assignedTo] : "–"),
            className: "hidden text-ink-secondary lg:table-cell",
          },
          {
            key: "limit",
            header: "Credit limit",
            align: "right",
            cell: (p) => (p.creditLimit === null ? "–" : formatINR(p.creditLimit)),
            className: "hidden lg:table-cell",
          },
          { key: "balance", header: "Balance", align: "right", cell: (p) => formatBalance(p.balance) },
          { key: "status", header: "", cell: (p) => <StatusChips party={p} /> },
        ]}
      />
    </div>
  );
}
