import * as React from "react";
import { getTranslations } from "next-intl/server";
import {
  OpsHomeAttentionSection,
  OpsHomeAttentionSkeleton,
} from "@/modules/ops/components/home/ops-home-attention";
import {
  OpsHomeKpisSection,
  OpsHomeKpisSkeleton,
} from "@/modules/ops/components/home/ops-home-kpis";
import {
  OpsHomeActivitySection,
  OpsHomeActivitySkeleton,
} from "@/modules/ops/components/home/ops-home-activity";

export default async function OpsHomePage() {
  const t = await getTranslations("ops.toolbar");

  return (
    <main className="mx-auto w-full flex-1 max-w-5xl px-4 sm:px-6 pt-1 pb-28 space-y-6">
      <h1 className="sr-only">{t("home")}</h1>

      <React.Suspense fallback={<OpsHomeAttentionSkeleton />}>
        <OpsHomeAttentionSection />
      </React.Suspense>

      <React.Suspense fallback={<OpsHomeKpisSkeleton />}>
        <OpsHomeKpisSection />
      </React.Suspense>

      <React.Suspense fallback={<OpsHomeActivitySkeleton />}>
        <OpsHomeActivitySection />
      </React.Suspense>
    </main>
  );
}
