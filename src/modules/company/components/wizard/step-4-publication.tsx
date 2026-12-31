"use client";

import * as React from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { MapPin } from "@/components/ui/icons";
import { Field, FieldError } from "@/components/ui/field";
import { PhoneNumberInput } from "@/components/shared/phone-number-input";
import { formatSalaryDisplay } from "@/lib/formatters";
import { type VacancyWizardValues } from "../../schemas/vacancy-wizard.schema";
import { cn } from "@/lib/utils";

interface Step4PublicationProps {
  form: UseFormReturn<VacancyWizardValues>;
  companyName?: string;
  onEditStep?: (step: 1 | 2 | 3) => void;
  onOpenPreviewDrawer?: () => void;
  isEditing?: boolean;
}

const CONTACT_CHANNELS: {
  value: "whatsapp" | "platform" | "both";
  label: string;
}[] = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "platform", label: "K'anPro" },
  { value: "both", label: "Ambos" },
];

const FREQUENCY_LABELS: Record<string, string> = {
  semanal: "semanal",
  quincenal: "quincenal",
  mensual: "mensual",
};

export function Step4Publication({
  form,
  companyName = "Tu empresa",
  onEditStep,
}: Step4PublicationProps) {
  const values = useWatch({ control: form.control }) as VacancyWizardValues;
  const activeMethod = values.preferred_contact_method || "whatsapp";
  const showWhatsApp = activeMethod === "whatsapp" || activeMethod === "both";

  const salaryText = React.useMemo(() => {
    const freq = FREQUENCY_LABELS[values.payment_frequency || "quincenal"] || "quincenal";
    if (values.salary_min != null && values.salary_max != null) {
      return `${formatSalaryDisplay(values.salary_min)} – ${formatSalaryDisplay(values.salary_max)} ${freq}`;
    }
    if (values.salary_min != null) {
      return `Desde ${formatSalaryDisplay(values.salary_min)} ${freq}`;
    }
    if (values.salary_max != null) {
      return `Hasta ${formatSalaryDisplay(values.salary_max)} ${freq}`;
    }
    return "Sueldo a convenir";
  }, [values.salary_min, values.salary_max, values.payment_frequency]);

  const locationText = [values.zone, values.location].filter(Boolean).join(" · ");
  const benefitsList = Array.isArray(values.benefits) ? values.benefits : [];
  const skillsList = Array.isArray(values.skills) ? values.skills : [];
  const cleanDescription = (values.description || "")
    .replace(/<[^>]+>/g, " ")
    .trim();

  return (
    <div className="flex flex-col gap-5">
      {/* Encabezado solo en escritorio */}
      <div className="hidden md:flex flex-col gap-[4px]">
        <h2 className="text-[20px] font-semibold leading-[28px] tracking-[-0.015em] text-foreground">
          Contacto y publicación
        </h2>
        <p className="text-[13px] font-normal leading-[18px] text-muted-foreground">
          Elige cómo recibir postulaciones y revisa cómo verán tu vacante.
        </p>
      </div>

      {/* Canal de recepción: 3 botones segmentados */}
      <Controller
        control={form.control}
        name="preferred_contact_method"
        render={({ field }) => {
          const current = field.value || "whatsapp";
          return (
            <Field className="gap-1.5">
              <span className="text-sm font-medium leading-5 text-foreground">
                Recibir por
              </span>
              <div
                role="group"
                aria-label="Canal para recibir postulaciones"
                className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1"
              >
                {CONTACT_CHANNELS.map((channel) => {
                  const selected = current === channel.value;
                  return (
                    <button
                      key={channel.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => field.onChange(channel.value)}
                      className={cn(
                        "min-h-10 rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer truncate",
                        selected
                          ? "bg-card text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {channel.label}
                    </button>
                  );
                })}
              </div>
            </Field>
          );
        }}
      />

      {/* WhatsApp con selector de país (solo si el canal incluye WhatsApp) */}
      {showWhatsApp && (
        <Controller
          control={form.control}
          name="contact_phone"
          render={({ field, fieldState }) => (
            <Field
              data-invalid={Boolean(fieldState.error)}
              className="gap-1.5"
            >
              <label
                htmlFor="vacancy-contact-phone"
                className="text-sm font-medium leading-5 text-foreground"
              >
                WhatsApp
              </label>
              <PhoneNumberInput
                id="vacancy-contact-phone"
                value={field.value || ""}
                onChange={(next) => {
                  field.onChange(next);
                  if (fieldState.error && next.replace(/\D/g, "").length >= 10) {
                    form.clearErrors("contact_phone");
                  }
                }}
                invalid={Boolean(fieldState.error)}
              />
              {fieldState.error?.message && (
                <FieldError>{fieldState.error.message}</FieldError>
              )}
            </Field>
          )}
        />
      )}

      {/* Vista previa tal como la ve el candidato (todo visible, con Editar por bloque) */}
      <div className="space-y-2.5">
        <span className="text-xs font-medium text-muted-foreground block">
          Vista previa del candidato
        </span>

        <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
          {/* Bloque 1: Puesto */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1 space-y-0.5">
                <h3 className="text-lg font-bold leading-6 text-foreground break-words">
                  {values.title?.trim() || "Sin título"}
                </h3>
                <p className="text-xs text-muted-foreground truncate">
                  {companyName}
                  {values.category ? ` · ${values.category}` : ""}
                </p>
              </div>
              {onEditStep && (
                <button
                  type="button"
                  onClick={() => onEditStep(1)}
                  className="text-xs font-semibold text-primary shrink-0 px-1 py-0.5 cursor-pointer"
                >
                  Editar
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {values.employment_type && (
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
                  {values.employment_type}
                </span>
              )}
              {values.shift_schedule && (
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
                  {values.shift_schedule}
                </span>
              )}
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground tabular-nums">
                {values.positions_available || 1}{" "}
                {(values.positions_available || 1) === 1 ? "plaza" : "plazas"}
              </span>
            </div>
          </div>

          {/* Bloque 2: Condiciones */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-base font-bold text-primary tabular-nums">
                  {salaryText}
                </p>
                {locationText && (
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
                    <span className="truncate">{locationText}</span>
                  </p>
                )}
              </div>
              {onEditStep && (
                <button
                  type="button"
                  onClick={() => onEditStep(2)}
                  className="text-xs font-semibold text-primary shrink-0 px-1 py-0.5 cursor-pointer"
                >
                  Editar
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {values.contract_type && (
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
                  {values.contract_type}
                </span>
              )}
              {benefitsList.map((benefit) => (
                <span
                  key={benefit}
                  className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-foreground"
                >
                  {benefit.startsWith("Prestaciones de Ley")
                    ? "Prestaciones de ley"
                    : benefit}
                </span>
              ))}
            </div>
          </div>

          {/* Bloque 3: Requisitos */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                Descripción y perfil
              </span>
              {onEditStep && (
                <button
                  type="button"
                  onClick={() => onEditStep(3)}
                  className="text-xs font-semibold text-primary shrink-0 px-1 py-0.5 cursor-pointer"
                >
                  Editar
                </button>
              )}
            </div>

            {cleanDescription && (
              <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-line break-words">
                {cleanDescription}
              </p>
            )}

            <p className="text-xs text-muted-foreground">
              {values.experience_required || "Sin experiencia previa"} ·{" "}
              {values.education_level || "Indistinto"}
            </p>

            {skillsList.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {skillsList.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
