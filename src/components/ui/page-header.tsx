import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  back,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 md:mb-7">
      <div className="min-w-0">
        {back}
        <h1 className="text-[28px] font-semibold leading-[34px] tracking-[-0.6px] text-ink md:text-[32px] md:leading-[38px]">{title}</h1>
        {subtitle && <div className="mt-1.5 text-[15px] text-ink-secondary">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
