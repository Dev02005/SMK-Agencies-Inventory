import type { QuickNote } from "@/lib/data";

export const NOTES_CHANGE_EVENT = "ska:notes-change";

export function notifyNotesChanged(notes: QuickNote[]) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<QuickNote[]>(NOTES_CHANGE_EVENT, { detail: notes }));
}
