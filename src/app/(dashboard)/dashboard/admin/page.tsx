import * as React from "react";
import { resolveOverviewWindow } from "@/modules/admin/schemas/overview.schema";
import { getAdminOverviewData } from "@/modules/admin/services/admin-overview.service";
import { OverviewActivityChart } from "@/modules/admin/components/overview/overview-activity-chart";
import { OverviewAttentionQueue } from "@/modules/admin/components/overview/overview-attention-queue";
import { OverviewHeader } from "@/modules/admin/components/overview/overview-header";
import { OverviewKpis } from "@/modules/admin/components/overview/overview-kpis";
import { OverviewRecentActivity } from "@/modules/admin/components/overview/overview-recent-activity";
import { OverviewSupervision } from "@/modules/admin/components/overview/overview-supervision";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = {
  title: "Overview | K'anPro Admin",
  description:
    "Centro de control del panel administrativo de KanPro: estado general, actividad y pendientes de atención.",
};

interface AdminDashboardPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminDashboardPage({
  searchParams,
}: AdminDashboardPageProps) {
  const resolvedSearchParams = await searchParams;
  const window = resolveOverviewWindow(resolvedSearchParams);
  const overview = await getAdminOverviewData(window);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 pb-6">
      <React.Suspense fallback={<Skeleton className="h-20 w-full rounded-xl" />}>
        <OverviewHeader
          preset={overview.window.preset}
          fromDate={overview.window.fromDate}
          toDate={overview.window.toDate}
          windowLabel={overview.window.label}
          generatedAt={overview.generatedAt}
        />
      </React.Suspense>

      <OverviewKpis
        kpis={overview.kpis}
        windowLabel={overview.window.label}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <OverviewActivityChart
            activity={overview.activity}
            windowLabel={overview.window.label}
          />
        </div>
        <div className="lg:col-span-4">
          <OverviewAttentionQueue attention={overview.attention} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <OverviewRecentActivity recentActivity={overview.recentActivity} />
        </div>
        <div className="lg:col-span-5">
          <OverviewSupervision
            supervision={overview.supervision}
            permissions={overview.access.permissions}
            isSuperAdmin={overview.access.isSuperAdmin}
          />
        </div>
      </div>
    </div>
  );
}
