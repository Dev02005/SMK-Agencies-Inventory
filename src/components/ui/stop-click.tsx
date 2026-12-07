"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Keeps a tap on a button inside a clickable row (a list row that opens the item) from also opening the row.
 * A client component, so server pages can use it: they can't pass click handlers themselves.
 */
export function StopClick({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div onClick={(e) => e.stopPropagation()} className={cn("inline-flex justify-end", className)}>
      {children}
    </div>
  );
}
