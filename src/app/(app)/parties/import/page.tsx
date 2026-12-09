import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser, getParties, getRegions } from "@/lib/data";
import { ImportParties } from "./import-parties";

export const metadata: Metadata = { title: "Import parties" };

/** Parties › Import from Excel. Owner and office. */
export default function ImportPartiesPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader back={<BackLink href="/parties">Parties</BackLink>} title="Import parties" subtitle="Add many parties at once from Excel or CSV" />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <ImportData />
      </Suspense>
    </div>
  );
}

async function ImportData() {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") {
    return <div className="surface px-6 py-12 text-center text-[15px] text-ink-secondary">Only the owner and the office can import parties.</div>;
  }
  const [parties, regions] = await Promise.all([getParties(), getRegions()]);
  return <ImportParties existing={parties.map((p) => ({ name: p.name, mobile: p.mobile }))} regions={regions.map((r) => ({ name: r.name, areas: r.areas }))} />;
}
