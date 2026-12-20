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
import { PersonalSection } from "../personal-section";
import { removePolicy } from "../records-actions";
import { EditPolicy, PolicyForm } from "./policy-form";

export const metadata: Metadata = { title: "Insurance" };

const kindLabel: Record<string, string> = {
  life: "Life",
  health: "Health",
  vehicle: "Vehicle",
  property: "Property",
  electronics: "Electronics & gadgets",
  other: "Other",
};
const every = { yearly: "a year", "half-yearly": "every 6 months", monthly: "a month", "one-time": "once" } as const;

function DueChip({ days, ends }: { days: number; ends: boolean }) {
  if (days < 0) return <Chip tone="danger">{ends ? "Ended" : `${-days} days late`}</Chip>;
  if (days <= 30) return <Chip tone="warning">{days === 0 ? "Today" : `In ${days} days`}</Chip>;
  return <Chip>In {days} days</Chip>;
}

export default function InsurancePage({ searchParams }: PageProps<"/personal/insurance">) {
  return (
    <PersonalSection>
      <PageHeader title="Insurance" subtitle="Your insurance policies, soonest premium first. Warranties on things you bought are under Warranties." actions={<ExportMenu title={"Insurance"} />} />
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <Policies searchParams={searchParams} />
      </Suspense>
    </PersonalSection>
  );
}

async function Policies({ searchParams }: { searchParams: PageProps<"/personal/insurance">["searchParams"] }) {
  // Checked here, next to the data: the layout alone cannot stop a page from rendering.
  if (!(await isPersonalUnlocked())) return null;
  const [all, today, sp] = await Promise.all([getPolicies(), getToday(), searchParams]);
  const editing = typeof sp.edit === "string" ? all.find((p) => p.id === sp.edit && p.kind !== "electronics") : undefined;
  const policies = all.filter((p) => p.kind !== "electronics");
  type Row = (typeof all)[number];
  const actions = (p: Row) => <RowActions what={p.title} editHref={`/personal/insurance?edit=${p.id}`} onDelete={removePolicy.bind(null, p.id)} />;

  return (
    <>
      {editing ? <EditPolicy today={today} policy={editing} /> : <PolicyForm today={today} />}

      <div className="space-y-6">
        <section>
          <h2 className="mb-3 text-[22px] font-semibold tracking-[-0.3px] text-ink">Policies</h2>
          {policies.length === 0 ? (
            <SectionCard>No policies yet. Add one with Add insurance.</SectionCard>
          ) : (
            <DataTable
              rows={policies}
              rowKey={(p) => p.id}
              mobile={(p) => ({
                title: p.title,
                subtitle: [kindLabel[p.kind], p.insurer, `${p.frequency === "one-time" ? "ends" : "due"} ${formatShortDate(p.nextDue)}`].filter(Boolean).join(" · "),
                value: p.premium ? formatINR(p.premium) : undefined,
                meta: (
                  <span className="flex items-center gap-1">
                    <DueChip days={p.daysLeft} ends={p.frequency === "one-time"} />
                    {actions(p)}
                  </span>
                ),
              })}
              columns={[
                {
                key: "title",
                header: "Policy",
                cell: (p) => (
                  <div className="space-y-0.5 py-0.5">
                    <span className="block font-semibold text-ink">{p.title}</span>
                    <FileLinks files={p.files} />
                  </div>
                ),
              },
                { key: "kind", header: "Type", cell: (p) => `${kindLabel[p.kind]}${p.scope === "business" ? " · Business" : ""}`, className: "text-ink-secondary" },
                { key: "insurer", header: "Insurer", cell: (p) => [p.insurer, p.policyNo].filter(Boolean).join(" · ") || "—", className: "hidden text-ink-secondary lg:table-cell" },
                { key: "cover", header: "Cover", align: "right", cell: (p) => (p.sumAssured ? formatINR(p.sumAssured) : "—"), className: "hidden xl:table-cell" },
                { key: "premium", header: "Premium", align: "right", cell: (p) => (p.premium ? `${formatINR(p.premium)} ${every[p.frequency]}` : "—") },
                { key: "due", header: "Next due", cell: (p) => (p.frequency === "one-time" ? `Ends ${formatDate(p.nextDue)}` : formatDate(p.nextDue)), className: "whitespace-nowrap text-ink-secondary" },
                { key: "chip", header: "", cell: (p) => <DueChip days={p.daysLeft} ends={p.frequency === "one-time"} /> },
                { key: "actions", header: "", cell: actions },
              ]}
            />
          )}
        </section>

      </div>
    </>
  );
}
