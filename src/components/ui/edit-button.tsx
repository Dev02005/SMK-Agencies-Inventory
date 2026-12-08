"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";

/**
 * A small pencil that opens a record's edit page. A button (not a link) so it can sit inside a row that is itself a
 * link; the click goes no further than this.
 */
export function EditButton({ href, label, className }: { href: string; label: string; className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        router.push(href);
      }}
      className={cn("grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-ink-secondary transition-colors hover:bg-black/[0.05] hover:text-ink", className)}
    >
      <Pencil size={16} strokeWidth={1.9} aria-hidden />
    </button>
  );
}
