import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOpsKpiSummary } from "@/modules/ops/services/ops-home.service";

export function OpsHomeKpisSkeleton() {
  return (
    <section className="space-y-2">
      <div className="mx-3 h-3.5 w-24 animate-pulse rounded bg-muted" />
      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-2xl border border-border bg-card"
          />
        ))}
      </div>
    </section>
  );
}

export async function OpsHomeKpisSection() {
  const [t, locale] = await Promise.all([
    getTranslations("ops.home"),
    getLocale(),
  ]);
  const adminClient = createAdminClient();
  const metrics = await getOpsKpiSummary(adminClient);
  const formatter = new Intl.NumberFormat(locale === "en" ? "en-US" : "es-MX");

  return (
    <section aria-labelledby="ops-home-kpis" className="space-y-2">
      <h2
        id="ops-home-kpis"
        className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
      >
        {t("sections.summary")}
      </h2>

      <div className="grid grid-cols-2 gap-3">
        {metrics.map((metric) => {
          const sign =
            metric.delta.direction === "up"
              ? "+"
              : metric.delta.direction === "down"
              ? ""
              : "";
          const deltaLabel = `${sign}${metric.delta.percent ?? 0}%`;

          return (
            <div
              key={metric.id}
              className="rounded-2xl border border-border bg-card p-4 space-y-2"
            >
              <p className="text-xs font-medium text-muted-foreground">
                {t(`kpis.${metric.id}`)}
              </p>
              <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                {formatter.format(metric.total)}
              </p>
              <p
                className={cn(
                  "text-[11px] font-medium tabular-nums",
                  metric.delta.direction === "up" &&
                    "text-emerald-700 dark:text-emerald-400",
                  metric.delta.direction === "down" && "text-destructive",
                  metric.delta.direction === "flat" && "text-muted-foreground"
                )}
              >
                {t("kpis.deltaVsPrev", { delta: deltaLabel })}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
