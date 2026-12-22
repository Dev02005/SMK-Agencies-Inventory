import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { PageSettings } from "@/components/ui/page-settings";
import { getParties, getProfiles } from "@/lib/data";
import { PartiesList } from "./parties-list";
import { PartiesTabs } from "./parties-tabs";

export const metadata: Metadata = { title: "Parties" };

export default function PartiesPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Parties"
        settings={<PageSettings keys={["lists", "reminders"]} from="/parties" />}
        subtitle="Buyers, supplier companies, and lorry owners"
        actions={
          <ButtonLink href="/parties/new">New party</ButtonLink>
        }
      />
      <PartiesTabs />
      <Suspense fallback={<ListSkeleton />}>
        <PartiesData />
      </Suspense>
    </div>
  );
}

async function PartiesData() {
  const [parties, profiles] = await Promise.all([getParties(), getProfiles()]);
  const staff = Object.fromEntries(profiles.map((p) => [p.id, p.fullName]));
  return <PartiesList parties={parties} staff={staff} />;
}
