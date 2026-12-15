import type { Metadata } from "next";
import { Suspense } from "react";
import { ChecklistBoard } from "@/components/home/checklist-board";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getChecklist } from "@/lib/data";
import { isPersonalUnlocked } from "@/lib/personal-lock";
import { PersonalSection } from "../personal-section";

export const metadata: Metadata = { title: "Activities" };

/** Personal › Activities: the owner's daily, monthly and quarterly checklist (also on the dashboard's side tab). */
export default function ActivitiesPage() {
  return (
    <PersonalSection>
      <PageHeader title="Activities" subtitle="What you do every day, month and quarter. Tick each one off; the ticks start fresh with the next day, month or quarter." />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <Board />
      </Suspense>
    </PersonalSection>
  );
}

async function Board() {
  // Checked here, next to the data: the layout alone cannot stop a page from rendering.
  if (!(await isPersonalUnlocked())) return null;
  const lists = await getChecklist();
  if (!lists) return <p className="text-[15px] text-ink-secondary">Only the owner keeps this checklist.</p>;
  return (
    <div className="max-w-[640px]">
      <ChecklistBoard lists={lists} />
    </div>
  );
}
