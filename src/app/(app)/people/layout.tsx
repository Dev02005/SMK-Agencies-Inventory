import type { ReactNode } from "react";

/** People: the staff list; each person's own page has their attendance, targets, sub-dealer mapping and salary. */
export default function PeopleLayout({ children }: { children: ReactNode }) {
  return <div className="animate-fade-up">{children}</div>;
}
