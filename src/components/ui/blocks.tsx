import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "./button";
import { cn } from "@/lib/cn";
export { IconBadge, iconBadgeClass, Squircle, type IconBadgeTone, type IconBadgeSize } from "./icon-badge";

import type { LucideIcon } from "lucide-react";

const iconToneStyles: Record<string, string> = {
  gold: "bg-gold-50 text-gold-600 border border-gold-200/60",
  dark: "bg-ink-900 text-gold-300 shadow-xs",
  emerald: "bg-emerald-50 text-emerald-600 border border-emerald-200/60",
  good: "bg-emerald-50 text-emerald-600 border border-emerald-200/60",
  rose: "bg-rose-50 text-rose-600 border border-rose-200/60",
  danger: "bg-rose-50 text-rose-600 border border-rose-200/60",
  sky: "bg-sky-50 text-sky-600 border border-sky-200/60",
  accent: "bg-gold-50 text-gold-600 border border-gold-200/60",
  amber: "bg-amber-50 text-amber-600 border border-amber-200/60",
  warning: "bg-amber-50 text-amber-600 border border-amber-200/60",
  teal: "bg-sky-50 text-sky-600 border border-sky-200/60",
  purple: "bg-purple-soft text-purple border border-purple-200/60",
  neutral: "bg-card-subtle text-ink-secondary border border-hairline",
};

/** White card with a title row and an optional action link on the right. */
export function SectionCard({
  title,
  icon: Icon,
  iconTone = "accent",
  action,
  className,
  children,
}: {
  title?: ReactNode;
  icon?: LucideIcon;
  iconTone?: "gold" | "dark" | "emerald" | "good" | "rose" | "danger" | "sky" | "accent" | "amber" | "warning" | "teal" | "purple" | "neutral";
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("surface p-5 md:p-6", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && (
            <h2 className="flex items-center gap-3 text-[17px] font-semibold tracking-[-0.3px] text-ink">
              {Icon && (
                <span className={cn("grid h-9 w-9 place-items-center rounded-xl shrink-0", iconToneStyles[iconTone])}>
                  <Icon size={17} strokeWidth={2.2} aria-hidden />
                </span>
              )}
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "danger" | "good" | "warning";
  className?: string;
}) {
  return (
    <section data-tone={tone} className={cn("surface stat-card min-w-0 p-3.5 md:p-5", className)}>
      <h2 className="flex items-center gap-1.5 truncate text-[12px] font-medium text-ink-secondary md:text-[13px]">
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-[color:var(--stat)]" />
        {label}
      </h2>
      <p
        className={cn(
          "mt-1.5 truncate text-[15px] font-semibold tabular-nums tracking-[-0.2px] md:text-[22px]",
          tone === "danger" ? "text-danger" : tone === "good" ? "text-good" : tone === "warning" ? "text-warning" : "text-ink",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 truncate text-[12px] text-ink-secondary">{hint}</p>}
    </section>
  );
}

/** Stat cards: a swipeable row on phones (so numbers never get cut off), an even grid from tablet width up. */
export function StatRow({ children, className, label = "Summary" }: { children: ReactNode; className?: string; label?: string }) {
  const count = Array.isArray(children) ? children.filter(Boolean).length : 1;
  return (
    // Focusable so the row can be scrolled with the keyboard on phones, where it swipes sideways.
    <div
      role="group"
      aria-label={label}
      tabIndex={0}
      className={cn(
        "no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:gap-4 md:overflow-visible md:px-0 md:pb-0",
        "[&>*]:min-w-[46%] [&>*]:snap-start md:[&>*]:min-w-0",
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {children}
    </div>
  );
}

/** The way back to the page above, as a proper button (left arrow and the page's name), on every page that has one. */
export function BackLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <ButtonLink href={href} variant="secondary" size="sm" icon={ChevronLeft} className={cn("mb-3 h-9 w-fit rounded-full pl-2.5 pr-3.5 text-[14px] print:hidden", className)}>
      {children}
    </ButtonLink>
  );
}

export function DetailList({ items, className }: { items: { label: string; value: ReactNode }[]; className?: string }) {
  return (
    <dl className={cn("divide-y divide-hairline", className)}>
      {items
        .filter((i) => i.value !== undefined && i.value !== null && i.value !== "")
        .map((i) => (
          <div key={i.label} className="flex justify-between gap-4 py-2.5 text-[15px]">
            <dt className="shrink-0 text-ink-secondary">{i.label}</dt>
            <dd className="min-w-0 text-right text-ink">{i.value}</dd>
          </div>
        ))}
    </dl>
  );
}

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-hairline", className)} aria-hidden />;
}

export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="surface space-y-3 p-5" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-10" />
      ))}
    </div>
  );
}
