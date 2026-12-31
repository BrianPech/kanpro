"use client";

import * as React from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { Check, CheckCircle2, MapPin, Plus } from "@/components/ui/icons";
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
  CONTRACT_TYPES,
  PRESET_BENEFITS,
  type VacancyWizardValues,
} from "../../schemas/vacancy-wizard.schema";
import { cleanCityName, getCitiesList, getZonesForCity } from "@/config/geo";
import { cn } from "@/lib/utils";

const LAW_BENEFIT = "Prestaciones de Ley (IMSS, Infonavit, Aguinaldo)";

const FEATURED_ADDITIONAL_BENEFITS: { value: string; label: string }[] = [
  { value: "Uniformes incluidos", label: "Uniformes" },
  { value: "Vales de despensa", label: "Vales" },
  { value: "Propinas diarias / semanales", label: "Propinas" },
  { value: "Comedor de empleados gratuito", label: "Comedor" },
  { value: "Bono de puntualidad y asistencia", label: "Bono puntualidad" },
];

interface Step2CompensationProps {
  form: UseFormReturn<VacancyWizardValues>;
  companyLocation?: string;
  companyCity?: string;
  companyZone?: string;
  companyName?: string;
}

export function Step2Compensation({
  form,
  companyLocation = "Mérida, Yucatán",
  companyCity = "Mérida",
  companyZone = "Centro Mérida",
}: Step2CompensationProps) {
  const [showAllBenefits, setShowAllBenefits] = React.useState(false);
  const [customBenefit, setCustomBenefit] = React.useState("");

  const resolvedCompanyLocation = companyLocation || "Mérida, Yucatán";
  const resolvedCompanyCity = cleanCityName(
    companyCity || resolvedCompanyLocation || "Mérida"
  );
  const resolvedCompanyZone = companyZone || "Centro Mérida";

  const [currentLocation, currentZone, currentSalaryMin, currentSalaryMax, currentBenefits] =
    useWatch({
      control: form.control,
      name: ["location", "zone", "salary_min", "salary_max", "benefits"],
    });

  // Prestaciones de ley son obligatorias en empleo formal: se incluyen automáticamente.
  React.useEffect(() => {
    const list = Array.isArray(currentBenefits) ? currentBenefits : [];
    if (!list.includes(LAW_BENEFIT)) {
      form.setValue("benefits", [LAW_BENEFIT, ...list], {
        shouldDirty: false,
      });
    }
  }, [currentBenefits, form]);

  const matchesCompanyLocation = React.useMemo(() => {
    const loc = (currentLocation || "").trim().toLowerCase();
    const zone = (currentZone || "").trim().toLowerCase();
    const compLoc = resolvedCompanyLocation.trim().toLowerCase();
    const compCity = resolvedCompanyCity.trim().toLowerCase();
    const compZone = resolvedCompanyZone.trim().toLowerCase();
    return (loc === compLoc || loc === compCity) && zone === compZone;
  }, [
    currentLocation,
    currentZone,
    resolvedCompanyLocation,
    resolvedCompanyCity,
    resolvedCompanyZone,
  ]);

  const [locationMode, setLocationMode] = React.useState<"company" | "other">(
    () => (matchesCompanyLocation || !currentLocation ? "company" : "other")
  );
  const [isCustomZone, setIsCustomZone] = React.useState(false);

  React.useEffect(() => {
    if (locationMode === "company") {
      if (currentLocation !== resolvedCompanyLocation) {
        form.setValue("location", resolvedCompanyLocation);
      }
      if (currentZone !== resolvedCompanyZone) {
        form.setValue("zone", resolvedCompanyZone);
      }
    }
  }, [
    locationMode,
    resolvedCompanyLocation,
    resolvedCompanyZone,
    currentLocation,
    currentZone,
    form,
  ]);

  const citiesList = React.useMemo(() => getCitiesList(), []);

  const baseZones = React.useMemo(() => {
    const cityForZones = cleanCityName(currentLocation || resolvedCompanyCity);
    const list = new Set<string>(getZonesForCity(cityForZones));
    if (locationMode === "company" && resolvedCompanyZone) {
      list.add(resolvedCompanyZone);
    }
    return Array.from(list);
  }, [currentLocation, locationMode, resolvedCompanyCity, resolvedCompanyZone]);

  const zoneOptions = React.useMemo(() => {
    const list = new Set<string>(baseZones);
    if (currentZone && currentZone !== "Otra Zona" && !isCustomZone) {
      list.add(currentZone);
    }
    list.add("Otra Zona");
    return Array.from(list);
  }, [baseZones, currentZone, isCustomZone]);

  const handleSelectLocationMode = (mode: "company" | "other") => {
    setLocationMode(mode);
    setIsCustomZone(false);
    if (mode === "company") {
      form.setValue("location", resolvedCompanyLocation, {
        shouldValidate: true,
      });
      form.setValue("zone", resolvedCompanyZone, { shouldValidate: true });
    }
  };

  const handleCityChange = (
    nextCity: string,
    onCityChange: (val: string) => void
  ) => {
    onCityChange(nextCity);
    const cleaned = cleanCityName(nextCity);
    const nextCityZones = getZonesForCity(cleaned);
    const existingZone = form.getValues("zone");
    if (
      existingZone &&
      !isCustomZone &&
      nextCityZones.length > 0 &&
      !nextCityZones.includes(existingZone)
    ) {
      form.setValue("zone", nextCityZones[0], { shouldValidate: true });
    }
  };

  const extraBenefits = React.useMemo(
    () =>
      PRESET_BENEFITS.filter(
        (b) =>
          b !== LAW_BENEFIT &&
          !FEATURED_ADDITIONAL_BENEFITS.some((fb) => fb.value === b)
      ),
    []
  );

  const salaryRangeInvalid =
    currentSalaryMin != null &&
    currentSalaryMax != null &&
    currentSalaryMax < currentSalaryMin;

  return (
    <div className="flex flex-col gap-5">
      {/* Título solo en escritorio; en móvil el progreso ya indica el paso */}
      <div className="hidden md:flex flex-col gap-[4px]">
        <h2 className="text-[20px] font-semibold leading-[28px] tracking-[-0.015em] text-foreground">
          Ubicación y condiciones
        </h2>
        <p className="text-[13px] font-normal leading-[18px] text-muted-foreground">
          Indica dónde se trabaja y qué ofrece la empresa.
        </p>
      </div>

      {/* Ubicación: 1 sola línea con la de la empresa; campos solo al elegir "Cambiar / Otra ubicación" */}
      {locationMode === "company" ? (
        <div className="rounded-xl border border-border bg-card px-3.5 py-3 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 min-w-0 text-sm text-foreground">
            <MapPin
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
            <span className="truncate font-medium">
              {resolvedCompanyZone} · {resolvedCompanyLocation}
            </span>
          </span>
          <button
            type="button"
            onClick={() => handleSelectLocationMode("other")}
            className="text-xs font-semibold text-primary shrink-0 px-1 py-1 cursor-pointer active:opacity-70"
          >
            Cambiar
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-foreground">
              Ubicación del puesto
            </span>
            <button
              type="button"
              onClick={() => handleSelectLocationMode("company")}
              className="text-xs font-semibold text-primary cursor-pointer"
            >
              Usar la de la empresa
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <Controller
              control={form.control}
              name="location"
              render={({ field, fieldState }) => (
                <Field
                  data-invalid={Boolean(fieldState.error)}
                  className="gap-1.5"
                >
                  <label
                    htmlFor="vacancy-location"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Ciudad o municipio
                  </label>
                  <Input
                    id="vacancy-location"
                    list="kanpro-cities-list"
                    value={field.value || ""}
                    onChange={(e) =>
                      handleCityChange(e.target.value, field.onChange)
                    }
                    placeholder="Ej. Mérida, Yucatán"
                    className="h-11 rounded-xl md:rounded-[8px] border-input bg-card px-3 text-base md:text-sm font-normal"
                  />
                  <datalist id="kanpro-cities-list">
                    {citiesList.map((city) => (
                      <option key={city.name} value={city.label} />
                    ))}
                  </datalist>
                  {fieldState.error?.message && (
                    <FieldError>{fieldState.error.message}</FieldError>
                  )}
                </Field>
              )}
            />

            <Controller
              control={form.control}
              name="zone"
              render={({ field, fieldState }) => (
                <Field
                  data-invalid={Boolean(fieldState.error)}
                  className="gap-1.5"
                >
                  <span className="text-xs font-medium text-muted-foreground">
                    Zona de trabajo
                  </span>
                  <Select
                    value={
                      isCustomZone
                        ? "Otra Zona"
                        : field.value || resolvedCompanyZone
                    }
                    onValueChange={(val) => {
                      if (!val) return;
                      if (val === "Otra Zona") {
                        setIsCustomZone(true);
                        field.onChange("");
                        return;
                      }
                      setIsCustomZone(false);
                      field.onChange(val);
                    }}
                  >
                    <SelectTrigger className="h-11 data-[size=default]:h-11 w-full rounded-xl md:rounded-[8px] border-input bg-card px-3 text-sm font-normal">
                      <SelectValue placeholder="Selecciona zona" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-border bg-popover shadow-lg max-h-[260px]">
                      {zoneOptions.map((z) => (
                        <SelectItem
                          key={z}
                          value={z}
                          className="text-sm font-normal rounded-lg cursor-pointer"
                        >
                          {z}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {isCustomZone && (
                    <Input
                      value={field.value || ""}
                      onChange={(e) => field.onChange(e.target.value)}
                      placeholder="Nombre de la zona o colonia"
                      className="h-11 rounded-xl md:rounded-[8px] border-input bg-card px-3 text-base md:text-sm font-normal mt-1"
                    />
                  )}

                  {fieldState.error?.message && (
                    <FieldError>{fieldState.error.message}</FieldError>
                  )}
                </Field>
              )}
            />
          </div>
        </div>
      )}

      {/* Sueldo: frecuencia antes + Mínimo y Máximo lado a lado */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium leading-5 text-foreground">
            Sueldo (opcional)
          </span>
          <Controller
            control={form.control}
            name="payment_frequency"
            render={({ field }) => (
              <Select
                value={field.value || "quincenal"}
                onValueChange={(val) => field.onChange(val)}
              >
                <SelectTrigger
                  aria-label="Frecuencia de pago"
                  className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-medium text-primary focus-visible:ring-0 cursor-pointer"
                >
                  <SelectValue>
                    {({
                      semanal: "Semanal",
                      quincenal: "Quincenal",
                      mensual: "Mensual",
                    } as Record<string, string>)[field.value || "quincenal"] ||
                      "Quincenal"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent align="end" className="rounded-xl">
                  <SelectItem value="semanal" className="text-sm cursor-pointer">
                    Semanal
                  </SelectItem>
                  <SelectItem
                    value="quincenal"
                    className="text-sm cursor-pointer"
                  >
                    Quincenal
                  </SelectItem>
                  <SelectItem value="mensual" className="text-sm cursor-pointer">
                    Mensual
                  </SelectItem>
                </SelectContent>
              </Select>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 items-start">
          <Controller
            control={form.control}
            name="salary_min"
            render={({ field, fieldState }) => (
              <Field data-invalid={Boolean(fieldState.error)} className="gap-1">
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-sm text-muted-foreground pointer-events-none">
                    $
                  </span>
                  <Input
                    id="vacancy-salary-min"
                    type="number"
                    inputMode="numeric"
                    aria-label="Sueldo mínimo"
                    min={0}
                    value={field.value ?? ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      field.onChange(val === "" ? null : Number(val));
                    }}
                    placeholder="Mínimo"
                    className="h-11 rounded-xl md:rounded-[8px] border-input bg-card pl-7 pr-3 text-base md:text-sm font-normal tabular-nums"
                  />
                </div>
                {fieldState.error?.message && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            control={form.control}
            name="salary_max"
            render={({ field, fieldState }) => (
              <Field
                data-invalid={Boolean(fieldState.error) || salaryRangeInvalid}
                className="gap-1"
              >
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-sm text-muted-foreground pointer-events-none">
                    $
                  </span>
                  <Input
                    id="vacancy-salary-max"
                    type="number"
                    inputMode="numeric"
                    aria-label="Sueldo máximo"
                    min={0}
                    value={field.value ?? ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      field.onChange(val === "" ? null : Number(val));
                    }}
                    placeholder="Máximo"
                    className="h-11 rounded-xl md:rounded-[8px] border-input bg-card pl-7 pr-3 text-base md:text-sm font-normal tabular-nums"
                  />
                </div>
                {(fieldState.error?.message || salaryRangeInvalid) && (
                  <FieldError>
                    {fieldState.error?.message ||
                      "El máximo no puede ser menor al mínimo"}
                  </FieldError>
                )}
              </Field>
            )}
          />
        </div>
      </div>

      {/* Contratación */}
      <Controller
        control={form.control}
        name="contract_type"
        render={({ field }) => {
          const current = field.value || "Indeterminado";
          return (
            <Field className="gap-1.5">
              <span className="text-sm font-medium leading-5 text-foreground">
                Contratación
              </span>
              <div
                role="group"
                aria-label="Tipo de contratación"
                className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1"
              >
                {CONTRACT_TYPES.map((type) => {
                  const active = current === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={active}
                      onClick={() => field.onChange(type)}
                      className={cn(
                        "min-h-10 rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer truncate",
                        active
                          ? "bg-card text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </Field>
          );
        }}
      />

      {/* Prestaciones: de ley incluidas + adicionales como chips */}
      <Controller
        control={form.control}
        name="benefits"
        render={({ field }) => {
          const selected: string[] = Array.isArray(field.value)
            ? field.value
            : [LAW_BENEFIT];

          const toggleBenefit = (value: string) => {
            if (selected.includes(value)) {
              field.onChange(selected.filter((item) => item !== value));
            } else {
              field.onChange([...selected, value]);
            }
          };

          const addCustom = () => {
            const trimmed = customBenefit.trim();
            if (!trimmed) return;
            if (!selected.includes(trimmed)) {
              field.onChange([...selected, trimmed]);
            }
            setCustomBenefit("");
          };

          const customSelected = selected.filter(
            (b) =>
              b !== LAW_BENEFIT &&
              !FEATURED_ADDITIONAL_BENEFITS.some((fb) => fb.value === b) &&
              !extraBenefits.includes(b as (typeof extraBenefits)[number])
          );

          return (
            <div className="space-y-3">
              {/* Prestaciones de ley incluidas */}
              <div className="flex items-center gap-2 rounded-xl bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                <CheckCircle2
                  aria-hidden="true"
                  className="size-4 text-primary shrink-0"
                />
                <span>
                  Incluye prestaciones de ley (IMSS, Infonavit, aguinaldo)
                </span>
              </div>

              <div className="space-y-2">
                <span className="text-sm font-medium leading-5 text-foreground block">
                  Prestaciones adicionales
                </span>

                <div className="flex flex-wrap gap-2">
                  {FEATURED_ADDITIONAL_BENEFITS.map((item) => {
                    const checked = selected.includes(item.value);
                    return (
                      <button
                        key={item.value}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleBenefit(item.value)}
                        className={cn(
                          "min-h-10 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                          checked
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-card text-foreground active:bg-muted"
                        )}
                      >
                        {checked && (
                          <Check aria-hidden="true" className="size-3.5" />
                        )}
                        <span>{item.label}</span>
                      </button>
                    );
                  })}

                  {showAllBenefits &&
                    extraBenefits.map((benefit) => {
                      const checked = selected.includes(benefit);
                      return (
                        <button
                          key={benefit}
                          type="button"
                          aria-pressed={checked}
                          onClick={() => toggleBenefit(benefit)}
                          className={cn(
                            "min-h-10 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                            checked
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border bg-card text-foreground active:bg-muted"
                          )}
                        >
                          {checked && (
                            <Check aria-hidden="true" className="size-3.5" />
                          )}
                          <span>{benefit}</span>
                        </button>
                      );
                    })}

                  {customSelected.map((benefit) => (
                    <button
                      key={benefit}
                      type="button"
                      aria-pressed={true}
                      onClick={() => toggleBenefit(benefit)}
                      className="min-h-10 inline-flex items-center gap-1.5 rounded-full border border-primary bg-primary/10 text-primary px-3.5 py-2 text-xs font-medium cursor-pointer"
                    >
                      <Check aria-hidden="true" className="size-3.5" />
                      <span>{benefit}</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => setShowAllBenefits((prev) => !prev)}
                    className="min-h-10 inline-flex items-center gap-1 rounded-full border border-dashed border-border bg-transparent px-3.5 py-2 text-xs font-medium text-muted-foreground active:bg-muted cursor-pointer"
                  >
                    <Plus aria-hidden="true" className="size-3.5" />
                    <span>{showAllBenefits ? "Menos" : "Más"}</span>
                  </button>
                </div>

                {showAllBenefits && (
                  <div className="flex items-center gap-2 pt-1 max-w-[360px]">
                    <Input
                      value={customBenefit}
                      onChange={(e) => setCustomBenefit(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addCustom();
                        }
                      }}
                      placeholder="Otra prestación..."
                      className="h-10 rounded-xl text-base md:text-sm"
                    />
                    <button
                      type="button"
                      onClick={addCustom}
                      disabled={!customBenefit.trim()}
                      className="min-h-10 px-3.5 rounded-xl border border-input bg-card text-xs font-semibold text-foreground disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      Agregar
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        }}
      />
    </div>
  );
}
