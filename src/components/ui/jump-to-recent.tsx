import { History } from "lucide-react";

/**
 * Beside Filter & sort (and Emergency, where there is one): jumps straight down to the Recent ... list at the
 * bottom of the page, past the dated groups above it — handy when the picked dates leave that part empty.
 */
export function JumpToRecentButton({ anchor, what }: { anchor: string; what: string }) {
  return (
    <a
      href={`#${anchor}`}
      aria-label={`Jump to recent ${what}`}
      title={`Recent ${what}`}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-divider bg-card px-2.5 text-[13px] font-semibold text-ink-tertiary transition-colors hover:border-ink-tertiary hover:text-ink"
    >
      <History size={17} strokeWidth={2.1} aria-hidden />
    </a>
  );
}
