export default function OpsCompanyDetailLoading() {
  return (
    <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 pt-2 pb-28 space-y-6">
      <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4">
        <div className="size-14 shrink-0 animate-pulse rounded-2xl bg-muted" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-5 w-48 animate-pulse rounded-md bg-muted" />
          <div className="h-4 w-32 animate-pulse rounded-full bg-muted" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="h-[72px] animate-pulse rounded-2xl border border-border bg-card"
          />
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center justify-between px-4 py-3.5">
            <div className="h-3.5 w-24 animate-pulse rounded-md bg-muted" />
            <div className="h-3.5 w-40 animate-pulse rounded-md bg-muted" />
          </div>
        ))}
      </div>
    </main>
  );
}
