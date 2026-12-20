import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton, SectionCard } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { ExportMenu } from "@/components/ui/export-menu";
import { PageHeader } from "@/components/ui/page-header";
import { RowActions } from "@/components/ui/row-actions";
import { FileLinks } from "@/components/forms/attach-files";
import { getPolicies, getToday } from "@/lib/data";
import { formatDate, formatINR, formatShortDate } from "@/lib/format";
import { isPersonalUnlocked } from "@/lib/personal-lock";
import { EditPolicy, PolicyForm } from "../insurance/policy-form";
import { PersonalSection } from "../personal-section";
import { removePolicy } from "../records-actions";

export const metadata: Metadata = { title: "Warranties" };

function EndsChip({ days }: { days: number }) {
  if (days < 0) return <Chip tone="danger">Ended</Chip>;
  if (days <= 30) return <Chip tone="warning">{days === 0 ? "Ends today" : `Ends in ${days} days`}</Chip>;
  return <Chip>In {days} days</Chip>;
}

/** Personal › Warranties: things bought (TV, fridge, laptop, AC) with the day their warranty ends; a reminder a month before. */
export default function WarrantiesPage({ searchParams }: PageProps<"/personal/warranties">) {
  return (
    <PersonalSection>
      <PageHeader title="Warranties" subtitle="Things you bought and when their warranty ends, soonest first. You get a reminder a month before." actions={<ExportMenu title="Warranties" />} />
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <Warranties searchParams={searchParams} />
      </Suspense>
    </PersonalSection>
  );
}

async function Warranties({ searchParams }: { searchParams: PageProps<"/personal/warranties">["searchParams"] }) {
  // Checked here, next to the data: the layout alone cannot stop a page from rendering.
  if (!(await isPersonalUnlocked())) return null;
  const [all, today, sp] = await Promise.all([getPolicies(), getToday(), searchParams]);
  const items = all.filter((p) => p.kind === "electronics");
  const editing = typeof sp.edit === "string" ? items.find((p) => p.id === sp.edit) : undefined;
  type Row = (typeof items)[number];
  const actions = (p: Row) => <RowActions what={p.title} editHref={`/personal/warranties?edit=${p.id}`} onDelete={removePolicy.bind(null, p.id)} />;

  return (
    <>
      {editing ? <EditPolicy today={today} policy={editing} mode="warranty" /> : <PolicyForm today={today} mode="warranty" />}
      {items.length === 0 ? (
        <SectionCard>Nothing yet. Add a TV, fridge, laptop or AC with Add warranty, and you get a reminder a month before its warranty ends.</SectionCard>
      ) : (
        <DataTable
          rows={items}
          rowKey={(p) => p.id}
          mobile={(p) => ({
            title: p.title,
            subtitle: [p.insurer, p.boughtOn && `bought ${formatShortDate(p.boughtOn)}`, `ends ${formatShortDate(p.nextDue)}`].filter(Boolean).join(" · "),
            value: p.sumAssured ? formatINR(p.sumAssured) : undefined,
            meta: (
              <span className="flex items-center gap-1">
                <EndsChip days={p.daysLeft} />
                {actions(p)}
              </span>
            ),
          })}
          columns={[
            {
                key: "title",
                header: "Item",
                cell: (p) => (
                  <div className="space-y-0.5 py-0.5">
                    <span className="block font-semibold text-ink">{p.title}</span>
                    <FileLinks files={p.files} />
                  </div>
                ),
              },
            { key: "shop", header: "Shop or brand", cell: (p) => [p.insurer, p.policyNo].filter(Boolean).join(" · ") || "—", className: "hidden text-ink-secondary lg:table-cell" },
            { key: "bought", header: "Bought on", cell: (p) => (p.boughtOn ? formatDate(p.boughtOn) : "—"), className: "whitespace-nowrap text-ink-secondary" },
            { key: "price", header: "Price", align: "right", cell: (p) => (p.sumAssured ? formatINR(p.sumAssured) : "—") },
            { key: "ends", header: "Warranty ends", cell: (p) => formatDate(p.nextDue), className: "whitespace-nowrap text-ink-secondary" },
            { key: "chip", header: "", cell: (p) => <EndsChip days={p.daysLeft} /> },
            { key: "actions", header: "", cell: actions },
          ]}
        />
      )}
    </>
  );
}
