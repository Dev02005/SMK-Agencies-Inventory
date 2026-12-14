"use client";

import { Copy, MapPin, MessageCircle, UserRound } from "lucide-react";
import { useState } from "react";
import { StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { editGlow } from "@/components/ui/row-actions";
import { useToast } from "@/components/ui/toast";
import { whatsappUrl } from "@/lib/whatsapp/url";
import { useDateFilter } from "@/components/ui/date-filter";
import { Choices, FilterSection, ListFilterSort } from "@/components/ui/filter-sort";
import { defaultPresets, inDateFilter } from "@/lib/date-filter";
import { GodownGroup } from "@/components/ui/godown-group";
import { JumpToRecentButton } from "@/components/ui/jump-to-recent";
import { RECENT_COUNT, RecentList } from "@/components/ui/recent-list";
import { SearchInput } from "@/components/ui/filters";
import type { Lead } from "@/lib/data/types";
import { formatDate, formatShortDate } from "@/lib/format";
import { partyKindLabel } from "@/lib/party-kinds";
import { categoryLabel } from "@/lib/product-options";

type Row = Lead & { loggedByName: string };
type View = "open" | "converted" | "all";

/** Leads: on the main page only the latest, with See all; on See all every lead, with filters (This month first). */
export function LeadsBoard({ leads, canConvert, recent = false }: { leads: Row[]; canConvert: boolean; recent?: boolean }) {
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

  // One table: each staff member's leads, and the Recent table under the list (`flat`, saying who logged each).
  const table = (list: Row[], flat = false) => (
    <DataTable
      rows={list}
      rowKey={(l) => l.id}
      rowHref={(l) => `/leads/${l.id}`}
      empty="No leads here."
      mobile={(l) => ({
        title: l.name,
        subtitle: `${formatShortDate(l.date)}${flat ? ` · by ${l.loggedByName}` : ""}${l.place ? ` · ${l.place}` : ""}${l.lat != null && l.lng != null ? ` · ${l.lat.toFixed(4)}, ${l.lng.toFixed(4)}` : ""}`,
        meta: (
          <span className="flex items-center gap-1.5">
            {l.lat != null && l.lng != null && (
              <a
                href={`https://www.google.com/maps?q=${l.lat},${l.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                aria-label={`Open ${l.name}'s location in Google Maps`}
                className="grid size-8 place-items-center rounded-lg text-link"
              >
                <MapPin size={16} strokeWidth={1.9} aria-hidden />
              </a>
            )}
            <Chip tone={l.status === "converted" ? "good" : "accent"}>{l.status === "converted" ? "Converted" : "Open"}</Chip>
            <LeadShare lead={l} />
          </span>
        ),
      })}
      columns={[
        { key: "date", header: "Date", cell: (l) => formatShortDate(l.date), className: "whitespace-nowrap text-ink-secondary" },
        {
          // In a staff member's table they are the heading; the flat list says who logged each lead.
          key: "name",
          header: "Name",
          cell: (l) =>
            flat ? (
              <div className="py-0.5">
                <span className="block text-ink">{l.name}</span>
                <span className="block text-[13px] text-ink-secondary">by {l.loggedByName}</span>
              </div>
            ) : (
              l.name
            ),
        },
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
        { key: "share", header: "", srHeader: "Share", align: "right", className: "w-[84px] whitespace-nowrap", cell: (l) => <LeadShare lead={l} /> },
      ]}
    />
  );

  // Main page, under the list: the latest leads, newest first, from any date; every one, with filters, is on See all.
  const latest = recent ? [...leads].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, RECENT_COUNT) : [];


  return (
    <div className="space-y-4">
      <StatRow>
        <StatCard label="Open leads" value={open.length} hint="waiting for review" />
        <StatCard label="Converted" value={leads.filter((l) => l.status === "converted").length} hint="became a party" />
        <StatCard label="With location" value={leads.filter((l) => l.lat != null).length} hint={`of ${leads.length} total`} />
      </StatRow>

      {/* Dates (as on every list), which leads to show, and the order; then search and Download / Share. */}
      <DataTools
        title="Leads"
        filters={
          <>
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
          {recent && <JumpToRecentButton anchor="recent-leads" what="leads" />}
          </>
        }
      >
        <SearchInput value={query} onChange={setQuery} placeholder="Search name, place or mobile" className="min-w-0 flex-1 md:w-80 md:flex-none" />
      </DataTools>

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
      {table(list)}
          </GodownGroup>
        );
      })}
      {!canConvert && open.length > 0 && <p className="text-[13px] text-ink-secondary">Only the owner and the office can convert a lead to a party.</p>}
      {recent && (
        <RecentList
          id="recent-leads"
          title="Recent leads"
          shown={latest.length}
          total={leads.length}
          seeAllHref="/leads/all"
          seeAllLabel="See all leads"
        >
          {latest.length ? table(latest, true) : <div className="surface px-5 py-12 text-center text-[15px] text-ink-secondary">No leads yet.</div>}
        </RecentList>
      )}
    </div>
  );
}

/** The lead's details as a message: everything a colleague needs, with the spot on Google Maps. */
function leadText(l: Row) {
  return [
    `Lead: ${l.name}`,
    l.place && `Place: ${l.place}`,
    l.mobile && `Mobile: +91 ${l.mobile}`,
    l.kind && `Looks like: ${partyKindLabel(l.kind)}`,
    l.interests?.length && `Interested in: ${l.interests.map(categoryLabel).join(", ")}`,
    `Logged by ${l.loggedByName} on ${formatDate(l.date)}`,
    l.lat != null && l.lng != null && `Location: https://www.google.com/maps?q=${l.lat},${l.lng}`,
    l.notes && `Notes: ${l.notes}`,
  ]
    .filter(Boolean)
    .join("\n");
}

const shareButton = "grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-stone-500 transition duration-150";

/** Share a lead's details: on WhatsApp (pick the chat there), or copied as text to paste anywhere. */
function LeadShare({ lead }: { lead: Row }) {
  const toast = useToast();
  return (
    <span onClick={(e) => e.stopPropagation()} className="inline-flex items-center justify-end gap-0.5">
      <button
        type="button"
        aria-label={`Share ${lead.name} on WhatsApp`}
        title="Share on WhatsApp"
        onClick={(e) => {
          e.preventDefault();
          window.open(whatsappUrl(leadText(lead)), "_blank", "noopener,noreferrer");
        }}
        className={`${shareButton} hover:text-[#1e9e55] hover:drop-shadow-[0_0_5px_rgba(30,158,85,0.75)]`}
      >
        <MessageCircle size={17} strokeWidth={2} aria-hidden />
      </button>
      <button
        type="button"
        aria-label={`Copy ${lead.name}'s details`}
        title="Copy as text"
        onClick={async (e) => {
          e.preventDefault();
          try {
            await navigator.clipboard.writeText(leadText(lead));
            toast("Lead details copied");
          } catch {
            toast("Couldn't copy here. Try Share on WhatsApp.", "error");
          }
        }}
        className={`${shareButton} ${editGlow}`}
      >
        <Copy size={16} strokeWidth={1.9} aria-hidden />
      </button>
    </span>
  );
}
