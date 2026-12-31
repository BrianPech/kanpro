"use client";

import * as React from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { Minus, Plus } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldError } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  VACANCY_CATEGORIES,
  SHIFT_SCHEDULES,
  type VacancyWizardValues,
} from "../../schemas/vacancy-wizard.schema";
import { getCompanyDepartmentsAction } from "../../actions/areas";
import { VACANCY_PRESETS } from "../../data/vacancy-presets";
import { applyPreset } from "../../factories/vacancy-payload.factory";
import { cn } from "@/lib/utils";

const JORNADA_OPTIONS = [
  { value: "Tiempo Completo", label: "Completo" },
  { value: "Medio Tiempo", label: "Medio tiempo" },
  { value: "Por Horas", label: "Por horas" },
] as const;

interface Step1BasicProps {
  form: UseFormReturn<VacancyWizardValues>;
  onApplyPreset?: (nextValues: VacancyWizardValues) => void;
}

export function Step1Basic({ form, onApplyPreset }: Step1BasicProps) {
  const [companyAreas, setCompanyAreas] = React.useState<
    { id: string; name: string }[]
  >([]);

  React.useEffect(() => {
    getCompanyDepartmentsAction().then((res) => {
      if (res.success && res.data) {
        setCompanyAreas(res.data);
      }
    });
  }, []);

  const categoryOptions = React.useMemo(() => {
    const merged = new Set<string>(VACANCY_CATEGORIES);
    companyAreas.forEach((area) => {
      if (area.name?.trim()) merged.add(area.name.trim());
    });
    return Array.from(merged);
  }, [companyAreas]);

  return (
    <div className="flex flex-col gap-5">
      {/* Encabezado de sección solo en escritorio */}
      <div className="hidden md:flex flex-col gap-[4px]">
        <h2 className="text-[20px] font-semibold leading-[28px] tracking-[-0.015em] text-foreground">
          Datos del puesto
        </h2>
        <p className="text-[13px] font-normal leading-[18px] text-muted-foreground">
          Define el puesto y cuántas personas buscas.
        </p>
      </div>

      {/* Plantilla (opcional) */}
      <Field className="gap-1.5">
        <span className="text-sm font-medium leading-5 text-foreground">
          Plantilla (opcional)
        </span>
        <Select
          value=""
          onValueChange={(id) => {
            const preset = VACANCY_PRESETS.find((p) => p.id === id);
            if (!preset) return;
            const next = applyPreset(form.getValues(), preset);
            form.reset(next, { keepDefaultValues: true });
            form.setValue("title", next.title, {
              shouldDirty: true,
              shouldTouch: true,
            });
            onApplyPreset?.(next);
            form.trigger();
          }}
        >
          <SelectTrigger className="h-11 data-[size=default]:h-11 w-full rounded-xl md:rounded-[8px] border-input bg-card px-3 text-sm font-normal">
            <SelectValue placeholder="Empieza desde una plantilla" />
          </SelectTrigger>
          <SelectContent className="rounded-xl border-border bg-popover shadow-lg">
            {VACANCY_PRESETS.map((preset) => (
              <SelectItem
                key={preset.id}
                value={preset.id}
                className="text-sm font-normal rounded-lg cursor-pointer"
              >
                {preset.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      {/* Nombre del puesto */}
      <Controller
        control={form.control}
        name="title"
        render={({ field, fieldState }) => (
          <Field data-invalid={Boolean(fieldState.error)} className="gap-1.5">
            <label
              htmlFor="vacancy-title"
              className="text-sm font-medium leading-5 text-foreground"
            >
              Nombre del puesto
            </label>
            <Input
              id="vacancy-title"
              value={field.value || ""}
              onChange={(e) => field.onChange(e.target.value)}
              placeholder="Ej. Recepcionista"
              maxLength={80}
              className="h-11 rounded-xl md:rounded-[8px] border-input bg-card px-3 text-base md:text-sm font-normal"
            />
            {fieldState.error?.message && (
              <FieldError>{fieldState.error.message}</FieldError>
            )}
          </Field>
        )}
      />

      {/* Categoría (sin valor por defecto) y Plazas con − y + */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_200px] gap-4 items-start">
        <Controller
          control={form.control}
          name="category"
          render={({ field, fieldState }) => (
            <Field
              data-invalid={Boolean(fieldState.error)}
              className="gap-1.5"
            >
              <span className="text-sm font-medium leading-5 text-foreground">
                Categoría
              </span>
              <Select
                value={field.value || ""}
                onValueChange={(val) => field.onChange(val || "")}
              >
                <SelectTrigger
                  aria-label="Seleccionar categoría"
                  className="h-11 data-[size=default]:h-11 w-full rounded-xl md:rounded-[8px] border-input bg-card px-3 text-sm font-normal"
                >
                  <SelectValue placeholder="Selecciona">
                    {field.value ? field.value : "Selecciona"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border bg-popover shadow-lg">
                  {categoryOptions.map((cat) => (
                    <SelectItem
                      key={cat}
                      value={cat}
                      className="text-sm font-normal rounded-lg cursor-pointer"
                    >
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.error?.message && (
                <FieldError>{fieldState.error.message}</FieldError>
              )}
            </Field>
          )}
        />

        <Controller
          control={form.control}
          name="positions_available"
          render={({ field, fieldState }) => {
            const count = Number(field.value) || 1;
            return (
              <Field
                data-invalid={Boolean(fieldState.error)}
                className="gap-1.5"
              >
                <div className="flex items-center justify-between md:flex-col md:items-stretch gap-2">
                  <label
                    htmlFor="vacancy-positions"
                    className="text-sm font-medium leading-5 text-foreground"
                  >
                    Plazas
                  </label>
                  <div className="inline-flex items-center gap-2 md:justify-between">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={count <= 1}
                      onClick={() => field.onChange(Math.max(1, count - 1))}
                      aria-label="Disminuir plazas"
                      className="size-11 md:size-10 rounded-xl border-input bg-card cursor-pointer"
                    >
                      <Minus aria-hidden="true" className="size-4" />
                    </Button>
                    <span
                      id="vacancy-positions"
                      className="min-w-[36px] text-center text-base font-semibold text-foreground tabular-nums"
                    >
                      {count}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={count >= 99}
                      onClick={() => field.onChange(Math.min(99, count + 1))}
                      aria-label="Aumentar plazas"
                      className="size-11 md:size-10 rounded-xl border-input bg-card cursor-pointer"
                    >
                      <Plus aria-hidden="true" className="size-4" />
                    </Button>
                  </div>
                </div>
                {fieldState.error?.message && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            );
          }}
        />
      </div>

      {/* Jornada (botones segmentados) y Turno */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <Controller
          control={form.control}
          name="employment_type"
          render={({ field, fieldState }) => {
            const current = field.value || "Tiempo Completo";

            return (
              <Field
                data-invalid={Boolean(fieldState.error)}
                className="gap-1.5"
              >
                <span className="text-sm font-medium leading-5 text-foreground">
                  Jornada
                </span>
                <div
                  role="group"
                  aria-label="Jornada"
                  className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1"
                >
                  {JORNADA_OPTIONS.map((opt) => {
                    const active = current === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => field.onChange(opt.value)}
                        className={cn(
                          "min-h-10 rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer truncate",
                          active
                            ? "bg-card text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {fieldState.error?.message && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            );
          }}
        />

        <Controller
          control={form.control}
          name="shift_schedule"
          render={({ field, fieldState }) => (
            <Field
              data-invalid={Boolean(fieldState.error)}
              className="gap-1.5"
            >
              <span className="text-sm font-medium leading-5 text-foreground">
                Turno
              </span>
              <Select
                value={field.value || "Matutino"}
                onValueChange={(val) => field.onChange(val)}
              >
                <SelectTrigger className="h-11 data-[size=default]:h-11 w-full rounded-xl md:rounded-[8px] border-input bg-card px-3 text-sm font-normal">
                  <SelectValue placeholder="Selecciona turno">
                    {field.value || "Matutino"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border bg-popover shadow-lg">
                  {SHIFT_SCHEDULES.map((shift) => (
                    <SelectItem
                      key={shift}
                      value={shift}
                      className="text-sm font-normal rounded-lg cursor-pointer"
                    >
                      {shift}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.error?.message && (
                <FieldError>{fieldState.error.message}</FieldError>
              )}
            </Field>
          )}
        />
      </div>
    </div>
  );
}
