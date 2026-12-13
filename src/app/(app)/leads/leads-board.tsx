"use client";

import { MapPin, UserRound } from "lucide-react";
import { useState } from "react";
import { StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { useDateFilter } from "@/components/ui/date-filter";
import { Choices, FilterSection, ListFilterSort } from "@/components/ui/filter-sort";
import { defaultPresets, inDateFilter } from "@/lib/date-filter";
import { GodownGroup } from "@/components/ui/godown-group";
import { SearchInput } from "@/components/ui/filters";
import type { Lead } from "@/lib/data/types";
import { formatShortDate } from "@/lib/format";
import { partyKindLabel } from "@/lib/party-kinds";
import { categoryLabel } from "@/lib/product-options";

type Row = Lead & { loggedByName: string };
type View = "open" | "converted" | "all";

export function LeadsBoard({ leads, canConvert }: { leads: Row[]; canConvert: boolean }) {
  const [view, setView] = useState<View>("open");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const dates = useDateFilter(defaultPresets);
  const q = query.trim().toLowerCase();
  const rows = leads
    .filter((l) => inDateFilter(l.date, dates))
    .filter((l) => (view === "all" ? true : l.status === view))
    .filter((l) => !q || `${l.name} ${l.place ?? ""} ${l.mobile ?? ""} ${l.loggedByName}`.toLowerCase().includes(q))
    .sort((a, b) => (sort === "newest" ? -1 : 1) * a.date.localeCompare(b.date));
  const open = leads.filter((l) => l.status === "open");
  // Grouped by who logged them, most leads first (then A to Z).
  const people = [...new Set(rows.map((l) => l.loggedByName))]
    .map((name) => ({ name, list: rows.filter((l) => l.loggedByName === name) }))
    .sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name));

  return (
    <div className="space-y-4">
      <StatRow>
        <StatCard label="Open leads" value={open.length} hint="waiting for review" />
        <StatCard label="Converted" value={leads.filter((l) => l.status === "converted").length} hint="became a party" />
        <StatCard label="With location" value={leads.filter((l) => l.lat != null).length} hint={`of ${leads.length} total`} />
      </StatRow>

      <div className="flex flex-wrap items-center gap-3">
        {/* Dates (as on every list), which leads to show, and the order; the counts above stay for all leads. */}
        <ListFilterSort
          presets={defaultPresets}
          active={(sort !== "newest" ? 1 : 0) + (view !== "open" ? 1 : 0)}
          onClear={() => {
            setSort("newest");
            setView("open");
          }}
        >
          <FilterSection title="Show" changed={view !== "open"}>
            <Choices
              label="Show"
              value={view}
              onChange={setView}
              options={[
                { value: "open", label: `Open (${open.length})` },
                { value: "converted", label: `Converted (${leads.length - open.length})` },
                { value: "all", label: `All (${leads.length})` },
              ]}
            />
          </FilterSection>
          <FilterSection title="Sort by" changed={sort !== "newest"}>
            <Choices
              label="Sort by"
              value={sort}
              onChange={setSort}
              options={[
                { value: "newest", label: "Newest first" },
                { value: "oldest", label: "Oldest first" },
              ]}
            />
          </FilterSection>
        </ListFilterSort>
        <SearchInput value={query} onChange={setQuery} placeholder="Search name, place or mobile" className="min-w-0 flex-1 md:w-80 md:flex-none" />
      </div>

      {rows.length === 0 && <div className="surface px-5 py-12 text-center text-[15px] text-ink-secondary">No leads here.</div>}
      {/* One table per staff member, the one who brought the most leads first (as godowns on Godown sales). */}
      {people.map(({ name, list }, i) => {
        const kinds = new Map<string, number>();
        for (const l of list) if (l.kind) kinds.set(l.kind, (kinds.get(l.kind) ?? 0) + 1);
        const converted = list.filter((l) => l.status === "converted").length;
        return (
          <GodownGroup
            key={name}
            name={name}
            icon={UserRound}
            top={[...kinds].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => ({ label: partyKindLabel(k), qty: String(n) }))}
            line={`${converted} converted${list.length - converted > 0 ? ` · ${list.length - converted} open` : ""}`}
            value={String(list.length)}
            valueLabel={list.length === 1 ? "lead" : "leads"}
            defaultOpen={i === 0}
          >
      <DataTable
        rows={list}
        rowKey={(l) => l.id}
        rowHref={(l) => `/leads/${l.id}`}
        empty="No leads here."
        mobile={(l) => ({
          title: l.name,
          subtitle: `${formatShortDate(l.date)}${l.place ? ` · ${l.place}` : ""}${l.lat != null && l.lng != null ? ` · ${l.lat.toFixed(4)}, ${l.lng.toFixed(4)}` : ""}`,
          meta: (
            <span className="flex items-center gap-1.5">
              {l.lat != null && <MapPin size={14} strokeWidth={1.75} className="text-ink-tertiary" aria-label="Location caught" />}
              <Chip tone={l.status === "converted" ? "good" : "accent"}>{l.status === "converted" ? "Converted" : "Open"}</Chip>
            </span>
          ),
        })}
        columns={[
          { key: "date", header: "Date", cell: (l) => formatShortDate(l.date), className: "whitespace-nowrap text-ink-secondary" },
          { key: "name", header: "Name", cell: (l) => l.name },
          { key: "place", header: "Place", cell: (l) => l.place ?? "–", className: "text-ink-secondary" },
          {
            key: "wants",
            header: "Interested in",
            cell: (l) => (l.interests?.length ? l.interests.map(categoryLabel).join(", ") : "–"),
            className: "text-ink-secondary",
          },
          { key: "kind", header: "Looks like", cell: (l) => (l.kind ? partyKindLabel(l.kind) : "–"), className: "hidden text-ink-secondary lg:table-cell" },
          {
            // Where the lead was logged: the spot on a map, opened in Google Maps.
            key: "gps",
            header: "Location",
            cell: (l) =>
              l.lat != null && l.lng != null ? (
                <a
                  href={`https://www.google.com/maps?q=${l.lat},${l.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap text-link hover:underline"
                  title={`${l.lat.toFixed(5)}, ${l.lng.toFixed(5)}`}
                >
                  <MapPin size={15} strokeWidth={1.9} aria-hidden />
                  {l.lat.toFixed(4)}, {l.lng.toFixed(4)}
                </a>
              ) : (
                <span className="text-ink-tertiary">Not caught</span>
              ),
          },
          { key: "status", header: "", cell: (l) => <Chip tone={l.status === "converted" ? "good" : "accent"}>{l.status === "converted" ? "Converted" : "Open"}</Chip> },
        ]}
      />
          </GodownGroup>
        );
      })}
      {!canConvert && open.length > 0 && <p className="text-[13px] text-ink-secondary">Only the owner and the office can convert a lead to a party.</p>}
    </div>
  );
}
