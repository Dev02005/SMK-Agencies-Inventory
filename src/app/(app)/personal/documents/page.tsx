import { FileText, ImageIcon } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { fileHref } from "@/lib/file-links";
import { ListSkeleton, SectionCard } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { ExportMenu } from "@/components/ui/export-menu";
import { PageHeader } from "@/components/ui/page-header";
import { RowActions } from "@/components/ui/row-actions";
import { getDocuments, getToday } from "@/lib/data";
import type { VaultDocument } from "@/lib/data/types";
import { formatDate, formatShortDate } from "@/lib/format";
import { isPersonalUnlocked } from "@/lib/personal-lock";
import { PersonalSection } from "../personal-section";
import { removeDocument } from "../records-actions";
import { DocumentForm, EditDocument } from "./document-form";

export const metadata: Metadata = { title: "Documents" };

/** Personal › Documents: the owner's papers (agreements, RCs, IDs, receipts), each with its file. */
export default function DocumentsPage({ searchParams }: PageProps<"/personal/documents">) {
  return (
    <PersonalSection>
      <PageHeader title="Documents" subtitle="Agreements, RCs, IDs and receipts, stored privately. Tap one to open it." actions={<ExportMenu title="Documents" />} />
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <DocumentList searchParams={searchParams} />
      </Suspense>
    </PersonalSection>
  );
}

function ExpiryChip({ expires, today }: { expires?: string; today: string }) {
  if (!expires) return null;
  const days = Math.round((Date.parse(expires) - Date.parse(today)) / 86_400_000);
  if (days < 0) return <Chip tone="danger">Expired</Chip>;
  if (days <= 90) return <Chip tone="warning">Expires {formatShortDate(expires)}</Chip>;
  return <Chip>Valid till {formatShortDate(expires)}</Chip>;
}

function Title({ d }: { d: VaultDocument }) {
  const Icon = d.file?.type.startsWith("image/") ? ImageIcon : FileText;
  const inner = (
    <span className="flex items-center gap-2">
      <Icon size={16} strokeWidth={1.75} className="shrink-0 text-ink-tertiary" aria-hidden />
      <span className="font-semibold">{d.title}</span>
    </span>
  );
  return d.file ? (
    <a href={fileHref(d.file.id)} target="_blank" rel="noopener noreferrer" className="text-ink hover:text-link hover:underline">
      {inner}
    </a>
  ) : (
    inner
  );
}

async function DocumentList({ searchParams }: { searchParams: PageProps<"/personal/documents">["searchParams"] }) {
  // Checked here, next to the data: the layout alone cannot stop a page from rendering.
  if (!(await isPersonalUnlocked())) return null;
  const [docs, today, sp] = await Promise.all([getDocuments(), getToday(), searchParams]);
  const editing = typeof sp.edit === "string" ? docs.find((d) => d.id === sp.edit) : undefined;
  const usedKinds = [...new Set(docs.map((d) => d.kind))];
  const actions = (d: VaultDocument) => <RowActions what={d.title} editHref={`/personal/documents?edit=${d.id}`} onDelete={removeDocument.bind(null, d.id)} />;
  return (
    <>
      {editing ? <EditDocument doc={editing} usedKinds={usedKinds} /> : <DocumentForm usedKinds={usedKinds} />}
      {docs.length === 0 ? (
        <SectionCard>No documents yet. Add one with Add document: a PDF or a photo of the paper.</SectionCard>
      ) : (
        <DataTable
          rows={docs}
          rowKey={(d) => d.id}
          mobile={(d) => ({
            title: <Title d={d} />,
            subtitle: [d.kind, d.note, `added ${formatShortDate(d.addedOn)}`].filter(Boolean).join(" · "),
            meta: (
              <span className="flex items-center gap-1">
                <ExpiryChip expires={d.expires} today={today} />
                {actions(d)}
              </span>
            ),
          })}
          columns={[
            {
              key: "title",
              header: "Document",
              cell: (d) => (
                <div className="space-y-0.5 py-0.5">
                  <Title d={d} />
                  {d.note && <span className="block text-[13px] text-ink-secondary">{d.note}</span>}
                </div>
              ),
            },
            { key: "kind", header: "Type", cell: (d) => d.kind, className: "text-ink-secondary" },
            { key: "file", header: "File", cell: (d) => d.file?.name ?? "—", className: "hidden max-w-[220px] truncate text-ink-secondary lg:table-cell" },
            { key: "added", header: "Added", cell: (d) => formatDate(d.addedOn), className: "whitespace-nowrap text-ink-secondary" },
            { key: "expiry", header: "", cell: (d) => <ExpiryChip expires={d.expires} today={today} /> },
            { key: "actions", header: "", srHeader: "Edit or delete", align: "right", cell: actions },
          ]}
        />
      )}
    </>
  );
}
