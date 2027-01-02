export default function OpsModerationLoading() {
  return (
    <main className="mx-auto w-full flex-1 max-w-5xl px-4 sm:px-6 pb-28 space-y-4">
      <div className="h-11 w-full animate-pulse rounded-full bg-muted" />
      <div className="h-12 w-full animate-pulse rounded-full bg-muted" />
      <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-3 px-4 py-3.5">
            <div className="size-10 shrink-0 animate-pulse rounded-xl bg-muted" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-4 w-44 animate-pulse rounded-md bg-muted" />
              <div className="h-3 w-52 animate-pulse rounded-md bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
