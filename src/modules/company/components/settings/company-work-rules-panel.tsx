"use client";

import * as React from "react";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  Calendar03Icon,
  CheckmarkBadge01Icon,
  Clock01Icon,
  Invoice01Icon,
  SlidersHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field";
import { DatePicker } from "@/components/ui/date-picker";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { parseCompanyWorkRulesConfig } from "../../strategies/company-policies.parser";
import type {
  CompanyWorkRulesConfig,
  CompTimeMode,
  CutoffDaysBeforeEnd,
  DelayDeductionDays,
  DelayResetPeriod,
  DisciplinaryPayMode,
  EarlyDepartureMode,
  NetPayRoundingStep,
  PayrollPeriodicity,
  SeventhDayMode,
} from "../../types/company-policies";
import type { LeaveApprovalMode } from "../../strategies/leave-approval.strategy";
import { updatePayrollImpactConfigAction } from "../../actions/settings";

const DELAY_DEDUCTION_LABELS: Record<string, string> = {
  "1": "1 día completo",
  "0.5": "0.5 (medio día)",
};

const PERIODICITY_LABELS: Record<string, string> = {
  semanal: "Semanal",
  catorcenal: "Catorcenal",
  quincenal: "Quincenal",
  mensual: "Mensual",
};

const EARLY_DEPARTURE_LABELS: Record<EarlyDepartureMode, string> = {
  descuento_proporcional: "Descuento proporcional",
  retardo_equivalente: "Cuenta como retardo",
  solo_registro: "Solo registro",
};

const COMP_TIME_LABELS: Record<CompTimeMode, string> = {
  tiempo_por_tiempo: "Tiempo por tiempo",
  banco_horas: "Banco de horas",
  ninguno: "Sin compensación",
};

const SEVENTH_DAY_LABELS: Record<SeventhDayMode, string> = {
  proporcional: "Proporcional (1.1666)",
  completo: "Día completo (+1 día)",
  ninguno: "Solo día faltado",
};

const SUSPENSION_MODE_LABELS: Record<DisciplinaryPayMode, string> = {
  sin_goce_solo_dia: "Sin goce (solo días)",
  sin_goce_con_septimo: "Sin goce + séptimo día",
  con_goce: "Con goce de sueldo",
};

const ADMIN_FAULT_MODE_LABELS: Record<DisciplinaryPayMode, string> = {
  con_goce: "Con goce (solo registro)",
  sin_goce_solo_dia: "Sin goce (solo día)",
  sin_goce_con_septimo: "Sin goce + séptimo día",
};

const CUTOFF_DAYS_LABELS: Record<string, string> = {
  "0": "0 — Fin del periodo (default)",
  "1": "1 día antes del cierre",
  "2": "2 días antes del cierre",
  "3": "3 días antes del cierre",
};

const ROUNDING_STEP_LABELS: Record<NetPayRoundingStep, string> = {
  none: "Sin redondeo (exacto al centavo)",
  "0.10": "Múltiplo de $0.10 (estilo Nominax)",
  "0.50": "Múltiplo de $0.50",
  "1.00": "Peso cerrado ($1.00)",
};

/** Clases coherentes con los formularios de la plataforma (ej. Perfil de empresa). */
const CONTROL_CLASS =
  "h-10 rounded-lg border-border bg-background text-sm font-normal shadow-none";

export interface WorkRulesPreset {
  id: "estandar" | "flexible" | "estricta";
  label: string;
  summary: string;
  patch: Partial<CompanyWorkRulesConfig>;
}

export const WORK_RULES_PRESETS: readonly WorkRulesPreset[] = [
  {
    id: "estandar",
    label: "Estándar (LFT)",
    summary: "10 min tolerancia · 3 retardos = 1 día · quincenal · 7° día proporcional",
    patch: {
      toleranceMinutes: 10,
      delaysPerAbsence: 3,
      delayDeductionDays: 1,
      resetPeriod: "quincenal",
      seventhDayMode: "proporcional",
    },
  },
  {
    id: "flexible",
    label: "Flexible",
    summary: "15 min tolerancia · 3 retardos = ½ día · mensual · 7° día proporcional",
    patch: {
      toleranceMinutes: 15,
      delaysPerAbsence: 3,
      delayDeductionDays: 0.5,
      resetPeriod: "mensual",
      seventhDayMode: "proporcional",
    },
  },
  {
    id: "estricta",
    label: "Estricta",
    summary: "5 min tolerancia · 2 retardos = 1 día · semanal · 7° día completo",
    patch: {
      toleranceMinutes: 5,
      delaysPerAbsence: 2,
      delayDeductionDays: 1,
      resetPeriod: "semanal",
      seventhDayMode: "completo",
    },
  },
];

interface CompanyWorkRulesPanelProps {
  companyId?: string;
  initialPayrollImpactConfig?: unknown;
  initialLeaveApprovalMode: LeaveApprovalMode;
  onSaved?: (config: CompanyWorkRulesConfig, approvalMode: LeaveApprovalMode) => void;
}

export function CompanyWorkRulesPanel({
  companyId,
  initialPayrollImpactConfig,
  initialLeaveApprovalMode,
  onSaved,
}: CompanyWorkRulesPanelProps) {
  const [config, setConfig] = React.useState<CompanyWorkRulesConfig>(() =>
    parseCompanyWorkRulesConfig(initialPayrollImpactConfig)
  );
  const [approvalMode, setApprovalMode] =
    React.useState<LeaveApprovalMode>(initialLeaveApprovalMode);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    setConfig(parseCompanyWorkRulesConfig(initialPayrollImpactConfig));
  }, [initialPayrollImpactConfig]);

  React.useEffect(() => {
    setApprovalMode(initialLeaveApprovalMode);
  }, [initialLeaveApprovalMode]);

  const activePresetId = React.useMemo(() => {
    const match = WORK_RULES_PRESETS.find(
      (p) =>
        config.toleranceMinutes === p.patch.toleranceMinutes &&
        config.delaysPerAbsence === p.patch.delaysPerAbsence &&
        config.delayDeductionDays === p.patch.delayDeductionDays &&
        config.resetPeriod === p.patch.resetPeriod &&
        config.seventhDayMode === p.patch.seventhDayMode
    );
    return match?.id ?? null;
  }, [config]);

  const applyPreset = (preset: WorkRulesPreset) => {
    setConfig((prev) => ({
      ...prev,
      ...preset.patch,
    }));
    toast.info(`Preset "${preset.label}" aplicado. Guarda para confirmar los cambios.`);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await updatePayrollImpactConfigAction({
        companyId,
        payrollImpactConfig: config,
        leaveApprovalMode: approvalMode,
      });
      if (!res.success || !res.data) {
        toast.error(res.error || "No se pudieron guardar las reglas de la empresa.");
        return;
      }
      setConfig(res.data.config);
      onSaved?.(res.data.config, approvalMode);
      toast.success("Reglas de la empresa guardadas correctamente.");
    } finally {
      setIsSaving(false);
    }
  };

  const quickNav = [
    { href: "#sec-puntualidad", label: "1. Puntualidad y retardos", icon: Clock01Icon },
    { href: "#sec-faltas", label: "2. Faltas y séptimo día", icon: Alert02Icon },
    { href: "#sec-permisos", label: "3. IMSS, permisos y vacaciones", icon: Calendar03Icon },
    { href: "#sec-nomina", label: "4. Nómina, corte y bonos", icon: Invoice01Icon },
  ];

  return (
    <div className="space-y-6">
      {/* Presets de políticas (1 clic) */}
      <Card size="sm">
        <CardHeader className="pb-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="size-8 rounded-lg bg-sidebar-accent text-link flex items-center justify-center shrink-0">
                <HugeiconsIcon icon={SlidersHorizontalIcon} size={16} strokeWidth={1.8} />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">
                  Presets de políticas (1 clic)
                </CardTitle>
                <CardDescription className="text-xs">
                  Valores propuestos, a confirmar con RH
                </CardDescription>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {WORK_RULES_PRESETS.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={cn(
                    "text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-1.5 bg-background",
                    isActive
                      ? "border-primary bg-sidebar-accent/40 ring-1 ring-primary/20"
                      : "border-border hover:border-control-border hover:bg-muted/30"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">{preset.label}</span>
                    <Badge variant={isActive ? "default" : "outline"} className="text-[11px]">
                      {isActive ? "Activo" : "Aplicar"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{preset.summary}</p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Layout de 2 columnas: Formulario principal + Resumen sticky */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* General: Vigencia y flujo de aprobación */}
          <Card size="sm">
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Field className="gap-1.5">
                <FieldLabel htmlFor="rules-effective-from" className="text-sm font-medium">
                  Vigencia de estas reglas (opcional)
                </FieldLabel>
                <DatePicker
                  id="rules-effective-from"
                  value={config.effectiveFrom ?? ""}
                  placeholder="Selecciona una fecha de vigencia"
                  className={CONTROL_CLASS}
                  onChange={(val) =>
                    setConfig((prev) => ({
                      ...prev,
                      effectiveFrom: val ? val : null,
                    }))
                  }
                />
                <FieldDescription className="text-xs">
                  Fecha a partir de la cual aplican estas reglas en nómina.
                </FieldDescription>
              </Field>

              <Field className="gap-1.5">
                <FieldLabel className="text-sm font-medium">
                  Aprobación de vacaciones y permisos
                </FieldLabel>
                <ToggleGroup
                  value={[approvalMode]}
                  onValueChange={(vals) => {
                    const next = vals[0];
                    if (next === "single_step" || next === "two_step") {
                      setApprovalMode(next);
                    }
                  }}
                  variant="outline"
                  spacing={0}
                  className="w-full grid grid-cols-2 rounded-lg"
                >
                  <ToggleGroupItem
                    value="single_step"
                    className="h-10 rounded-l-lg! rounded-r-none! text-xs font-medium data-[pressed]:bg-sidebar-accent data-[pressed]:text-link data-[pressed]:border-primary/40"
                  >
                    1 paso (RH)
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="two_step"
                    className="h-10 rounded-r-lg! rounded-l-none! text-xs font-medium data-[pressed]:bg-sidebar-accent data-[pressed]:text-link data-[pressed]:border-primary/40"
                  >
                    2 pasos (Líder → RH)
                  </ToggleGroupItem>
                </ToggleGroup>
                <FieldDescription className="text-xs">
                  {approvalMode === "two_step"
                    ? "Requiere visto bueno del jefe directo antes de RH."
                    : "RH aprueba o rechaza directamente cada solicitud."}
                </FieldDescription>
              </Field>
            </CardContent>
          </Card>

          {/* 1. Puntualidad y retardos */}
          <Card id="sec-puntualidad" size="sm" className="scroll-mt-6">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex items-start gap-3">
                <div className="size-8 rounded-lg bg-sidebar-accent text-link flex items-center justify-center shrink-0 mt-0.5">
                  <HugeiconsIcon icon={Clock01Icon} size={16} strokeWidth={1.8} />
                </div>
                <div className="space-y-0.5">
                  <CardTitle className="text-base font-semibold">
                    1. Puntualidad y retardos
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Tolerancia de entrada, conversión de retardos a descuento y salidas anticipadas
                    (Art. 107 LFT: sin multas fijas).
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="tolerance-minutes" className="text-sm font-medium">
                    Tolerancia (min)
                  </FieldLabel>
                  <InputGroup className={CONTROL_CLASS}>
                    <InputGroupInput
                      id="tolerance-minutes"
                      type="number"
                      min={0}
                      max={120}
                      className="tabular-nums"
                      value={config.toleranceMinutes}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          toleranceMinutes: Math.max(0, Math.min(120, Number(e.target.value) || 0)),
                        }))
                      }
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText className="text-xs">min</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel htmlFor="delays-per-absence" className="text-sm font-medium">
                    Retardos por descuento
                  </FieldLabel>
                  <InputGroup className={CONTROL_CLASS}>
                    <InputGroupInput
                      id="delays-per-absence"
                      type="number"
                      min={1}
                      max={30}
                      className="tabular-nums"
                      value={config.delaysPerAbsence}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          delaysPerAbsence: Math.max(
                            1,
                            Math.min(30, Math.floor(Number(e.target.value) || 1))
                          ),
                        }))
                      }
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText className="text-xs">ret.</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </Field>

                <Field className="gap-1.5 min-w-0">
                  <FieldLabel className="text-sm font-medium">Días descontados</FieldLabel>
                  <Select
                    value={String(config.delayDeductionDays)}
                    onValueChange={(val) =>
                      setConfig((prev) => ({
                        ...prev,
                        delayDeductionDays: (val === "0.5" ? 0.5 : 1) as DelayDeductionDays,
                      }))
                    }
                  >
                    <SelectTrigger className={cn("w-full min-w-0", CONTROL_CLASS)}>
                      <SelectValue>
                        {DELAY_DEDUCTION_LABELS[String(config.delayDeductionDays)] ??
                          String(config.delayDeductionDays)}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 día completo</SelectItem>
                      <SelectItem value="0.5">0.5 (medio día)</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field className="gap-1.5 min-w-0">
                  <FieldLabel className="text-sm font-medium">Reinicio de conteo</FieldLabel>
                  <Select
                    value={config.resetPeriod}
                    onValueChange={(val) =>
                      val && setConfig((prev) => ({ ...prev, resetPeriod: val as DelayResetPeriod }))
                    }
                  >
                    <SelectTrigger className={cn("w-full min-w-0", CONTROL_CLASS)}>
                      <SelectValue>
                        {PERIODICITY_LABELS[config.resetPeriod] ?? config.resetPeriod}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="semanal">Semanal</SelectItem>
                      <SelectItem value="catorcenal">Catorcenal</SelectItem>
                      <SelectItem value="quincenal">Quincenal</SelectItem>
                      <SelectItem value="mensual">Mensual</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field className="gap-1.5 min-w-0">
                  <FieldLabel className="text-sm font-medium">Salida anticipada</FieldLabel>
                  <Select
                    value={config.earlyDepartureMode}
                    onValueChange={(val) =>
                      val &&
                      setConfig((prev) => ({
                        ...prev,
                        earlyDepartureMode: val as EarlyDepartureMode,
                      }))
                    }
                  >
                    <SelectTrigger className={cn("w-full min-w-0", CONTROL_CLASS)}>
                      <SelectValue>
                        {EARLY_DEPARTURE_LABELS[config.earlyDepartureMode] ??
                          config.earlyDepartureMode}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="descuento_proporcional">Descuento proporcional</SelectItem>
                      <SelectItem value="retardo_equivalente">Cuenta como retardo</SelectItem>
                      <SelectItem value="solo_registro">Solo registro</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field className="gap-1.5 min-w-0">
                  <FieldLabel className="text-sm font-medium">Tiempo compensable</FieldLabel>
                  <Select
                    value={config.compTimeMode}
                    onValueChange={(val) =>
                      val && setConfig((prev) => ({ ...prev, compTimeMode: val as CompTimeMode }))
                    }
                  >
                    <SelectTrigger className={cn("w-full min-w-0", CONTROL_CLASS)}>
                      <SelectValue>
                        {COMP_TIME_LABELS[config.compTimeMode] ?? config.compTimeMode}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tiempo_por_tiempo">Tiempo por tiempo</SelectItem>
                      <SelectItem value="banco_horas">Banco de horas</SelectItem>
                      <SelectItem value="ninguno">Sin compensación</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>

              <Field
                orientation="horizontal"
                className="justify-between rounded-xl border border-border bg-muted/20 p-3.5"
              >
                <FieldContent>
                  <FieldLabel className="text-sm font-medium">Tolerancia uniforme</FieldLabel>
                  <FieldDescription className="text-xs">
                    Aplicar tolerancia uniforme a todos los puestos, turnos y sucursales.
                  </FieldDescription>
                </FieldContent>
                <Switch
                  checked={config.scope.uniformTolerance}
                  onCheckedChange={(checked) =>
                    setConfig((prev) => ({
                      ...prev,
                      scope: { ...prev.scope, uniformTolerance: checked },
                    }))
                  }
                />
              </Field>
            </CardContent>
          </Card>

          {/* 2. Faltas, aclaraciones y séptimo día */}
          <Card id="sec-faltas" size="sm" className="scroll-mt-6">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex items-start gap-3">
                <div className="size-8 rounded-lg bg-sidebar-accent text-link flex items-center justify-center shrink-0 mt-0.5">
                  <HugeiconsIcon icon={Alert02Icon} size={16} strokeWidth={1.8} />
                </div>
                <div className="space-y-0.5">
                  <CardTitle className="text-base font-semibold">
                    2. Faltas, aclaraciones y séptimo día
                  </CardTitle>
                  <CardDescription className="text-xs">
                    El séptimo día se gana con los días trabajados (Art. 69 y 72 LFT).
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field className="gap-1.5 min-w-0">
                  <FieldLabel className="text-sm font-medium">Descuento séptimo día</FieldLabel>
                  <Select
                    value={config.seventhDayMode}
                    onValueChange={(val) =>
                      val &&
                      setConfig((prev) => ({ ...prev, seventhDayMode: val as SeventhDayMode }))
                    }
                  >
                    <SelectTrigger className={cn("w-full min-w-0", CONTROL_CLASS)}>
                      <SelectValue>
                        {SEVENTH_DAY_LABELS[config.seventhDayMode] ?? config.seventhDayMode}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="proporcional">Proporcional (1.1666)</SelectItem>
                      <SelectItem value="completo">Día completo (+1 día)</SelectItem>
                      <SelectItem value="ninguno">Solo día faltado</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field className="gap-1.5 min-w-0">
                  <FieldLabel htmlFor="clarification-window" className="text-sm font-medium">
                    Ventana para aclarar / justificante (días)
                  </FieldLabel>
                  <InputGroup className={CONTROL_CLASS}>
                    <InputGroupInput
                      id="clarification-window"
                      type="number"
                      min={1}
                      max={30}
                      className="tabular-nums"
                      value={config.clarificationWindowDays}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          clarificationWindowDays: Math.max(
                            1,
                            Math.min(30, Math.floor(Number(e.target.value) || 3))
                          ),
                        }))
                      }
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText className="text-xs">días</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </Field>

                <Field className="gap-1.5 min-w-0">
                  <FieldLabel className="text-sm font-medium">Suspensión disciplinaria</FieldLabel>
                  <Select
                    value={config.disciplinaryRules.suspensionMode}
                    onValueChange={(val) =>
                      val &&
                      setConfig((prev) => ({
                        ...prev,
                        disciplinaryRules: {
                          ...prev.disciplinaryRules,
                          suspensionMode: val as DisciplinaryPayMode,
                        },
                      }))
                    }
                  >
                    <SelectTrigger className={cn("w-full min-w-0", CONTROL_CLASS)}>
                      <SelectValue>
                        {SUSPENSION_MODE_LABELS[config.disciplinaryRules.suspensionMode] ??
                          config.disciplinaryRules.suspensionMode}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sin_goce_solo_dia">Sin goce (solo días)</SelectItem>
                      <SelectItem value="sin_goce_con_septimo">Sin goce + séptimo día</SelectItem>
                      <SelectItem value="con_goce">Con goce de sueldo</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field className="gap-1.5 min-w-0">
                  <FieldLabel className="text-sm font-medium">Falta administrativa</FieldLabel>
                  <Select
                    value={config.disciplinaryRules.administrativeFaultMode}
                    onValueChange={(val) =>
                      val &&
                      setConfig((prev) => ({
                        ...prev,
                        disciplinaryRules: {
                          ...prev.disciplinaryRules,
                          administrativeFaultMode: val as DisciplinaryPayMode,
                        },
                      }))
                    }
                  >
                    <SelectTrigger className={cn("w-full min-w-0", CONTROL_CLASS)}>
                      <SelectValue>
                        {ADMIN_FAULT_MODE_LABELS[
                          config.disciplinaryRules.administrativeFaultMode
                        ] ?? config.disciplinaryRules.administrativeFaultMode}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="con_goce">Con goce (solo registro)</SelectItem>
                      <SelectItem value="sin_goce_solo_dia">Sin goce (solo día)</SelectItem>
                      <SelectItem value="sin_goce_con_septimo">Sin goce + séptimo día</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            </CardContent>
          </Card>

          {/* 3. Incapacidades IMSS, permisos, vacaciones y horas extra */}
          <Card id="sec-permisos" size="sm" className="scroll-mt-6">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex items-start gap-3">
                <div className="size-8 rounded-lg bg-sidebar-accent text-link flex items-center justify-center shrink-0 mt-0.5">
                  <HugeiconsIcon icon={Calendar03Icon} size={16} strokeWidth={1.8} />
                </div>
                <div className="space-y-0.5">
                  <CardTitle className="text-base font-semibold">
                    3. Incapacidades IMSS, permisos, vacaciones y horas extra
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Invariantes: incapacidad IMSS nunca cuenta como falta ni salario ordinario;
                    permisos con goce se pagan íntegros.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="vac-premium" className="text-sm font-medium">
                    Prima vacacional (%, mín. 25)
                  </FieldLabel>
                  <InputGroup className={CONTROL_CLASS}>
                    <InputGroupInput
                      id="vac-premium"
                      type="number"
                      min={25}
                      max={500}
                      className="tabular-nums"
                      value={config.vacationRules.premiumPercentage}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          vacationRules: {
                            ...prev.vacationRules,
                            premiumPercentage: Number(e.target.value) || 25,
                          },
                        }))
                      }
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText className="text-xs">%</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel htmlFor="imss-comp-pct" className="text-sm font-medium">
                    Complemento IMSS (%)
                  </FieldLabel>
                  <InputGroup className={CONTROL_CLASS}>
                    <InputGroupInput
                      id="imss-comp-pct"
                      type="number"
                      min={0}
                      max={100}
                      className="tabular-nums"
                      disabled={!config.imssComplement.enabled}
                      value={config.imssComplement.complementPercentage}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          imssComplement: {
                            ...prev.imssComplement,
                            complementPercentage: Math.max(
                              0,
                              Math.min(100, Number(e.target.value) || 0)
                            ),
                          },
                        }))
                      }
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText className="text-xs">%</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel htmlFor="hourly-cap" className="text-sm font-medium">
                    Tope permisos por hora (h/mes)
                  </FieldLabel>
                  <InputGroup className={CONTROL_CLASS}>
                    <InputGroupInput
                      id="hourly-cap"
                      type="number"
                      min={0}
                      max={40}
                      className="tabular-nums"
                      value={config.hourlyLeaveRules.monthlyCapHours}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          hourlyLeaveRules: {
                            ...prev.hourlyLeaveRules,
                            monthlyCapHours: Math.max(0, Math.min(40, Number(e.target.value) || 0)),
                          },
                        }))
                      }
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText className="text-xs">h/mes</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel htmlFor="luto-days-event" className="text-sm font-medium">
                    Luto (días hábiles/evento, mín. 3 LFT)
                  </FieldLabel>
                  <InputGroup className={CONTROL_CLASS}>
                    <InputGroupInput
                      id="luto-days-event"
                      type="number"
                      min={3}
                      max={30}
                      className="tabular-nums"
                      value={config.leaveCatalogue.luto.maxDaysPerEvent ?? 3}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          leaveCatalogue: {
                            ...prev.leaveCatalogue,
                            luto: {
                              ...prev.leaveCatalogue.luto,
                              maxDaysPerYear: null,
                              maxDaysPerEvent: Math.max(
                                3,
                                Math.min(30, Math.floor(Number(e.target.value) || 3))
                              ),
                            },
                          },
                        }))
                      }
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText className="text-xs">días</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field
                  orientation="horizontal"
                  className="justify-between rounded-xl border border-border bg-muted/20 p-3.5"
                >
                  <FieldContent>
                    <FieldLabel className="text-xs font-medium">
                      Otorgar complemento voluntario en incapacidad IMSS
                    </FieldLabel>
                  </FieldContent>
                  <Switch
                    checked={config.imssComplement.enabled}
                    onCheckedChange={(checked) =>
                      setConfig((prev) => ({
                        ...prev,
                        imssComplement: { ...prev.imssComplement, enabled: checked },
                      }))
                    }
                  />
                </Field>

                <Field
                  orientation="horizontal"
                  className="justify-between rounded-xl border border-border bg-muted/20 p-3.5"
                >
                  <FieldContent>
                    <FieldLabel className="text-xs font-medium">
                      Horas extra requieren autorización previa
                    </FieldLabel>
                  </FieldContent>
                  <Switch
                    checked={config.overtimeRules.requiresPriorAuthorization}
                    onCheckedChange={(checked) =>
                      setConfig((prev) => ({
                        ...prev,
                        overtimeRules: {
                          ...prev.overtimeRules,
                          requiresPriorAuthorization: checked,
                        },
                      }))
                    }
                  />
                </Field>
              </div>
            </CardContent>
          </Card>

          {/* 4. Periodicidad de nómina, corte y bonos */}
          <Card id="sec-nomina" size="sm" className="scroll-mt-6">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex items-start gap-3">
                <div className="size-8 rounded-lg bg-sidebar-accent text-link flex items-center justify-center shrink-0 mt-0.5">
                  <HugeiconsIcon icon={Invoice01Icon} size={16} strokeWidth={1.8} />
                </div>
                <div className="space-y-0.5">
                  <CardTitle className="text-base font-semibold">
                    4. Periodicidad de nómina, corte y bonos
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Incidencias posteriores a la fecha de corte pasan al siguiente periodo.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field className="gap-1.5 min-w-0">
                  <FieldLabel className="text-sm font-medium">Periodicidad de nómina</FieldLabel>
                  <Select
                    value={config.payrollPeriodicity}
                    onValueChange={(val) =>
                      val &&
                      setConfig((prev) => ({
                        ...prev,
                        payrollPeriodicity: val as PayrollPeriodicity,
                      }))
                    }
                  >
                    <SelectTrigger className={cn("w-full min-w-0", CONTROL_CLASS)}>
                      <SelectValue>
                        {PERIODICITY_LABELS[config.payrollPeriodicity] ?? config.payrollPeriodicity}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="semanal">Semanal</SelectItem>
                      <SelectItem value="catorcenal">Catorcenal</SelectItem>
                      <SelectItem value="quincenal">Quincenal</SelectItem>
                      <SelectItem value="mensual">Mensual</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field className="gap-1.5 min-w-0">
                  <FieldLabel htmlFor="cutoff-days-before-end" className="text-sm font-medium">
                    Corte de incidencias (días antes del fin)
                  </FieldLabel>
                  <Select
                    value={String(config.cutoffDaysBeforeEnd)}
                    onValueChange={(val) =>
                      setConfig((prev) => ({
                        ...prev,
                        cutoffDaysBeforeEnd: (
                          ["0", "1", "2", "3"].includes(String(val)) ? Number(val) : 0
                        ) as CutoffDaysBeforeEnd,
                      }))
                    }
                  >
                    <SelectTrigger
                      id="cutoff-days-before-end"
                      className={cn("w-full min-w-0", CONTROL_CLASS)}
                    >
                      <SelectValue>
                        {CUTOFF_DAYS_LABELS[String(config.cutoffDaysBeforeEnd)] ??
                          String(config.cutoffDaysBeforeEnd)}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">0 — Fin del periodo (default)</SelectItem>
                      <SelectItem value="1">1 día antes del cierre</SelectItem>
                      <SelectItem value="2">2 días antes del cierre</SelectItem>
                      <SelectItem value="3">3 días antes del cierre</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field className="gap-1.5 min-w-0 sm:col-span-2">
                  <FieldLabel htmlFor="net-pay-rounding-step" className="text-sm font-medium">
                    Ajuste por redondeo de neto (Concepto 199)
                  </FieldLabel>
                  <Select
                    value={config.netPayRoundingStep ?? "none"}
                    onValueChange={(val) =>
                      val &&
                      setConfig((prev) => ({
                        ...prev,
                        netPayRoundingStep: val as NetPayRoundingStep,
                      }))
                    }
                  >
                    <SelectTrigger
                      id="net-pay-rounding-step"
                      className={cn("w-full min-w-0", CONTROL_CLASS)}
                    >
                      <SelectValue>
                        {ROUNDING_STEP_LABELS[config.netPayRoundingStep ?? "none"]}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sin redondeo (exacto al centavo)</SelectItem>
                      <SelectItem value="0.10">Múltiplo de $0.10 (estilo Nominax)</SelectItem>
                      <SelectItem value="0.50">Múltiplo de $0.50</SelectItem>
                      <SelectItem value="1.00">Peso cerrado ($1.00)</SelectItem>
                    </SelectContent>
                  </Select>
                  <FieldDescription className="text-xs">
                    Redondea el neto hacia arriba a favor del colaborador y registra la diferencia
                    en el recibo bajo la clave 199.
                  </FieldDescription>
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
                  <Field orientation="horizontal" className="justify-between">
                    <FieldContent>
                      <FieldLabel className="text-sm font-medium">Bono de puntualidad</FieldLabel>
                      <FieldDescription className="text-xs">
                        {config.punctualityBonus.type === "percentage"
                          ? "Porcentaje sobre sueldo"
                          : "Monto fijo por periodo"}
                      </FieldDescription>
                    </FieldContent>
                    <Switch
                      checked={config.punctualityBonus.enabled}
                      onCheckedChange={(checked) =>
                        setConfig((prev) => ({
                          ...prev,
                          punctualityBonus: { ...prev.punctualityBonus, enabled: checked },
                        }))
                      }
                    />
                  </Field>
                  <InputGroup className={CONTROL_CLASS}>
                    <InputGroupInput
                      type="number"
                      min={0}
                      className="tabular-nums"
                      disabled={!config.punctualityBonus.enabled}
                      value={config.punctualityBonus.amount}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          punctualityBonus: {
                            ...prev.punctualityBonus,
                            amount: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      placeholder="0"
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText className="text-xs">
                        {config.punctualityBonus.type === "percentage" ? "%" : "MXN"}
                      </InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </div>

                <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
                  <Field orientation="horizontal" className="justify-between">
                    <FieldContent>
                      <FieldLabel className="text-sm font-medium">Bono de asistencia</FieldLabel>
                      <FieldDescription className="text-xs">
                        {config.attendanceBonus.type === "percentage"
                          ? "Porcentaje sobre sueldo"
                          : "Monto fijo por periodo"}
                      </FieldDescription>
                    </FieldContent>
                    <Switch
                      checked={config.attendanceBonus.enabled}
                      onCheckedChange={(checked) =>
                        setConfig((prev) => ({
                          ...prev,
                          attendanceBonus: { ...prev.attendanceBonus, enabled: checked },
                        }))
                      }
                    />
                  </Field>
                  <InputGroup className={CONTROL_CLASS}>
                    <InputGroupInput
                      type="number"
                      min={0}
                      className="tabular-nums"
                      disabled={!config.attendanceBonus.enabled}
                      value={config.attendanceBonus.amount}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          attendanceBonus: {
                            ...prev.attendanceBonus,
                            amount: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      placeholder="0"
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText className="text-xs">
                        {config.attendanceBonus.type === "percentage" ? "%" : "MXN"}
                      </InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Columna derecha sticky: Índice rápido + Resumen activo + Guardar */}
        <div className="lg:col-span-4 lg:sticky lg:top-6 space-y-4">
          <Card size="sm">
            <CardHeader className="pb-0">
              <CardTitle className="text-sm font-semibold">Navegación rápida</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <nav className="flex flex-col gap-1">
                {quickNav.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                  >
                    <HugeiconsIcon
                      icon={item.icon}
                      size={16}
                      strokeWidth={1.8}
                      className="shrink-0"
                    />
                    <span className="truncate">{item.label}</span>
                  </a>
                ))}
              </nav>
            </CardContent>
          </Card>

          <Card size="sm">
            <CardHeader className="border-b border-border pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-semibold">Resumen activo</CardTitle>
                <HugeiconsIcon
                  icon={CheckmarkBadge01Icon}
                  size={16}
                  strokeWidth={1.8}
                  className="text-link shrink-0"
                />
              </div>
            </CardHeader>

            <CardContent>
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Periodicidad</dt>
                  <dd className="font-medium text-foreground">
                    {PERIODICITY_LABELS[config.payrollPeriodicity] ?? config.payrollPeriodicity}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Redondeo neto (199)</dt>
                  <dd className="font-medium text-foreground">
                    {(config.netPayRoundingStep ?? "none") === "none"
                      ? "Sin redondeo"
                      : `$${config.netPayRoundingStep}`}
                  </dd>
                </div>
                <Separator />
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Tolerancia</dt>
                  <dd className="font-medium text-foreground tabular-nums">
                    {config.toleranceMinutes} min
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Conversión retardos</dt>
                  <dd className="font-medium text-foreground tabular-nums">
                    {config.delaysPerAbsence} ret. = {config.delayDeductionDays}d
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Séptimo día</dt>
                  <dd className="font-medium text-foreground">
                    {SEVENTH_DAY_LABELS[config.seventhDayMode]}
                  </dd>
                </div>
                <Separator />
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Prima vacacional</dt>
                  <dd className="font-medium text-foreground tabular-nums">
                    {config.vacationRules.premiumPercentage}%
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Aprobación permisos</dt>
                  <dd className="font-medium text-foreground">
                    {approvalMode === "two_step" ? "2 pasos" : "1 paso (RH)"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Bonos activos</dt>
                  <dd className="font-medium text-foreground">
                    {config.punctualityBonus.enabled || config.attendanceBonus.enabled
                      ? [
                          config.punctualityBonus.enabled
                            ? `Punt. ${config.punctualityBonus.amount}${config.punctualityBonus.type === "percentage" ? "%" : ""}`
                            : null,
                          config.attendanceBonus.enabled
                            ? `Asist. ${config.attendanceBonus.amount}${config.attendanceBonus.type === "percentage" ? "%" : ""}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : "Ninguno"}
                  </dd>
                </div>
              </dl>
            </CardContent>

            <CardFooter className="border-t border-border pt-3">
              <Button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="w-full h-10 rounded-lg font-semibold cursor-pointer"
              >
                {isSaving ? "Guardando..." : "Guardar reglas de mi empresa"}
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
