import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getMyQuickNotes, getNow } from "@/lib/data";
import { isPersonalUnlocked } from "@/lib/personal-lock";
import { PersonalSection } from "../personal-section";
import { PersonalNotes } from "./personal-notes";

export const metadata: Metadata = { title: "Notes" };

export default function NotesPage() {
  return (
    <PersonalSection>
      <PageHeader title="Notes & reminders" subtitle="Notes to remember, and reminders that pop up at their time and wait on the bell. Tick one off and it moves to Done." />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <NoteList />
      </Suspense>
    </PersonalSection>
  );
}

async function NoteList() {
  // Checked here, next to the data: the layout alone cannot stop a page from rendering.
  if (!(await isPersonalUnlocked())) return null;
  const [notes, now] = await Promise.all([getMyQuickNotes(), getNow()]);
  return <PersonalNotes initial={notes} nowMs={now} />;
}
