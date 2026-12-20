import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getMyQuickNotes } from "@/lib/data";
import { isPersonalUnlocked } from "@/lib/personal-lock";
import { PersonalSection } from "../personal-section";
import { PersonalNotes } from "./personal-notes";

export const metadata: Metadata = { title: "Notes" };

export default function NotesPage() {
  return (
    <PersonalSection>
      <PageHeader title="Notes & reminders" subtitle="Anything you want to remember. Set a reminder and it pops up at that time and waits on the bell. The same notes as the floating notes button." />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <NoteList />
      </Suspense>
    </PersonalSection>
  );
}

async function NoteList() {
  // Checked here, next to the data: the layout alone cannot stop a page from rendering.
  if (!(await isPersonalUnlocked())) return null;
  return <PersonalNotes initial={await getMyQuickNotes()} />;
}
