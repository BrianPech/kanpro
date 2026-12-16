import type { KpiComparison } from "../types/dashboard";

export function buildMonthlyComparison(
  current: number,
  previous: number,
  unitLabel: string
): KpiComparison {
  const delta = current - previous;

  if (previous <= 0) {
    if (current <= 0) {
      return {
        percentChange: 0,
        delta: 0,
        trend: "neutral",
        label: "Sin cambios vs mes pasado",
      };
    }

    return {
      percentChange: null,
      delta: current,
      trend: "up",
      label: `+${current} ${unitLabel} este mes`,
    };
  }

  const percentChange = Math.round((delta / previous) * 100);
  if (percentChange === 0) {
    return {
      percentChange: 0,
      delta,
      trend: "neutral",
      label: "Sin cambios vs mes pasado",
    };
  }

  const sign = percentChange > 0 ? "+" : "";
  return {
    percentChange,
    delta,
    trend: percentChange > 0 ? "up" : "down",
    label: `${sign}${percentChange}% vs mes pasado`,
  };
}
