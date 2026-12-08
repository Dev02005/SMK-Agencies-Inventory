import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployees, getToday, getVisits } from "@/lib/data";
import { ToursBoard } from "./tours-board";
import { OwnerPage } from "@/components/auth/owner-only";

export const metadata: Metadata = { title: "Tour programs" };

function ToursPageContent() {
  return (
    <>
      <PageHeader
        title="Tour programs"
        subtitle="Planned visits to parties and how each one went"
      />
      <Suspense fallback={<ListSkeleton />}>
        <ToursData />
      </Suspense>
    </>
  );
}

async function ToursData() {
  const [visits, staff] = await Promise.all([getVisits(), getEmployees()]);
  return <ToursBoard visits={visits} staff={staff.filter((s) => s.role === "field").map((s) => ({ id: s.id, name: s.fullName }))} today={await getToday()} />;
}

export default function ToursPage() {
  return (
    <OwnerPage what="people records">
      <ToursPageContent />
    </OwnerPage>
  );
}
