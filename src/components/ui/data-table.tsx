import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Column<T> = {
  key: string;
  /** Leave empty for a chip or icon column; screen readers then hear srHeader (default "Status"). Can be a sort button. */
  header: ReactNode;
  srHeader?: string;
  align?: "right";
  /** e.g. "hidden lg:table-cell" to drop a column on tablets. */
  className?: string;
  cell: (row: T) => ReactNode;
};

export type MobileRow = { title: ReactNode; subtitle?: ReactNode; value?: ReactNode; meta?: ReactNode };

/**
 * One component, two layouts: an iOS-style grouped list on phones and a table from tablet width up.
 * The first column links to the row's page when rowHref is given.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  rowHref,
  tableLink,
  mobile,
  empty = "Nothing here yet.",
  footer,
  fixedLayout = false,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  rowHref?: (row: T) => string | undefined;
  /** On the table, false keeps a row's first cell from being a link (when it holds an input instead). */
  tableLink?: (row: T) => boolean;
  mobile: (row: T) => MobileRow;
  empty?: ReactNode;
  footer?: ReactNode;
  /** Columns keep the widths their classNames give, so several tables on one page line up. */
  fixedLayout?: boolean;
}) {
  if (rows.length === 0) {
    return <div className="surface px-5 py-12 text-center text-[15px] text-ink-secondary">{empty}</div>;
  }

  return (
    <>
      <ul className="surface divide-y divide-hairline overflow-hidden md:hidden">
        {rows.map((row) => {
          const m = mobile(row);
          const href = rowHref?.(row);
          const content = (
            // Name and amount on top with the whole width; details under them, and the tags and buttons beside
            // the details when they fit, else on a line of their own, so nothing squeezes the name.
            <div className="px-4 py-3">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1 text-[15px] leading-snug text-ink [overflow-wrap:anywhere]">{m.title}</div>
                {m.value && <div className="shrink-0 pt-px text-right text-[15px] font-medium tabular-nums text-ink">{m.value}</div>}
                {href && <ChevronRight size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-ink-tertiary" aria-hidden />}
              </div>
              {(m.subtitle || m.meta) && (
                <div className="mt-0.5 flex flex-wrap items-end gap-x-3 gap-y-2">
                  {m.subtitle && <div className="line-clamp-2 min-w-[58%] flex-1 text-[13px] leading-snug text-ink-secondary">{m.subtitle}</div>}
                  {m.meta && <div className="-mb-1 ml-auto flex max-w-full shrink-0 items-center justify-end gap-2 [&>*]:flex-wrap">{m.meta}</div>}
                </div>
              )}
            </div>
          );
          return (
            <li key={rowKey(row)}>
              {href ? (
                <Link href={href} className="block active:bg-card-subtle">
                  {content}
                </Link>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ul>

      {/* Rows without links leave nothing to tab to, so the wrapper itself takes focus for sideways scrolling. */}
      {/* relative: the header's screen-reader labels are placed inside this box, so they can't widen the page. */}
      <div className="surface relative hidden overflow-x-auto md:block" tabIndex={rowHref ? undefined : 0}>
        <table className={cn("w-full text-[15px]", fixedLayout && "min-w-[960px] table-fixed")}>
          <thead>
            <tr className="border-b border-hairline bg-[#f2f7fd]">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    "whitespace-nowrap px-4 py-3 text-left text-[12px] font-medium text-[#3d5a80] first:pl-6 last:pr-6",
                    c.align === "right" && "text-right",
                    c.className,
                  )}
                >
                  {c.header || <span className="sr-only">{c.srHeader ?? "Status"}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {rows.map((row) => {
              const href = rowHref?.(row);
              return (
                <tr key={rowKey(row)} className="h-12 hover:bg-card-subtle">
                  {columns.map((c, i) => (
                    <td
                      key={c.key}
                      className={cn(
                        "px-4 py-2.5 align-middle first:pl-6 last:pr-6",
                        c.align === "right" && "text-right tabular-nums",
                        c.className,
                      )}
                    >
                      {i === 0 && href && tableLink?.(row) !== false ? (
                        <Link href={href} className="font-medium text-ink hover:text-link hover:underline">
                          {c.cell(row)}
                        </Link>
                      ) : (
                        c.cell(row)
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
          {footer && <tfoot className="border-t border-hairline">{footer}</tfoot>}
        </table>
      </div>
    </>
  );
}
