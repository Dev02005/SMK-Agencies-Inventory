"use client";

import { useState } from "react";
import { StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { Choices, FilterSection, ListFilterSort } from "@/components/ui/filter-sort";
import { SearchInput } from "@/components/ui/filters";
import type { PartyWithBalance } from "@/lib/data";
import { cn } from "@/lib/cn";
import { formatBalance, formatINR } from "@/lib/format";
import { usePartyTypes } from "@/components/party-types";
import { isBuyer, partyKindLabel, partyKindPlural } from "@/lib/party-kinds";

/** "all", "suppliers" (companies and lorry owners), or a party type's value (Customers also holds the cash counter). */
type KindFilter = string;

const matchesKind = (filter: KindFilter, p: PartyWithBalance) =>
  filter === "all" ||
  (filter === "suppliers" ? p.kind === "company" || p.kind === "lorry_owner" : p.kind === filter || (filter === "customer" && p.kind === "cash"));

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
  // Region, then one of its areas ("" = any).
  const [region, setRegion] = useState("");
  const [area, setArea] = useState("");
  const [sort, setSort] = useState<Sort>("name");

  const q = query.trim().toLowerCase();
  const rows = parties.filter(
    (p) =>
      matchesKind(kind, p) &&
      (!region || (region === "none" ? !p.region : p.region === region)) &&
      (!area || (p.place ?? "").toLowerCase() === area.toLowerCase()) &&
      (!q || `${p.name} ${p.place ?? ""} ${p.region ?? ""} ${p.gstin ?? ""} ${p.mobile ?? ""}`.toLowerCase().includes(q)),
  ).sort((a, b) => (sort === "owes" ? b.balance - a.balance : sort === "pay" ? a.balance - b.balance : 0) || a.name.localeCompare(b.name));

  const receivable = parties.filter((p) => p.balance > 0).reduce((s, p) => s + p.balance, 0);
  const payable = parties.filter((p) => p.balance < 0).reduce((s, p) => s - p.balance, 0);
  const count = (k: KindFilter) => parties.filter((p) => matchesKind(k, p)).length;
  // Every saved party type (even with no parties yet), then any type a party still has that has left the list.
  const partyTypes = usePartyTypes();
  const typeValues = [...partyTypes.map((t) => t.value), ...new Set(parties.map((p) => p.kind).filter((k) => isBuyer(k) && !partyTypes.some((t) => t.value === k)))];
  const kindOptions: { value: KindFilter; label: string }[] = [
    { value: "all", label: `All (${count("all")})` },
    ...typeValues.map((k) => ({ value: k, label: `${partyKindPlural(k)} (${count(k)})` })),
    { value: "suppliers", label: `Suppliers (${count("suppliers")})` },
  ];

  const regionNames = [...new Set(parties.map((p) => p.region).filter((r): r is string => Boolean(r)))].sort();
  const regionOptions = [
    { value: "", label: "Any" },
    ...regionNames.map((r) => ({ value: r, label: `${r} (${parties.filter((p) => p.region === r).length})` })),
    { value: "none", label: `No region (${parties.filter((p) => !p.region).length})` },
  ];
  const areaNames = region && region !== "none" ? [...new Set(parties.filter((p) => p.region === region && p.place).map((p) => p.place!))].sort() : [];

  return (
    <div className="space-y-4">
      <StatRow>
        <StatCard label="To receive" value={formatINR(receivable)} />
        <StatCard label="To pay" value={formatINR(payable)} />
        <StatCard label="Over limit" value={parties.filter(overLimit).length} tone="danger" hint="parties" />
      </StatRow>

      {/* Each party type with its count (Customers, Sub-dealers, Masons…, Suppliers): a tap shows only that type. */}
      <div role="radiogroup" aria-label="Party type" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {kindOptions.map((o) => {
          const on = kind === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setKind(on && o.value !== "all" ? "all" : o.value)}
              className={cn(
                "flex h-9 shrink-0 cursor-pointer items-center rounded-full px-4 text-[14px] transition-colors",
                on ? "bg-accent-soft font-medium text-accent" : "border border-hairline bg-card text-ink-secondary hover:text-ink",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>

      {/* One Filter & sort button: order and party type; then search and Download. */}
      <DataTools
        title="Parties"
        dated={false}
        filters={
          <ListFilterSort
            active={(kind !== "all" ? 1 : 0) + (sort !== "name" ? 1 : 0) + (region ? 1 : 0) + (area ? 1 : 0)}
            onClear={() => {
              setKind("all");
              setSort("name");
              setRegion("");
              setArea("");
            }}
            result={`Show ${rows.length} ${rows.length === 1 ? "party" : "parties"}`}
          >
            <FilterSection title="Sort by" summary={sortLabels[sort]} changed={sort !== "name"}>
              <Choices<Sort> label="Sort by" value={sort} onChange={setSort} options={(Object.keys(sortLabels) as Sort[]).map((s) => ({ value: s, label: sortLabels[s] }))} />
            </FilterSection>
            <FilterSection title="Party type" summary={kindOptions.find((o) => o.value === kind)?.label} changed={kind !== "all"}>
              <Choices<KindFilter> label="Party type" value={kind} onChange={setKind} options={kindOptions} />
            </FilterSection>
            {regionNames.length > 0 && (
              <FilterSection title="Region" summary={regionOptions.find((o) => o.value === region)?.label} changed={Boolean(region)}>
                <Choices<string>
                  label="Region"
                  value={region}
                  onChange={(r) => {
                    setRegion(r);
                    setArea("");
                  }}
                  options={regionOptions}
                />
              </FilterSection>
            )}
            {areaNames.length > 0 && (
              <FilterSection title={`Area in ${region}`} summary={area || "Any"} changed={Boolean(area)}>
                <Choices<string> label="Area" value={area} onChange={setArea} options={[{ value: "", label: "Any" }, ...areaNames.map((a) => ({ value: a, label: a }))]} />
              </FilterSection>
            )}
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
          subtitle: [p.place, p.region, partyKindLabel(p.kind)].filter(Boolean).join(" · "),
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
          { key: "place", header: "Place", cell: (p) => [p.place, p.region].filter(Boolean).join(" · ") || "–", className: "text-ink-secondary" },
          { key: "kind", header: "Type", cell: (p) => partyKindLabel(p.kind), className: "text-ink-secondary" },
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
