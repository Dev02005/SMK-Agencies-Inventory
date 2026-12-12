"use client";

import { MapPin } from "lucide-react";
import { useState } from "react";
import { StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { Segmented } from "@/components/ui/segmented";
import { SearchInput } from "@/components/ui/filters";
import type { Lead } from "@/lib/data/types";
import { formatShortDate } from "@/lib/format";
import { partyKindLabel } from "@/lib/party-kinds";

type Row = Lead & { loggedByName: string };
type View = "open" | "converted" | "all";

export function LeadsBoard({ leads, canConvert }: { leads: Row[]; canConvert: boolean }) {
  const [view, setView] = useState<View>("open");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const rows = leads
    .filter((l) => (view === "all" ? true : l.status === view))
    .filter((l) => !q || `${l.name} ${l.place ?? ""} ${l.mobile ?? ""} ${l.loggedByName}`.toLowerCase().includes(q))
    .sort((a, b) => b.date.localeCompare(a.date));
  const open = leads.filter((l) => l.status === "open");

  return (
    <div className="space-y-4">
      <StatRow>
        <StatCard label="Open leads" value={open.length} hint="waiting for review" />
        <StatCard label="Converted" value={leads.filter((l) => l.status === "converted").length} hint="became a party" />
        <StatCard label="With location" value={leads.filter((l) => l.lat != null).length} hint={`of ${leads.length} total`} />
      </StatRow>

      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Show"
          value={view}
          onChange={setView}
          options={[
            { value: "open", label: `Open (${open.length})` },
            { value: "converted", label: "Converted" },
            { value: "all", label: "All" },
          ]}
        />
        <SearchInput value={query} onChange={setQuery} placeholder="Search name, place or mobile" className="min-w-0 flex-1 md:w-80 md:flex-none" />
      </div>

      <DataTable
        rows={rows}
        rowKey={(l) => l.id}
        rowHref={(l) => `/leads/${l.id}`}
        empty="No leads here."
        mobile={(l) => ({
          title: l.name,
          subtitle: `${formatShortDate(l.date)} · ${l.loggedByName}${l.place ? ` · ${l.place}` : ""}`,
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
          { key: "kind", header: "Looks like", cell: (l) => (l.kind ? partyKindLabel(l.kind) : "–"), className: "hidden text-ink-secondary lg:table-cell" },
          { key: "by", header: "Logged by", cell: (l) => l.loggedByName, className: "hidden text-ink-secondary lg:table-cell" },
          {
            key: "gps",
            header: "",
            srHeader: "Location",
            cell: (l) => l.lat != null && <MapPin size={16} strokeWidth={1.75} className="text-ink-tertiary" aria-label="Location caught" />,
          },
          { key: "status", header: "", cell: (l) => <Chip tone={l.status === "converted" ? "good" : "accent"}>{l.status === "converted" ? "Converted" : "Open"}</Chip> },
        ]}
      />
      {!canConvert && open.length > 0 && <p className="text-[13px] text-ink-secondary">Only the owner and the office can convert a lead to a party.</p>}
    </div>
  );
}
