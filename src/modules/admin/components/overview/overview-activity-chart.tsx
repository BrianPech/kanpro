"use client";

import * as React from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Activity01Icon,
  AlertCircleIcon,
} from "@hugeicons/core-free-icons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type {
  ActivitySeriesSummary,
  SectionResult,
} from "@/modules/admin/services/admin-overview.service";

type MetricKey = "companies" | "candidates" | "vacancies" | "applications";

const METRIC_OPTIONS: Array<{
  key: MetricKey;
  label: string;
  fullLabel: string;
}> = [
  { key: "companies", label: "Empresas", fullLabel: "Nuevas empresas" },
  { key: "candidates", label: "Candidatos", fullLabel: "Nuevos candidatos" },
  { key: "vacancies", label: "Vacantes", fullLabel: "Vacantes publicadas" },
  { key: "applications", label: "Postulaciones", fullLabel: "Postulaciones recibidas" },
];

const chartConfig = {
  companies: {
    label: "Nuevas empresas",
    color: "var(--chart-4)",
  },
  candidates: {
    label: "Nuevos candidatos",
    color: "var(--chart-2)",
  },
  vacancies: {
    label: "Vacantes publicadas",
    color: "var(--chart-3)",
  },
  applications: {
    label: "Postulaciones",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

const numberFormatter = new Intl.NumberFormat("es-MX");

function formatShortAxisDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
  }).format(date);
}

interface OverviewActivityChartProps {
  activity: SectionResult<ActivitySeriesSummary>;
  windowLabel: string;
}

export function OverviewActivityChart({
  activity,
  windowLabel,
}: OverviewActivityChartProps) {
  const [selectedMetric, setSelectedMetric] =
    React.useState<MetricKey>("companies");

  if (activity.error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Actividad y crecimiento</CardTitle>
          <CardDescription>{windowLabel}</CardDescription>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <HugeiconsIcon icon={AlertCircleIcon} strokeWidth={2} />
            <AlertTitle>Gráfica no disponible</AlertTitle>
            <AlertDescription>{activity.error}</AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const activeOption =
    METRIC_OPTIONS.find((item) => item.key === selectedMetric) ??
    METRIC_OPTIONS[0];
  const summary = activity.data.totals[selectedMetric];
  const hasAnyActivity = activity.data.points.some(
    (point) => point[selectedMetric] > 0
  );

  const handleMetricChange = (values: string[]) => {
    const next = values[0] as MetricKey | undefined;
    if (next) setSelectedMetric(next);
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <CardTitle>Actividad y crecimiento</CardTitle>
          <CardDescription>
            {activeOption.fullLabel} en {windowLabel.toLowerCase()}
          </CardDescription>
          <div className="mt-1 flex flex-wrap items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-semibold text-foreground">
              {numberFormatter.format(summary.current)}
            </span>
            <span className="text-xs text-muted-foreground">
              vs. {numberFormatter.format(summary.previous)} en periodo anterior
              {summary.deltaPercent !== null
                ? ` (${summary.deltaPercent > 0 ? "+" : ""}${summary.deltaPercent}%)`
                : ""}
            </span>
          </div>
        </div>

        <ToggleGroup
          value={[selectedMetric]}
          onValueChange={handleMetricChange}
          variant="outline"
          size="sm"
          spacing={0}
          aria-label="Seleccionar métrica de actividad"
        >
          {METRIC_OPTIONS.map((option) => (
            <ToggleGroupItem key={option.key} value={option.key}>
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </CardHeader>

      <CardContent>
        {!hasAnyActivity ? (
          <Empty className="h-72 border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HugeiconsIcon icon={Activity01Icon} strokeWidth={1.8} />
              </EmptyMedia>
              <EmptyTitle>Sin registros en este periodo</EmptyTitle>
              <EmptyDescription>
                Todavía no hay datos de {activeOption.fullLabel.toLowerCase()} en{" "}
                {windowLabel.toLowerCase()}. Prueba con otro periodo o selecciona
                otra métrica.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ChartContainer
            config={chartConfig}
            className="aspect-auto h-72 w-full"
          >
            <AreaChart
              data={activity.data.points}
              margin={{ left: 4, right: 12, top: 8, bottom: 0 }}
            >
              <defs>
                <linearGradient id="overviewAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={`var(--color-${selectedMetric})`}
                    stopOpacity={0.28}
                  />
                  <stop
                    offset="95%"
                    stopColor={`var(--color-${selectedMetric})`}
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={28}
                tickFormatter={formatShortAxisDate}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                width={32}
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    labelFormatter={(value) =>
                      typeof value === "string" ? formatShortAxisDate(value) : value
                    }
                    indicator="line"
                  />
                }
              />
              <Area
                dataKey={selectedMetric}
                type="monotone"
                fill="url(#overviewAreaFill)"
                stroke={`var(--color-${selectedMetric})`}
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
