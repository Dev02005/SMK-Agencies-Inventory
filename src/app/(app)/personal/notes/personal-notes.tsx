"use client";

import { useEffect, useState } from "react";
import { Notes } from "@/components/shell/notes-ball";
import type { QuickNote } from "@/lib/data";
import { NOTES_CHANGE_EVENT, notifyNotesChanged } from "@/lib/notes-events";

/**
 * Personal › Notes & reminders: the same notes as the floating notes ball (saved for the signed-in person on every
 * device), with their reminders. A change here shows in the ball at once, and the other way round.
 */
export function PersonalNotes({ initial }: { initial: QuickNote[] }) {
  const [notes, setNotes] = useState<QuickNote[]>(initial);
  useEffect(() => {
    const onExternal = (e: Event) => {
      const detail = (e as CustomEvent<QuickNote[]>).detail;
      if (Array.isArray(detail)) setNotes(detail);
    };
    window.addEventListener(NOTES_CHANGE_EVENT, onExternal);
    return () => window.removeEventListener(NOTES_CHANGE_EVENT, onExternal);
  }, []);
  return (
    <section className="surface mx-auto max-w-[720px] p-5">
      <Notes
        notes={notes}
        onNotes={(next) => {
          setNotes(next);
          notifyNotesChanged(next);
        }}
      />
    </section>
  );
}
