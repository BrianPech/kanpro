"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { DateRange } from "react-day-picker";
import { HugeiconsIcon } from "@hugeicons/react";
import { Calendar03Icon, RefreshIcon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { OverviewRangePreset } from "@/modules/admin/schemas/overview.schema";

interface OverviewHeaderProps {
  preset: OverviewRangePreset;
  fromDate: string;
  toDate: string;
  windowLabel: string;
  generatedAt: string;
}

function formatDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocalDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatUpdatedAt(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return "Justo ahora";
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function OverviewHeader({
  preset,
  fromDate,
  toDate,
  windowLabel,
  generatedAt,
}: OverviewHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = React.useTransition();
  const [popoverOpen, setPopoverOpen] = React.useState(false);

  const [selectedRange, setSelectedRange] = React.useState<DateRange | undefined>(
    () => ({
      from: parseLocalDate(fromDate),
      to: parseLocalDate(toDate),
    })
  );

  const handlePopoverOpenChange = (open: boolean) => {
    if (open) {
      setSelectedRange({
        from: parseLocalDate(fromDate),
        to: parseLocalDate(toDate),
      });
    }
    setPopoverOpen(open);
  };

  const applyParams = React.useCallback(
    (next: { range: OverviewRangePreset; from?: string; to?: string }) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("range", next.range);
      if (next.range === "custom" && next.from && next.to) {
        params.set("from", next.from);
        params.set("to", next.to);
      } else {
        params.delete("from");
        params.delete("to");
      }

      startTransition(() => {
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      });
    },
    [pathname, router, searchParams]
  );

  const handlePresetChange = (values: string[]) => {
    const nextValue = values[0] as OverviewRangePreset | undefined;
    if (!nextValue || nextValue === "custom") return;
    applyParams({ range: nextValue });
  };

  const handleApplyCustomRange = () => {
    if (!selectedRange?.from) return;
    const from = formatDateInput(selectedRange.from);
    const to = formatDateInput(selectedRange.to ?? selectedRange.from);
    setPopoverOpen(false);
    applyParams({ range: "custom", from, to });
  };

  const handleRefresh = () => {
    startTransition(() => {
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Overview
        </h1>
        <p className="text-sm text-muted-foreground">
          Estado general de KanPro, actividad de la plataforma y asuntos que requieren atención administrativa.
        </p>
        <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
          <span>Última actualización: {formatUpdatedAt(generatedAt)}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={isPending}
            className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <HugeiconsIcon
              icon={RefreshIcon}
              strokeWidth={2}
              data-icon="inline-start"
              className={isPending ? "animate-spin" : undefined}
            />
            Actualizar
          </Button>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <ToggleGroup
          value={preset === "custom" ? [] : [preset]}
          onValueChange={handlePresetChange}
          variant="outline"
          size="sm"
          spacing={0}
          aria-label="Filtrar por periodo"
        >
          <ToggleGroupItem value="today" aria-label="Hoy">
            Hoy
          </ToggleGroupItem>
          <ToggleGroupItem value="7d" aria-label="Últimos 7 días">
            7 días
          </ToggleGroupItem>
          <ToggleGroupItem value="30d" aria-label="Últimos 30 días">
            30 días
          </ToggleGroupItem>
        </ToggleGroup>

        <Popover open={popoverOpen} onOpenChange={handlePopoverOpenChange}>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant={preset === "custom" ? "secondary" : "outline"}
                size="sm"
                className="tabular-nums"
              />
            }
          >
            <HugeiconsIcon
              icon={Calendar03Icon}
              strokeWidth={2}
              data-icon="inline-start"
            />
            {preset === "custom" ? windowLabel : "Personalizado"}
          </PopoverTrigger>

          <PopoverContent align="end" className="w-auto p-3">
            <Calendar
              mode="range"
              selected={selectedRange}
              onSelect={setSelectedRange}
              disabled={{ after: new Date() }}
              numberOfMonths={1}
            />
            <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setPopoverOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleApplyCustomRange}
                disabled={!selectedRange?.from}
              >
                Aplicar periodo
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
