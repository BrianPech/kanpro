import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function CompanyPayrollLoading() {
  return (
    <div className="space-y-6 animate-in fade-in duration-200" aria-busy="true" aria-label="Cargando módulo de nómina">
      {/* Header Skeleton */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-border/60">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Skeleton className="h-8 w-52 rounded-lg" />
            <Skeleton className="h-6 w-28 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
          <Skeleton className="h-4 w-80 max-w-full rounded-md" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-10 w-56 rounded-lg" />
          <Skeleton className="h-10 w-28 rounded-lg" />
          <Skeleton className="h-10 w-36 rounded-lg" />
        </div>
      </div>

      {/* Tabs Skeleton */}
      <div className="flex items-center gap-6 border-b border-border/60 pb-2.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-5 w-24 rounded-md" />
        ))}
      </div>

      {/* KPI Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4 rounded-xl border-primary/20 bg-primary/[0.03] shadow-none space-y-2.5">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="size-6 rounded-md" />
          </div>
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-3 w-32" />
        </Card>
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className="p-4 rounded-xl border-border/60 shadow-none space-y-2.5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="size-6 rounded-md" />
            </div>
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-3 w-36" />
          </Card>
        ))}
      </div>

      {/* Table Skeleton */}
      <Card className="overflow-hidden border-border/60 shadow-none">
        <div className="p-4 border-b border-border/60 flex flex-col sm:flex-row gap-3 justify-between">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <Skeleton className="h-10 flex-1 max-w-md rounded-lg" />
            <Skeleton className="h-10 w-full sm:w-52 rounded-lg" />
          </div>
          <Skeleton className="h-6 w-36 rounded-full" />
        </div>
        <div className="divide-y divide-border/60">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <Skeleton className="size-9 rounded-lg shrink-0" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-28" />
                </div>
              </div>
              <div className="hidden md:flex items-center gap-6">
                <Skeleton className="h-4 w-10" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-24" />
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="h-8 w-20 rounded-md" />
                <Skeleton className="h-8 w-20 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
