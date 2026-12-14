import { History } from "lucide-react";
import Link from "next/link";

/** Beside Filter & sort (and Emergency, where there is one): opens the full See all page for this list. */
export function JumpToRecentButton({ href, what }: { href: string; what: string }) {
  return (
    <Link
      href={href}
      aria-label={`See all ${what}`}
      title={`See all ${what}`}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-divider bg-card px-2.5 text-[13px] font-semibold text-ink-tertiary transition-colors hover:border-ink-tertiary hover:text-ink"
    >
      <History size={17} strokeWidth={2.1} aria-hidden />
    </Link>
  );
}
