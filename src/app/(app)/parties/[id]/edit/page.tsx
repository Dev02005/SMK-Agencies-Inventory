import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser, getParty, getProfiles, getRegions } from "@/lib/data";
import { PartyForm } from "../../new/party-form";

export const metadata: Metadata = { title: "Edit party" };

/** The new-party form, filled in with a party's details. Owner and office. */
export default function EditPartyPage({ params }: PageProps<"/parties/[id]/edit">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Form params={params} />
      </Suspense>
    </div>
  );
}

async function Form({ params }: { params: PageProps<"/parties/[id]/edit">["params"] }) {
  const { id } = await params;
  const [party, user] = await Promise.all([getParty(id), getCurrentUser()]);
  if (!party || party.kind === "cash") notFound();
  const header = <PageHeader back={<BackLink href={`/parties/${id}`}>{party.name}</BackLink>} title={`Edit ${party.name}`} />;
  if (user.role !== "owner" && user.role !== "office") {
    return (
      <>
        {header}
        <div className="surface px-6 py-12 text-center text-[15px] text-ink-secondary">Only the owner and the office can change parties.</div>
      </>
    );
  }
  const [profiles, regions] = await Promise.all([getProfiles(), getRegions()]);
  const staff = profiles.filter((p) => p.role === "field" && p.active);
  return (
    <>
      {header}
      <PartyForm staff={staff.map((s) => ({ id: s.id, name: s.fullName }))} initial={party} canAddTypes regions={regions.map((r) => ({ name: r.name, areas: r.areas }))} />
    </>
  );
}
