"use client";

import * as React from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { Plus, X } from "@/components/ui/icons";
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
  EXPERIENCE_LEVELS,
  EDUCATION_LEVELS,
  type VacancyWizardValues,
} from "../../schemas/vacancy-wizard.schema";
import { cn } from "@/lib/utils";

const DESCRIPTION_MIN_LENGTH = 15;
const DESCRIPTION_MAX_LENGTH = 1000;

const SUGGESTED_SKILLS_BY_CATEGORY: Record<string, readonly string[]> = {
  "Hotelería y Turismo": [
    "Atención al cliente",
    "Inglés básico",
    "Manejo de reservas",
    "Trabajo en equipo",
    "Puntualidad",
  ],
  "Alimentos y Bebidas": [
    "Atención al cliente",
    "Manejo higiénico",
    "Trabajo bajo presión",
    "Trabajo en equipo",
    "Puntualidad",
  ],
  "Ventas y Comercio": [
    "Atención al cliente",
    "Manejo de caja",
    "Facilidad de palabra",
    "Cierre de ventas",
    "Inventarios",
  ],
  "Atención al Cliente": [
    "Atención al cliente",
    "Comunicación efectiva",
    "Resolución de problemas",
    "Inglés básico",
    "Uso de computadora",
  ],
  "Mantenimiento y Limpieza": [
    "Orden y limpieza",
    "Mantenimiento básico",
    "Responsabilidad",
    "Trabajo en equipo",
    "Puntualidad",
  ],
  "Administración y Operaciones": [
    "Excel básico",
    "Organización",
    "Facturación",
    "Atención al cliente",
    "Trabajo en equipo",
  ],
  "Logística y Transporte": [
    "Licencia vigente",
    "Conocimiento de la ciudad",
    "Inventarios",
    "Carga y descarga",
    "Puntualidad",
  ],
  "Salud y Belleza": [
    "Atención al cliente",
    "Higiene y seguridad",
    "Trato amable",
    "Trabajo en equipo",
    "Puntualidad",
  ],
  "Tecnología y Digital": [
    "Soporte técnico",
    "Excel intermedio",
    "Redes sociales",
    "Resolución de problemas",
    "Trabajo en equipo",
  ],
};

const DEFAULT_SUGGESTED_SKILLS: readonly string[] = [
  "Atención al cliente",
  "Trabajo en equipo",
  "Puntualidad",
  "Responsabilidad",
  "Inglés básico",
];

interface Step3DescriptionProps {
  form: UseFormReturn<VacancyWizardValues>;
}

export function Step3Description({ form }: Step3DescriptionProps) {
  const [skillInput, setSkillInput] = React.useState("");
  const [descriptionBlurred, setDescriptionBlurred] = React.useState(false);
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  const selectedCategory = useWatch({
    control: form.control,
    name: "category",
  });
  const descriptionValue = useWatch({
    control: form.control,
    name: "description",
  });

  // Auto-crece el textarea al escribir (sin esquina de redimensionado)
  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(112, el.scrollHeight)}px`;
  }, [descriptionValue]);

  const suggestedSkills = React.useMemo(
    () =>
      (selectedCategory && SUGGESTED_SKILLS_BY_CATEGORY[selectedCategory]) ||
      DEFAULT_SUGGESTED_SKILLS,
    [selectedCategory]
  );

  const handleAddSkill = (
    current: string[],
    onChange: (val: string[]) => void,
    explicitSkill?: string
  ) => {
    const trimmed = (explicitSkill ?? skillInput).trim();
    if (!trimmed) return;
    if (!current.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      onChange([...current, trimmed]);
    }
    if (!explicitSkill) {
      setSkillInput("");
    }
  };

  const handleRemoveSkill = (
    current: string[],
    onChange: (val: string[]) => void,
    skillToRemove: string
  ) => {
    onChange(current.filter((s) => s !== skillToRemove));
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Encabezado solo en escritorio */}
      <div className="hidden md:flex flex-col gap-[4px]">
        <h2 className="text-[20px] font-semibold leading-[28px] tracking-[-0.015em] text-foreground">
          Descripción y requisitos
        </h2>
        <p className="text-[13px] font-normal leading-[18px] text-muted-foreground">
          Explica las funciones y el perfil que necesitas.
        </p>
      </div>

      {/* Descripción de la vacante */}
      <Controller
        control={form.control}
        name="description"
        render={({ field, fieldState }) => {
          const text = field.value || "";
          const charCount = text.length;
          const blurError =
            descriptionBlurred && text.trim().length < DESCRIPTION_MIN_LENGTH
              ? `Escribe al menos ${DESCRIPTION_MIN_LENGTH} caracteres`
              : undefined;
          const activeError = fieldState.error?.message || blurError;

          return (
            <Field data-invalid={Boolean(activeError)} className="gap-1.5">
              <label
                htmlFor="vacancy-description"
                className="text-sm font-medium leading-5 text-foreground"
              >
                Descripción
              </label>
              <textarea
                ref={textareaRef}
                id="vacancy-description"
                value={text}
                maxLength={DESCRIPTION_MAX_LENGTH}
                onChange={(e) => {
                  const next = e.target.value;
                  field.onChange(next);
                  if (
                    next.trim().length >= DESCRIPTION_MIN_LENGTH &&
                    fieldState.error
                  ) {
                    form.clearErrors("description");
                  }
                }}
                onBlur={() => {
                  field.onBlur();
                  setDescriptionBlurred(true);
                }}
                placeholder="Describe las actividades principales y responsabilidades del puesto..."
                rows={4}
                className={cn(
                  "w-full min-h-[112px] rounded-xl md:rounded-[8px] border bg-card px-3 py-2.5 text-base md:text-sm leading-5 text-foreground placeholder:text-muted-foreground outline-none transition-colors resize-none overflow-hidden",
                  activeError
                    ? "border-destructive focus:border-destructive"
                    : "border-input focus:border-link"
                )}
              />
              <div className="flex items-center justify-between gap-2 text-xs leading-4">
                {activeError ? (
                  <span role="alert" className="text-destructive font-medium">
                    {activeError}
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    Mínimo {DESCRIPTION_MIN_LENGTH} caracteres
                  </span>
                )}
                <span className="text-muted-foreground tabular-nums shrink-0">
                  {charCount} / {DESCRIPTION_MAX_LENGTH}
                </span>
              </div>
            </Field>
          );
        }}
      />

      {/* Experiencia y Estudios */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Controller
          control={form.control}
          name="experience_required"
          render={({ field, fieldState }) => (
            <Field
              data-invalid={Boolean(fieldState.error)}
              className="gap-1.5"
            >
              <span className="text-sm font-medium leading-5 text-foreground">
                Experiencia
              </span>
              <Select
                value={field.value || "Sin experiencia previa"}
                onValueChange={(val) => field.onChange(val)}
              >
                <SelectTrigger className="h-11 data-[size=default]:h-11 w-full rounded-xl md:rounded-[8px] border-input bg-card px-3 text-sm font-normal">
                  <SelectValue placeholder="Selecciona experiencia" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border bg-popover shadow-lg">
                  {EXPERIENCE_LEVELS.map((lvl) => (
                    <SelectItem
                      key={lvl}
                      value={lvl}
                      className="text-sm font-normal rounded-lg cursor-pointer"
                    >
                      {lvl}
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
          name="education_level"
          render={({ field, fieldState }) => (
            <Field
              data-invalid={Boolean(fieldState.error)}
              className="gap-1.5"
            >
              <span className="text-sm font-medium leading-5 text-foreground">
                Estudios
              </span>
              <Select
                value={field.value || "Indistinto"}
                onValueChange={(val) => field.onChange(val)}
              >
                <SelectTrigger className="h-11 data-[size=default]:h-11 w-full rounded-xl md:rounded-[8px] border-input bg-card px-3 text-sm font-normal">
                  <SelectValue placeholder="Selecciona nivel de estudios" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border bg-popover shadow-lg">
                  {EDUCATION_LEVELS.map((edu) => (
                    <SelectItem
                      key={edu}
                      value={edu}
                      className="text-sm font-normal rounded-lg cursor-pointer"
                    >
                      {edu}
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

      {/* Habilidades (opcional) con botón + y sugerencias por categoría */}
      <Controller
        control={form.control}
        name="skills"
        render={({ field }) => {
          const currentSkills: string[] = Array.isArray(field.value)
            ? field.value
            : [];
          const remainingSuggestions = suggestedSkills.filter(
            (s) => !currentSkills.some((c) => c.toLowerCase() === s.toLowerCase())
          );

          return (
            <div className="flex flex-col gap-2.5">
              <label
                htmlFor="vacancy-skills-input"
                className="text-sm font-medium leading-5 text-foreground"
              >
                Habilidades (opcional)
              </label>

              <div className="flex items-center gap-2">
                <Input
                  id="vacancy-skills-input"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddSkill(currentSkills, field.onChange);
                    }
                  }}
                  placeholder="Agregar habilidad"
                  className="h-11 flex-1 rounded-xl md:rounded-[8px] border-input bg-card px-3 text-base md:text-sm font-normal"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={!skillInput.trim()}
                  onClick={() => handleAddSkill(currentSkills, field.onChange)}
                  aria-label="Agregar habilidad"
                  className="size-11 shrink-0 rounded-xl border-input bg-card cursor-pointer"
                >
                  <Plus aria-hidden="true" className="size-4" />
                </Button>
              </div>

              {/* Habilidades agregadas como chips con ✕ */}
              {currentSkills.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {currentSkills.map((skill) => (
                    <span
                      key={skill}
                      className="min-h-9 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/25 text-primary text-xs font-medium"
                    >
                      <span>{skill}</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleRemoveSkill(
                            currentSkills,
                            field.onChange,
                            skill
                          )
                        }
                        aria-label={`Quitar ${skill}`}
                        className="size-5 -mr-1 inline-flex items-center justify-center rounded-full hover:bg-primary/15 cursor-pointer"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Sugerencias por categoría a un toque */}
              {remainingSuggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {remainingSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() =>
                        handleAddSkill(currentSkills, field.onChange, suggestion)
                      }
                      className="min-h-9 inline-flex items-center gap-1 rounded-full border border-dashed border-border bg-transparent px-3 py-1.5 text-xs font-medium text-muted-foreground active:bg-muted cursor-pointer transition-colors"
                    >
                      <Plus aria-hidden="true" className="size-3" />
                      <span>{suggestion}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        }}
      />
    </div>
  );
}
