export function CandidateSectionSkeleton() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 py-4 animate-pulse" aria-busy="true">
      <div className="h-8 w-48 rounded-lg bg-muted" />
      <div className="h-4 w-72 rounded-md bg-muted/70" />
      <div className="grid gap-4 pt-2 sm:grid-cols-2">
        <div className="h-36 rounded-2xl bg-muted/60" />
        <div className="h-36 rounded-2xl bg-muted/60" />
      </div>
      <div className="h-48 rounded-2xl bg-muted/50" />
    </div>
  );
}
