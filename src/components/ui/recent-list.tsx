import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";

/** How many records a list's main page shows; every one, with filters, is on its See all page. */
export const RECENT_COUNT = 10;

/**
 * Under a list on its main page, as Godown stock shows its movements: the latest few under a "Recent ..." heading,
 * then a button to the See all page.
 */
export function RecentList({
  id,
  title,
  shown,
  total,
  seeAllHref,
  seeAllLabel,
  children,
}: {
  /** Set so a JumpToRecentButton elsewhere on the page can jump straight here. */
  id?: string;
  title: string;
  shown: number;
  total: number;
  seeAllHref: string;
  seeAllLabel: string;
  children: ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-20 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2 pt-2">
        <h2 className="text-[22px] font-semibold tracking-[-0.3px] text-ink">{title}</h2>
        <span className="text-[13px] text-ink-secondary">
          The latest {shown} of {total}
        </span>
      </div>
      {children}
      {total > 0 && (
        <div className="flex justify-center">
          <ButtonLink href={seeAllHref} variant="secondary" trailingIcon={ChevronRight}>
            {seeAllLabel}
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
