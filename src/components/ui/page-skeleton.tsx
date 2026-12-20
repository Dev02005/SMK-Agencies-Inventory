/**
 * What a screen shows the moment it is tapped, while its records load: the page title, three figure cards and a
 * table, as grey blocks. Used by the loading.tsx files, so moving between screens answers at once.
 */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse">
      <div className="mb-5 md:mb-7">
        <div className="h-8 w-48 rounded-lg bg-card-subtle md:h-9" />
        <div className="mt-2.5 h-4 w-72 max-w-full rounded bg-card-subtle" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="surface h-[104px] p-5">
            <div className="h-3.5 w-24 rounded bg-card-subtle" />
            <div className="mt-3 h-6 w-32 rounded bg-card-subtle" />
          </div>
        ))}
      </div>
      <div className="surface mt-5 overflow-hidden">
        <div className="h-11 border-b border-hairline bg-card-subtle/60" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-4 border-b border-hairline px-5 py-4 last:border-0">
            <div className="h-4 w-1/3 rounded bg-card-subtle" />
            <div className="h-4 w-1/5 rounded bg-card-subtle" />
            <div className="ml-auto h-4 w-20 rounded bg-card-subtle" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
