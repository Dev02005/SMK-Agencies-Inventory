import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  back,
  actions,
  settings,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: ReactNode;
  actions?: ReactNode;
  /** The ⋯ with this page's own settings (PageSettings). It moves to the right end of the page's tab row when there is one; else it stays here, after the page's own buttons. */
  settings?: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 md:mb-7">
      <div className="min-w-0">
        {back}
        <h1 className="text-[28px] font-semibold leading-[34px] tracking-[-0.6px] text-ink md:text-[32px] md:leading-[38px]">{title}</h1>
        {subtitle && <div className="mt-1.5 text-[15px] text-ink-secondary">{subtitle}</div>}
      </div>
      {(actions || settings) && (
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {settings}
        </div>
      )}
    </header>
  );
}
