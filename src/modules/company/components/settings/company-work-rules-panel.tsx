"use client";

import * as React from "react";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkBadge01Icon,
  SlidersHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DatePicker } from "@/components/ui/date-picker";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { MobileWorkRulesView } from "./mobile-work-rules-view";

const DELAY_DEDUCTION_LABELS: Record<string, string> = {
  "0": "Sin descuento (solo registro)",
  "0.5": "0.5 (medio día)",
  "1": "1 día completo",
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

const CONTROL_CLASS =
  "h-9 rounded-lg border-input bg-background text-sm font-normal shadow-none";

export interface WorkRulesPreset {
  id: "estandar" | "flexible" | "estricta";
  label: string;
  summary: string;
  patch: Partial<CompanyWorkRulesConfig>;
}

export const WORK_RULES_PRESETS: readonly WorkRulesPreset[] = [
  {
    id: "estandar",
    label: "Estándar",
    summary: "15 min tolerancia · solo registro de retardos (Art. 107 LFT) · quincenal · 7° día proporcional",
    patch: {
      toleranceMinutes: 15,
      delaysPerAbsence: 3,
      delayDeductionDays: 0,
      resetPeriod: "quincenal",
      seventhDayMode: "proporcional",
    },
  },
  {
    id: "flexible",
    label: "Flexible",
    summary: "15 min tolerancia · solo registro de retardos · mensual · 7° día proporcional",
    patch: {
      toleranceMinutes: 15,
      delaysPerAbsence: 3,
      delayDeductionDays: 0,
      resetPeriod: "mensual",
      seventhDayMode: "proporcional",
    },
  },
  {
    id: "estricta",
    label: "Estricta",
    summary: "5 min tolerancia · 2 retardos = 1 día (requiere revisión legal) · semanal · 7° día completo",
    patch: {
      toleranceMinutes: 5,
      delaysPerAbsence: 2,
      delayDeductionDays: 1,
      resetPeriod: "semanal",
      seventhDayMode: "completo",
    },
  },
];

function SettingRow({
  label,
  htmlFor,
  description,
  children,
}: {
  label: string;
  htmlFor?: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1">
      <div className="space-y-0.5 min-w-0 sm:max-w-[60%]">
        {htmlFor ? (
          <label
            htmlFor={htmlFor}
            className="text-sm font-medium text-foreground block cursor-pointer"
          >
            {label}
          </label>
        ) : (
          <p className="text-sm font-medium text-foreground">{label}</p>
        )}
        {description && (
          <p className="text-xs text-muted-foreground leading-relaxed">
            {description}
          </p>
        )}
      </div>
      <div className="w-full sm:w-56 shrink-0 flex sm:justify-end">
        {children}
      </div>
    </div>
  );
}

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
  const initialParsedConfig = React.useMemo(
    () => parseCompanyWorkRulesConfig(initialPayrollImpactConfig),
    [initialPayrollImpactConfig]
  );

  const [savedConfig, setSavedConfig] =
    React.useState<CompanyWorkRulesConfig>(initialParsedConfig);
  const [savedApprovalMode, setSavedApprovalMode] =
    React.useState<LeaveApprovalMode>(initialLeaveApprovalMode);
  const [config, setConfig] =
    React.useState<CompanyWorkRulesConfig>(initialParsedConfig);
  const [approvalMode, setApprovalMode] =
    React.useState<LeaveApprovalMode>(initialLeaveApprovalMode);
  const [activeTab, setActiveTab] = React.useState<
    "general" | "puntualidad" | "faltas" | "permisos" | "nomina"
  >("puntualidad");
  const [isSaving, setIsSaving] = React.useState(false);

  const hasUnsavedChanges = React.useMemo(
    () =>
      approvalMode !== savedApprovalMode ||
      JSON.stringify(config) !== JSON.stringify(savedConfig),
    [config, savedConfig, approvalMode, savedApprovalMode]
  );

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

  const handleDiscard = () => {
    setConfig(savedConfig);
    setApprovalMode(savedApprovalMode);
    toast.info("Cambios descartados.");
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
      setSavedConfig(res.data.config);
      setSavedApprovalMode(approvalMode);
      onSaved?.(res.data.config, approvalMode);
      toast.success("Reglas de la empresa guardadas correctamente.");
    } finally {
      setIsSaving(false);
    }
  };

  const deductionLabel =
    DELAY_DEDUCTION_LABELS[String(config.delayDeductionDays)]?.toLowerCase() ??
    `${config.delayDeductionDays} día(s)`;
  const resetLabel =
    PERIODICITY_LABELS[config.resetPeriod]?.toLowerCase() ?? config.resetPeriod;
  const periodicityLabel =
    PERIODICITY_LABELS[config.payrollPeriodicity]?.toLowerCase() ??
    config.payrollPeriodicity;

  return (
    <>
      <MobileWorkRulesView
        config={config}
        setConfig={setConfig}
        approvalMode={approvalMode}
        setApprovalMode={setApprovalMode}
        presets={WORK_RULES_PRESETS}
        activePresetId={activePresetId}
        onApplyPreset={applyPreset}
        hasUnsavedChanges={hasUnsavedChanges}
        isSaving={isSaving}
        onSave={handleSave}
      />

      <div className="hidden md:flex flex-col gap-6 w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[32px] font-semibold leading-[40px] tracking-tight text-foreground">
              Reglas de mi empresa
            </h1>
            {hasUnsavedChanges && (
              <Badge
                variant="outline"
                className="border-warning-foreground/30 bg-warning text-warning-foreground text-xs font-medium"
              >
                Sin guardar
              </Badge>
            )}
          </div>
          <p className="text-[14px] font-normal leading-[20px] text-muted-foreground">
            Configura puntualidad, faltas, séptimo día, incapacidades IMSS, vacaciones, bonos y corte de nómina.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          {hasUnsavedChanges && (
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving}
              onClick={handleDiscard}
              className="rounded-lg text-muted-foreground hover:text-foreground"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>Descartar</span>
            </Button>
          )}
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !hasUnsavedChanges}
            className="rounded-lg"
          >
            {isSaving ? "Guardando..." : "Guardar cambios"}
          </Button>
        </div>
      </div>

      {/* Presets compactos en fila */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground mr-1">
          <HugeiconsIcon
            icon={SlidersHorizontalIcon}
            size={14}
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <span>Presets:</span>
        </span>
        {WORK_RULES_PRESETS.map((preset) => {
          const isActive = activePresetId === preset.id;
          return (
            <Button
              key={preset.id}
              type="button"
              variant="outline"
              size="sm"
              title={preset.summary}
              onClick={() => applyPreset(preset)}
              className={cn(
                "rounded-lg text-xs font-medium",
                isActive && "border-primary text-foreground bg-primary/10"
              )}
            >
              {isActive && (
                <Check aria-hidden="true" className="size-3.5 text-primary" />
              )}
              <span>{preset.label}</span>
            </Button>
          );
        })}
        <span className="text-xs text-muted-foreground ml-auto hidden xl:inline">
          Valores propuestos, a confirmar con RH
        </span>
      </div>

      {/* Tabs + filas de configuración + resumen de solo lectura */}
      <div className="flex flex-col gap-4">
        <Tabs
          value={activeTab}
          onValueChange={(val) => {
            if (
              val === "general" ||
              val === "puntualidad" ||
              val === "faltas" ||
              val === "permisos" ||
              val === "nomina"
            ) {
              setActiveTab(val);
            }
          }}
        >
          <TabsList
            variant="line"
            className="w-full justify-start border-b border-border rounded-none p-0 h-auto gap-5 flex-wrap"
          >
            {[
              { key: "puntualidad", label: "Puntualidad" },
              { key: "faltas", label: "Faltas y 7° día" },
              { key: "permisos", label: "IMSS y vacaciones" },
              { key: "nomina", label: "Nómina y bonos" },
              { key: "general", label: "General" },
            ].map((tab) => (
              <TabsTrigger
                key={tab.key}
                value={tab.key}
                className="flex-none rounded-none px-1 pb-2.5 pt-1 text-sm cursor-pointer"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start pt-1">
          <div className="lg:col-span-8">
            {/* 1. Puntualidad y retardos */}
            <section
              id="sec-puntualidad"
              className={cn("space-y-6", activeTab !== "puntualidad" && "hidden")}
            >
              <div className="space-y-2">
                <div className="space-y-0.5">
                  <h2 className="text-base font-semibold text-foreground">
                    1. Puntualidad y retardos
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Tolerancia de entrada, conversión de retardos a descuento y salidas anticipadas (Art. 107 LFT: sin multas fijas).
                  </p>
                </div>
                <p className="rounded-lg bg-muted/50 border border-border/60 px-3 py-2 text-xs text-foreground">
                  {config.delayDeductionDays === 0 ? (
                    <>
                      Regla activa: después de{" "}
                      <strong className="tabular-nums">{config.toleranceMinutes} min</strong>{" "}
                      de tolerancia, los retardos son{" "}
                      <strong>solo registro sin descuento salarial</strong> (Art. 107 LFT).
                    </>
                  ) : (
                    <>
                      Regla activa: después de{" "}
                      <strong className="tabular-nums">{config.toleranceMinutes} min</strong>{" "}
                      de tolerancia, cada{" "}
                      <strong className="tabular-nums">{config.delaysPerAbsence} retardos</strong>{" "}
                      (reinicio <strong>{resetLabel}</strong>) descuentan{" "}
                      <strong>{deductionLabel}</strong>. Valídalo con un abogado laboral (Art. 107 LFT).
                    </>
                  )}
                </p>
              </div>

              {/* Subgrupo A: Entrada y retardos */}
              <div className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground pb-1">
                  Entrada y retardos
                </h3>
                <div className="divide-y divide-border/60 border-t border-border/60">
                  <SettingRow
                    htmlFor="tolerance-minutes"
                    label="Tolerancia de entrada"
                    description="Minutos permitidos después de la hora de entrada antes de marcar retardo."
                  >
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
                            toleranceMinutes: Math.max(
                              0,
                              Math.min(120, Number(e.target.value) || 0)
                            ),
                          }))
                        }
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupText className="text-xs">min</InputGroupText>
                      </InputGroupAddon>
                    </InputGroup>
                  </SettingRow>

                  <SettingRow
                    htmlFor="delays-per-absence"
                    label="Retardos por descuento"
                    description="Cantidad de retardos acumulados necesarios para aplicar un descuento."
                  >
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
                  </SettingRow>

                  <SettingRow
                    label="Efecto de retardos"
                    description="Por Art. 107 LFT no se recomiendan descuentos automáticos por retardos sin validación legal."
                  >
                    <Select
                      value={String(config.delayDeductionDays)}
                      onValueChange={(val) =>
                        setConfig((prev) => ({
                          ...prev,
                          delayDeductionDays: (
                            val === "0" ? 0 : val === "0.5" ? 0.5 : 1
                          ) as DelayDeductionDays,
                        }))
                      }
                    >
                      <SelectTrigger className={cn("w-full", CONTROL_CLASS)}>
                        <SelectValue>
                          {DELAY_DEDUCTION_LABELS[String(config.delayDeductionDays)] ??
                            String(config.delayDeductionDays)}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">Sin descuento (solo registro)</SelectItem>
                        <SelectItem value="0.5">0.5 (medio día)</SelectItem>
                        <SelectItem value="1">1 día completo</SelectItem>
                      </SelectContent>
                    </Select>
                  </SettingRow>

                  <SettingRow
                    label="Reinicio de conteo"
                    description="Frecuencia con la que se reinicia el contador de retardos del empleado."
                  >
                    <Select
                      value={config.resetPeriod}
                      onValueChange={(val) =>
                        val &&
                        setConfig((prev) => ({
                          ...prev,
                          resetPeriod: val as DelayResetPeriod,
                        }))
                      }
                    >
                      <SelectTrigger className={cn("w-full", CONTROL_CLASS)}>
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
                  </SettingRow>

                  <SettingRow
                    label="Tolerancia uniforme"
                    description="Aplicar la misma tolerancia a todos los puestos, turnos y sucursales."
                  >
                    <Switch
                      checked={config.scope.uniformTolerance}
                      onCheckedChange={(checked) =>
                        setConfig((prev) => ({
                          ...prev,
                          scope: { ...prev.scope, uniformTolerance: checked },
                        }))
                      }
                    />
                  </SettingRow>
                </div>
              </div>

              {/* Subgrupo B: Salidas y compensación */}
              <div className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground pb-1">
                  Salidas y tiempo compensable
                </h3>
                <div className="divide-y divide-border/60 border-t border-border/60">
                  <SettingRow
                    label="Salida anticipada"
                    description="Cómo se trata en nómina cuando un empleado sale antes de concluir su turno."
                  >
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
                      <SelectTrigger className={cn("w-full", CONTROL_CLASS)}>
                        <SelectValue>
                          {EARLY_DEPARTURE_LABELS[config.earlyDepartureMode] ??
                            config.earlyDepartureMode}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="descuento_proporcional">
                          Descuento proporcional
                        </SelectItem>
                        <SelectItem value="retardo_equivalente">
                          Cuenta como retardo
                        </SelectItem>
                        <SelectItem value="solo_registro">Solo registro</SelectItem>
                      </SelectContent>
                    </Select>
                  </SettingRow>

                  <SettingRow
                    label="Tiempo compensable"
                    description="Esquema para reponer horas trabajadas fuera de horario ordinario."
                  >
                    <Select
                      value={config.compTimeMode}
                      onValueChange={(val) =>
                        val &&
                        setConfig((prev) => ({
                          ...prev,
                          compTimeMode: val as CompTimeMode,
                        }))
                      }
                    >
                      <SelectTrigger className={cn("w-full", CONTROL_CLASS)}>
                        <SelectValue>
                          {COMP_TIME_LABELS[config.compTimeMode] ?? config.compTimeMode}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="tiempo_por_tiempo">
                          Tiempo por tiempo
                        </SelectItem>
                        <SelectItem value="banco_horas">Banco de horas</SelectItem>
                        <SelectItem value="ninguno">Sin compensación</SelectItem>
                      </SelectContent>
                    </Select>
                  </SettingRow>
                </div>
              </div>
            </section>

            {/* 2. Faltas, aclaraciones y séptimo día */}
            <section
              id="sec-faltas"
              className={cn("space-y-5", activeTab !== "faltas" && "hidden")}
            >
              <div className="space-y-0.5">
                <h2 className="text-base font-semibold text-foreground">
                  2. Faltas, aclaraciones y séptimo día
                </h2>
                <p className="text-xs text-muted-foreground">
                  El séptimo día se gana con los días trabajados (Art. 69 y 72 LFT).
                </p>
              </div>

              <div className="divide-y divide-border/60 border-t border-border/60">
                <SettingRow
                  label="Descuento de séptimo día"
                  description="Cálculo del descanso semanal cuando hay faltas injustificadas."
                >
                  <Select
                    value={config.seventhDayMode}
                    onValueChange={(val) =>
                      val &&
                      setConfig((prev) => ({
                        ...prev,
                        seventhDayMode: val as SeventhDayMode,
                      }))
                    }
                  >
                    <SelectTrigger className={cn("w-full", CONTROL_CLASS)}>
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
                </SettingRow>

                <SettingRow
                  htmlFor="clarification-window"
                  label="Ventana para aclarar o justificar"
                  description="Días hábiles que tiene el empleado para subir un justificante."
                >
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
                </SettingRow>

                <SettingRow
                  label="Suspensión disciplinaria"
                  description="Efecto salarial durante días de suspensión autorizada."
                >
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
                    <SelectTrigger className={cn("w-full", CONTROL_CLASS)}>
                      <SelectValue>
                        {SUSPENSION_MODE_LABELS[config.disciplinaryRules.suspensionMode] ??
                          config.disciplinaryRules.suspensionMode}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sin_goce_solo_dia">
                        Sin goce (solo días)
                      </SelectItem>
                      <SelectItem value="sin_goce_con_septimo">
                        Sin goce + séptimo día
                      </SelectItem>
                      <SelectItem value="con_goce">Con goce de sueldo</SelectItem>
                    </SelectContent>
                  </Select>
                </SettingRow>

                <SettingRow
                  label="Falta administrativa"
                  description="Tratamiento en nómina de actas administrativas registradas."
                >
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
                    <SelectTrigger className={cn("w-full", CONTROL_CLASS)}>
                      <SelectValue>
                        {ADMIN_FAULT_MODE_LABELS[
                          config.disciplinaryRules.administrativeFaultMode
                        ] ?? config.disciplinaryRules.administrativeFaultMode}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="con_goce">Con goce (solo registro)</SelectItem>
                      <SelectItem value="sin_goce_solo_dia">Sin goce (solo día)</SelectItem>
                      <SelectItem value="sin_goce_con_septimo">
                        Sin goce + séptimo día
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </SettingRow>
              </div>
            </section>

            {/* 3. Incapacidades IMSS, permisos, vacaciones y horas extra */}
            <section
              id="sec-permisos"
              className={cn("space-y-6", activeTab !== "permisos" && "hidden")}
            >
              <div className="space-y-0.5">
                <h2 className="text-base font-semibold text-foreground">
                  3. Incapacidades IMSS, permisos, vacaciones y horas extra
                </h2>
                <p className="text-xs text-muted-foreground">
                  Invariantes: incapacidad IMSS nunca cuenta como falta ni salario ordinario; permisos con goce se pagan íntegros.
                </p>
              </div>

              <div className="divide-y divide-border/60 border-t border-border/60">
                <SettingRow
                  htmlFor="vac-premium"
                  label="Prima vacacional"
                  description="Porcentaje adicional sobre días de vacaciones (mínimo 25% por LFT)."
                >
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
                </SettingRow>

                <SettingRow
                  htmlFor="luto-days-event"
                  label="Permiso por luto (días por evento)"
                  description="Días hábiles con goce de sueldo otorgados por evento (mínimo 3 LFT)."
                >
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
                </SettingRow>

                <SettingRow
                  htmlFor="hourly-cap"
                  label="Tope de permisos por hora"
                  description="Máximo de horas mensuales permitidas para salidas o permisos cortos."
                >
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
                            monthlyCapHours: Math.max(
                              0,
                              Math.min(40, Number(e.target.value) || 0)
                            ),
                          },
                        }))
                      }
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText className="text-xs">h/mes</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </SettingRow>

                {/* Complemento IMSS acoplado: switch + porcentaje en la misma fila */}
                <SettingRow
                  htmlFor="imss-comp-pct"
                  label="Complemento voluntario IMSS"
                  description="Activa un porcentaje adicional voluntario durante incapacidades IMSS."
                >
                  <div className="flex items-center gap-3 w-full justify-end">
                    <Switch
                      aria-label="Otorgar complemento voluntario en incapacidad IMSS"
                      checked={config.imssComplement.enabled}
                      onCheckedChange={(checked) =>
                        setConfig((prev) => ({
                          ...prev,
                          imssComplement: { ...prev.imssComplement, enabled: checked },
                        }))
                      }
                    />
                    <InputGroup className={cn(CONTROL_CLASS, "w-28")}>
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
                  </div>
                </SettingRow>

                <SettingRow
                  label="Autorización previa en horas extra"
                  description="Exigir aprobación de RH o líder antes de pagar horas extra registradas."
                >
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
                </SettingRow>
              </div>
            </section>

            {/* 4. Periodicidad de nómina, corte y bonos */}
            <section
              id="sec-nomina"
              className={cn("space-y-6", activeTab !== "nomina" && "hidden")}
            >
              <div className="space-y-2">
                <div className="space-y-0.5">
                  <h2 className="text-base font-semibold text-foreground">
                    4. Periodicidad de nómina, corte y bonos
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Incidencias posteriores a la fecha de corte pasan al siguiente periodo.
                  </p>
                </div>
                <p className="rounded-lg bg-muted/50 border border-border/60 px-3 py-2 text-xs text-foreground">
                  Ciclo activo: nómina <strong>{periodicityLabel}</strong> con corte{" "}
                  <strong>
                    {config.cutoffDaysBeforeEnd === 0
                      ? "al cierre del periodo"
                      : `${config.cutoffDaysBeforeEnd} día(s) antes del cierre`}
                  </strong>
                  .
                </p>
              </div>

              {/* Subgrupo A: Ciclo y cálculo */}
              <div className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground pb-1">
                  Ciclo y redondeo
                </h3>
                <div className="divide-y divide-border/60 border-t border-border/60">
                  <SettingRow
                    label="Periodicidad de nómina"
                    description="Frecuencia base de pago para el cálculo de periodos."
                  >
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
                      <SelectTrigger className={cn("w-full", CONTROL_CLASS)}>
                        <SelectValue>
                          {PERIODICITY_LABELS[config.payrollPeriodicity] ??
                            config.payrollPeriodicity}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="semanal">Semanal</SelectItem>
                        <SelectItem value="catorcenal">Catorcenal</SelectItem>
                        <SelectItem value="quincenal">Quincenal</SelectItem>
                        <SelectItem value="mensual">Mensual</SelectItem>
                      </SelectContent>
                    </Select>
                  </SettingRow>

                  <SettingRow
                    htmlFor="cutoff-days-before-end"
                    label="Corte de incidencias (días antes del fin)"
                    description="Días previos al cierre para incluir retardos y faltas en el periodo actual."
                  >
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
                        className={cn("w-full", CONTROL_CLASS)}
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
                  </SettingRow>

                  <SettingRow
                    htmlFor="net-pay-rounding-step"
                    label="Redondeo de neto (Concepto 199)"
                    description="Redondea el neto hacia arriba a favor del empleado y registra la diferencia en la clave 199."
                  >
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
                        className={cn("w-full", CONTROL_CLASS)}
                      >
                        <SelectValue>
                          {ROUNDING_STEP_LABELS[config.netPayRoundingStep ?? "none"]}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">
                          Sin redondeo (exacto al centavo)
                        </SelectItem>
                        <SelectItem value="0.10">
                          Múltiplo de $0.10 (estilo Nominax)
                        </SelectItem>
                        <SelectItem value="0.50">Múltiplo de $0.50</SelectItem>
                        <SelectItem value="1.00">Peso cerrado ($1.00)</SelectItem>
                      </SelectContent>
                    </Select>
                  </SettingRow>
                </div>
              </div>

              {/* Subgrupo B: Bonos acoplados */}
              <div className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground pb-1">
                  Bonos de desempeño
                </h3>
                <div className="divide-y divide-border/60 border-t border-border/60">
                  <SettingRow
                    label="Bono de puntualidad"
                    description={
                      config.punctualityBonus.type === "percentage"
                        ? "Porcentaje adicional sobre sueldo base por periodo."
                        : "Monto fijo adicional por periodo."
                    }
                  >
                    <div className="flex items-center gap-3 w-full justify-end">
                      <Switch
                        aria-label="Activar bono de puntualidad"
                        checked={config.punctualityBonus.enabled}
                        onCheckedChange={(checked) =>
                          setConfig((prev) => ({
                            ...prev,
                            punctualityBonus: {
                              ...prev.punctualityBonus,
                              enabled: checked,
                            },
                          }))
                        }
                      />
                      <InputGroup className={cn(CONTROL_CLASS, "w-28")}>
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
                  </SettingRow>

                  <SettingRow
                    label="Bono de asistencia"
                    description={
                      config.attendanceBonus.type === "percentage"
                        ? "Porcentaje adicional sobre sueldo base por asistencia completa."
                        : "Monto fijo adicional por asistencia completa."
                    }
                  >
                    <div className="flex items-center gap-3 w-full justify-end">
                      <Switch
                        aria-label="Activar bono de asistencia"
                        checked={config.attendanceBonus.enabled}
                        onCheckedChange={(checked) =>
                          setConfig((prev) => ({
                            ...prev,
                            attendanceBonus: {
                              ...prev.attendanceBonus,
                              enabled: checked,
                            },
                          }))
                        }
                      />
                      <InputGroup className={cn(CONTROL_CLASS, "w-28")}>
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
                  </SettingRow>
                </div>
              </div>
            </section>

            {/* General: Vigencia y flujo de aprobación */}
            <section
              className={cn("space-y-5", activeTab !== "general" && "hidden")}
            >
              <div className="space-y-0.5">
                <h2 className="text-base font-semibold text-foreground">
                  Vigencia y flujo de aprobación
                </h2>
                <p className="text-xs text-muted-foreground">
                  Define desde cuándo aplican estas reglas y cuántos pasos requiere aprobar permisos.
                </p>
              </div>

              <div className="divide-y divide-border/60 border-t border-border/60">
                <SettingRow
                  htmlFor="rules-effective-from"
                  label="Vigencia de estas reglas (opcional)"
                  description="Fecha a partir de la cual aplican estas reglas en el cálculo de nómina."
                >
                  <DatePicker
                    id="rules-effective-from"
                    value={config.effectiveFrom ?? ""}
                    placeholder="Selecciona fecha"
                    captionLayout="dropdown"
                    className={cn("w-full", CONTROL_CLASS)}
                    onChange={(val) =>
                      setConfig((prev) => ({
                        ...prev,
                        effectiveFrom: val ? val : null,
                      }))
                    }
                  />
                </SettingRow>

                <SettingRow
                  label="Aprobación de vacaciones y permisos"
                  description={
                    approvalMode === "two_step"
                      ? "Requiere visto bueno del líder de área antes de la aprobación final de RH."
                      : "RH aprueba o rechaza directamente cada solicitud."
                  }
                >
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
                      className="h-9 rounded-l-lg! rounded-r-none! text-xs font-medium data-[pressed]:bg-sidebar-accent data-[pressed]:text-sidebar-accent-foreground"
                    >
                      1 paso
                    </ToggleGroupItem>
                    <ToggleGroupItem
                      value="two_step"
                      className="h-9 rounded-r-lg! rounded-l-none! text-xs font-medium data-[pressed]:bg-sidebar-accent data-[pressed]:text-sidebar-accent-foreground"
                    >
                      2 pasos
                    </ToggleGroupItem>
                  </ToggleGroup>
                </SettingRow>
              </div>
            </section>
          </div>

          {/* Columna derecha sticky: Resumen activo de solo lectura */}
          <div className="lg:col-span-4 lg:sticky lg:top-4">
            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border">
                <h3 className="text-sm font-semibold text-foreground">
                  Resumen activo
                </h3>
                <HugeiconsIcon
                  icon={CheckmarkBadge01Icon}
                  size={16}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className="text-link shrink-0"
                />
              </div>

              <dl className="space-y-2 text-xs">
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
                    {config.delayDeductionDays === 0
                      ? "Solo registro"
                      : `${config.delaysPerAbsence} ret. = ${config.delayDeductionDays}d`}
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
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
