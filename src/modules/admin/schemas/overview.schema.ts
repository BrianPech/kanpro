import { z } from "zod";

export const OVERVIEW_PRESETS = ["today", "7d", "30d", "custom"] as const;
export type OverviewRangePreset = (typeof OVERVIEW_PRESETS)[number];

const isoDateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)");

export const overviewQuerySchema = z.object({
  range: z.enum(OVERVIEW_PRESETS).default("30d"),
  from: isoDateStringSchema.optional(),
  to: isoDateStringSchema.optional(),
});

export type OverviewQueryInput = z.input<typeof overviewQuerySchema>;
export type OverviewQuery = z.infer<typeof overviewQuerySchema>;

export interface ResolvedDateWindow {
  preset: OverviewRangePreset;
  from: Date;
  to: Date;
  fromIso: string;
  toIso: string;
  previousFrom: Date;
  previousTo: Date;
  previousFromIso: string;
  previousToIso: string;
  daysCount: number;
  label: string;
}

const MS_PER_DAY = 86_400_000;
const MAX_CUSTOM_RANGE_DAYS = 180;

function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0)
  );
}

function endOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999)
  );
}

function parseUtcDate(dateStr: string): Date | null {
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function resolveOverviewWindow(
  rawInput?: Record<string, string | string[] | undefined>,
  now: Date = new Date()
): ResolvedDateWindow {
  const normalized = {
    range: Array.isArray(rawInput?.range) ? rawInput.range[0] : rawInput?.range,
    from: Array.isArray(rawInput?.from) ? rawInput.from[0] : rawInput?.from,
    to: Array.isArray(rawInput?.to) ? rawInput.to[0] : rawInput?.to,
  };

  const parsed = overviewQuerySchema.safeParse(normalized);
  const query: OverviewQuery = parsed.success
    ? parsed.data
    : { range: "30d" };

  const todayEnd = endOfUtcDay(now);
  const todayStart = startOfUtcDay(now);

  let from = new Date(todayStart.getTime() - 29 * MS_PER_DAY);
  let to = todayEnd;
  let preset: OverviewRangePreset = query.range;
  let label = "Últimos 30 días";

  if (query.range === "today") {
    from = todayStart;
    to = todayEnd;
    label = "Hoy";
  } else if (query.range === "7d") {
    from = new Date(todayStart.getTime() - 6 * MS_PER_DAY);
    to = todayEnd;
    label = "Últimos 7 días";
  } else if (query.range === "custom" && query.from && query.to) {
    const parsedFrom = parseUtcDate(query.from);
    const parsedTo = parseUtcDate(query.to);
    if (parsedFrom && parsedTo) {
      const orderedFrom = parsedFrom <= parsedTo ? parsedFrom : parsedTo;
      const orderedTo = parsedFrom <= parsedTo ? parsedTo : parsedFrom;
      const spanDays =
        Math.floor((orderedTo.getTime() - orderedFrom.getTime()) / MS_PER_DAY) + 1;
      const clampedFrom =
        spanDays > MAX_CUSTOM_RANGE_DAYS
          ? new Date(orderedTo.getTime() - (MAX_CUSTOM_RANGE_DAYS - 1) * MS_PER_DAY)
          : orderedFrom;

      from = startOfUtcDay(clampedFrom);
      to = endOfUtcDay(orderedTo);
      label = `${formatDateKey(from)} a ${formatDateKey(to)}`;
    } else {
      preset = "30d";
    }
  } else if (query.range === "custom") {
    preset = "30d";
  }

  const daysCount = Math.max(
    1,
    Math.round((startOfUtcDay(to).getTime() - startOfUtcDay(from).getTime()) / MS_PER_DAY) + 1
  );
  const previousTo = new Date(from.getTime() - 1);
  const previousFrom = startOfUtcDay(
    new Date(startOfUtcDay(from).getTime() - daysCount * MS_PER_DAY)
  );

  return {
    preset,
    from,
    to,
    fromIso: from.toISOString(),
    toIso: to.toISOString(),
    previousFrom,
    previousTo,
    previousFromIso: previousFrom.toISOString(),
    previousToIso: previousTo.toISOString(),
    daysCount,
    label,
  };
}

export function calculateDeltaPercent(
  current: number,
  previous: number
): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }
  return Math.round(((current - previous) / previous) * 100);
}
