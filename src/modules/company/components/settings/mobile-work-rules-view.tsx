"use client";

import * as React from "react";
import { ArrowLeft, ChevronRight, Loader2, Minus, Plus } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import type { WorkRulesPreset } from "./company-work-rules-panel";

type MobileRulesSection =
  | null
  | "puntualidad"
  | "faltas"
  | "permisos"
  | "nomina";

const SECTION_TITLES: Record<Exclude<MobileRulesSection, null>, string> = {
  puntualidad: "Puntualidad y retardos",
  faltas: "Faltas y séptimo día",
  permisos: "IMSS y vacaciones",
  nomina: "Nómina y bonos",
};

const PERIODICITY_LABELS: Record<string, string> = {
  semanal: "Semanal",
  catorcenal: "Catorcenal",
  quincenal: "Quincenal",
  mensual: "Mensual",
};

const SEVENTH_DAY_SHORT: Record<SeventhDayMode, string> = {
  proporcional: "7° día proporcional",
  completo: "7° día completo",
  ninguno: "Solo día faltado",
};

function StepperControl({
  value,
  min,
  max,
  step = 1,
  unit,
  label,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  label: string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="inline-flex items-center gap-2 shrink-0">
      <Button
        type="button"
        variant="outline"
        size="icon"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
        aria-label={`Disminuir ${label}`}
        className="size-10 rounded-xl border-input bg-background cursor-pointer"
      >
        <Minus aria-hidden="true" className="size-4" />
      </Button>
      <span className="min-w-[54px] text-center text-sm font-semibold text-foreground tabular-nums">
        {value} {unit}
      </span>
      <Button
        type="button"
        variant="outline"
        size="icon"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
        aria-label={`Aumentar ${label}`}
        className="size-10 rounded-xl border-input bg-background cursor-pointer"
      >
        <Plus aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );
}

export interface MobileWorkRulesViewProps {
  config: CompanyWorkRulesConfig;
  setConfig: React.Dispatch<React.SetStateAction<CompanyWorkRulesConfig>>;
  approvalMode: LeaveApprovalMode;
  setApprovalMode: React.Dispatch<React.SetStateAction<LeaveApprovalMode>>;
  presets: readonly WorkRulesPreset[];
  activePresetId: WorkRulesPreset["id"] | null;
  onApplyPreset: (preset: WorkRulesPreset) => void;
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  onSave: () => Promise<void>;
}

export function MobileWorkRulesView({
  config,
  setConfig,
  approvalMode,
  setApprovalMode,
  presets,
  activePresetId,
  onApplyPreset,
  hasUnsavedChanges,
  isSaving,
  onSave,
}: MobileWorkRulesViewProps) {
  const [activeSection, setActiveSection] =
    React.useState<MobileRulesSection>(null);
  const [pendingPreset, setPendingPreset] =
    React.useState<WorkRulesPreset | null>(null);

  const activePresetLabel =
    presets.find((p) => p.id === activePresetId)?.label ?? "Personalizada";

  const punctualitySummary =
    config.delayDeductionDays === 0
      ? `${config.toleranceMinutes} min · Solo registro`
      : `${config.toleranceMinutes} min · ${config.delaysPerAbsence} retardos = ${
          config.delayDeductionDays === 0.5 ? "½ día" : "1 día"
        }`;

  const absencesSummary = `${SEVENTH_DAY_SHORT[config.seventhDayMode]} · ${
    config.clarificationWindowDays
  } ${config.clarificationWindowDays === 1 ? "día" : "días"} p/justificar`;

  const leavesSummary = `Prima ${config.vacationRules.premiumPercentage}% · Luto ${
    config.leaveCatalogue.luto.maxDaysPerEvent ?? 3
  } días`;

  const payrollSummary = `${
    PERIODICITY_LABELS[config.payrollPeriodicity] ?? config.payrollPeriodicity
  } · ${
    config.cutoffDaysBeforeEnd === 0
      ? "Corte al cierre"
      : `Corte ${config.cutoffDaysBeforeEnd}d antes`
  }`;

  const indexRows: Array<{
    key: Exclude<MobileRulesSection, null>;
    title: string;
    summary: string;
  }> = [
    { key: "puntualidad", title: "Puntualidad y retardos", summary: punctualitySummary },
    { key: "faltas", title: "Faltas y séptimo día", summary: absencesSummary },
    { key: "permisos", title: "IMSS y vacaciones", summary: leavesSummary },
    { key: "nomina", title: "Nómina y bonos", summary: payrollSummary },
  ];

  const handleSaveAndClose = async () => {
    await onSave();
    setActiveSection(null);
  };

  return (
    <div className="md:hidden flex flex-col gap-4 w-full pb-8">
      {/* Selector de plantilla con confirmación */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="min-h-[52px] px-4 py-2 flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-foreground">Plantilla</span>
          <Select
            value={activePresetId ?? "personalizada"}
            onValueChange={(val) => {
              const found = presets.find((p) => p.id === val);
              if (found && found.id !== activePresetId) {
                setPendingPreset(found);
              }
            }}
          >
            <SelectTrigger
              aria-label="Seleccionar plantilla de reglas"
              className="h-12 data-[size=default]:h-12 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer"
            >
              <SelectValue>{activePresetLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              {presets.map((preset) => (
                <SelectItem
                  key={preset.id}
                  value={preset.id}
                  className="text-sm cursor-pointer"
                >
                  {preset.label}
                </SelectItem>
              ))}
              {!activePresetId && (
                <SelectItem value="personalizada" disabled className="text-sm">
                  Personalizada
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Índice de categorías con resumen bajo cada fila */}
      <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
        {indexRows.map((row) => (
          <button
            key={row.key}
            type="button"
            onClick={() => setActiveSection(row.key)}
            className="w-full min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted transition-colors cursor-pointer"
          >
            <div className="min-w-0 flex-1 space-y-0.5">
              <span className="text-sm font-medium text-foreground block truncate">
                {row.title}
              </span>
              <span className="text-xs text-muted-foreground block truncate tabular-nums">
                {row.summary}
              </span>
            </div>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
          </button>
        ))}
      </div>

      {/* Guardar si se aplicó una plantilla desde el índice */}
      {hasUnsavedChanges && !activeSection && (
        <Button
          type="button"
          onClick={onSave}
          disabled={isSaving}
          className="min-h-12 w-full rounded-xl text-sm font-semibold cursor-pointer"
        >
          {isSaving ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Guardando...</span>
            </>
          ) : (
            "Guardar cambios"
          )}
        </Button>
      )}

      {/* Sub-pantalla a pantalla completa (sin barra de navegación, con Guardar fijo abajo) */}
      {activeSection && (
        <div className="fixed inset-0 z-[60] bg-background flex flex-col">
          <header className="shrink-0 flex min-h-14 items-center gap-1 px-4 pt-[env(safe-area-inset-top,0px)] bg-background">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setActiveSection(null)}
              aria-label="Regresar a reglas"
              className="-ml-2 size-12 shrink-0 rounded-full text-foreground active:bg-muted cursor-pointer"
            >
              <ArrowLeft aria-hidden="true" className="size-5" />
            </Button>
            <h2 className="text-lg font-semibold leading-6 text-foreground truncate">
              {SECTION_TITLES[activeSection]}
            </h2>
          </header>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-2 pb-6 space-y-4">
            {activeSection === "puntualidad" && (
              <>
                <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                  {/* Tolerancia con - y + */}
                  <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <span className="text-sm font-medium text-foreground block">
                        Tolerancia de entrada
                      </span>
                      <span className="text-xs text-muted-foreground block truncate">
                        Antes de marcar retardo
                      </span>
                    </div>
                    <StepperControl
                      value={config.toleranceMinutes}
                      min={0}
                      max={120}
                      step={5}
                      unit="min"
                      label="tolerancia"
                      onChange={(next) =>
                        setConfig((prev) => ({ ...prev, toleranceMinutes: next }))
                      }
                    />
                  </div>

                  {/* Tolerancia uniforme: switch en la misma fila */}
                  <label className="min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 cursor-pointer">
                    <div className="min-w-0 flex-1">
                      <span className="text-sm font-medium text-foreground block">
                        Tolerancia uniforme
                      </span>
                      <span className="text-xs text-muted-foreground block truncate">
                        Misma tolerancia para toda la empresa
                      </span>
                    </div>
                    <Switch
                      checked={config.scope.uniformTolerance}
                      onCheckedChange={(checked) =>
                        setConfig((prev) => ({
                          ...prev,
                          scope: { ...prev.scope, uniformTolerance: checked },
                        }))
                      }
                    />
                  </label>
                </div>

                {/* Bloque de retardos */}
                <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <span className="text-sm font-medium text-foreground block">
                        Efecto de retardos
                      </span>
                      <span className="text-xs text-muted-foreground block truncate">
                        Art. 107 LFT prohíbe multas salariales
                      </span>
                    </div>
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
                      <SelectTrigger
                        aria-label="Efecto de retardos"
                        className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer"
                      >
                        <SelectValue>
                          {config.delayDeductionDays === 0
                            ? "Solo registro"
                            : config.delayDeductionDays === 0.5
                              ? "Medio día"
                              : "1 día"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent align="end">
                        <SelectItem value="0">Solo registro</SelectItem>
                        <SelectItem value="0.5">Medio día</SelectItem>
                        <SelectItem value="1">1 día completo</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {config.delayDeductionDays > 0 && (
                    <>
                      <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <span className="text-sm font-medium text-foreground block">
                            Retardos por descuento
                          </span>
                          <span className="text-xs text-muted-foreground block truncate">
                            Acumulados por periodo
                          </span>
                        </div>
                        <StepperControl
                          value={config.delaysPerAbsence}
                          min={1}
                          max={30}
                          unit="ret."
                          label="retardos por descuento"
                          onChange={(next) =>
                            setConfig((prev) => ({
                              ...prev,
                              delaysPerAbsence: next,
                            }))
                          }
                        />
                      </div>

                      <div className="px-4 py-3 flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-foreground">
                          Reinicio de conteo
                        </span>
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
                          <SelectTrigger className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer">
                            <SelectValue>
                              {PERIODICITY_LABELS[config.resetPeriod] ??
                                config.resetPeriod}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent align="end">
                            <SelectItem value="semanal">Semanal</SelectItem>
                            <SelectItem value="catorcenal">Catorcenal</SelectItem>
                            <SelectItem value="quincenal">Quincenal</SelectItem>
                            <SelectItem value="mensual">Mensual</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </>
                  )}
                </div>

                {config.delayDeductionDays > 0 && (
                  <p className="rounded-xl bg-warning/40 px-3.5 py-2.5 text-xs text-warning-foreground">
                    Descontar días trabajados por retardos puede ser impugnable
                    (Art. 107 LFT). Valídalo con un abogado laboral.
                  </p>
                )}

                {/* Salidas y tiempo compensable */}
                <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-foreground">
                      Salida anticipada
                    </span>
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
                      <SelectTrigger className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer">
                        <SelectValue>
                          {config.earlyDepartureMode === "descuento_proporcional"
                            ? "Proporcional"
                            : config.earlyDepartureMode === "retardo_equivalente"
                              ? "Como retardo"
                              : "Solo registro"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent align="end">
                        <SelectItem value="descuento_proporcional">
                          Descuento proporcional
                        </SelectItem>
                        <SelectItem value="retardo_equivalente">
                          Cuenta como retardo
                        </SelectItem>
                        <SelectItem value="solo_registro">Solo registro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-foreground">
                      Tiempo compensable
                    </span>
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
                      <SelectTrigger className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer">
                        <SelectValue>
                          {config.compTimeMode === "tiempo_por_tiempo"
                            ? "Tiempo x tiempo"
                            : config.compTimeMode === "banco_horas"
                              ? "Banco de horas"
                              : "Sin compensación"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent align="end">
                        <SelectItem value="tiempo_por_tiempo">
                          Tiempo por tiempo
                        </SelectItem>
                        <SelectItem value="banco_horas">Banco de horas</SelectItem>
                        <SelectItem value="ninguno">Sin compensación</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </>
            )}

            {activeSection === "faltas" && (
              <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-foreground block">
                      Séptimo día
                    </span>
                    <span className="text-xs text-muted-foreground block truncate">
                      Cálculo en faltas injustificadas
                    </span>
                  </div>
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
                    <SelectTrigger className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer">
                      <SelectValue>
                        {config.seventhDayMode === "proporcional"
                          ? "Proporcional"
                          : config.seventhDayMode === "completo"
                            ? "Día completo"
                            : "Solo falta"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent align="end">
                      <SelectItem value="proporcional">
                        Proporcional (1.1666)
                      </SelectItem>
                      <SelectItem value="completo">Día completo (+1)</SelectItem>
                      <SelectItem value="ninguno">Solo día faltado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-foreground block">
                      Plazo para justificar
                    </span>
                    <span className="text-xs text-muted-foreground block truncate">
                      Días hábiles para entregar justificante
                    </span>
                  </div>
                  <StepperControl
                    value={config.clarificationWindowDays}
                    min={1}
                    max={30}
                    unit="días"
                    label="plazo para justificar"
                    onChange={(next) =>
                      setConfig((prev) => ({
                        ...prev,
                        clarificationWindowDays: next,
                      }))
                    }
                  />
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-foreground">
                    Suspensión disciplinaria
                  </span>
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
                    <SelectTrigger className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer">
                      <SelectValue>
                        {config.disciplinaryRules.suspensionMode ===
                        "sin_goce_solo_dia"
                          ? "Sin goce"
                          : config.disciplinaryRules.suspensionMode ===
                              "sin_goce_con_septimo"
                            ? "Sin goce + 7°"
                            : "Con goce"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent align="end">
                      <SelectItem value="sin_goce_solo_dia">
                        Sin goce (solo días)
                      </SelectItem>
                      <SelectItem value="sin_goce_con_septimo">
                        Sin goce + séptimo día
                      </SelectItem>
                      <SelectItem value="con_goce">Con goce de sueldo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-foreground">
                    Falta administrativa
                  </span>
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
                    <SelectTrigger className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer">
                      <SelectValue>
                        {config.disciplinaryRules.administrativeFaultMode ===
                        "con_goce"
                          ? "Solo registro"
                          : config.disciplinaryRules.administrativeFaultMode ===
                              "sin_goce_solo_dia"
                            ? "Sin goce"
                            : "Sin goce + 7°"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent align="end">
                      <SelectItem value="con_goce">
                        Con goce (solo registro)
                      </SelectItem>
                      <SelectItem value="sin_goce_solo_dia">
                        Sin goce (solo día)
                      </SelectItem>
                      <SelectItem value="sin_goce_con_septimo">
                        Sin goce + séptimo día
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {activeSection === "permisos" && (
              <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-foreground block">
                      Prima vacacional
                    </span>
                    <span className="text-xs text-muted-foreground block truncate">
                      Mínimo 25% por LFT
                    </span>
                  </div>
                  <StepperControl
                    value={config.vacationRules.premiumPercentage}
                    min={25}
                    max={200}
                    step={5}
                    unit="%"
                    label="prima vacacional"
                    onChange={(next) =>
                      setConfig((prev) => ({
                        ...prev,
                        vacationRules: {
                          ...prev.vacationRules,
                          premiumPercentage: next,
                        },
                      }))
                    }
                  />
                </div>

                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-foreground block">
                      Permiso por luto
                    </span>
                    <span className="text-xs text-muted-foreground block truncate">
                      Días con goce por evento (mín. 3)
                    </span>
                  </div>
                  <StepperControl
                    value={config.leaveCatalogue.luto.maxDaysPerEvent ?? 3}
                    min={3}
                    max={15}
                    unit="días"
                    label="días de luto"
                    onChange={(next) =>
                      setConfig((prev) => ({
                        ...prev,
                        leaveCatalogue: {
                          ...prev.leaveCatalogue,
                          luto: {
                            ...prev.leaveCatalogue.luto,
                            maxDaysPerYear: null,
                            maxDaysPerEvent: next,
                          },
                        },
                      }))
                    }
                  />
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-foreground">
                    Aprobación de permisos
                  </span>
                  <Select
                    value={approvalMode}
                    onValueChange={(val) => {
                      if (val === "single_step" || val === "two_step") {
                        setApprovalMode(val);
                      }
                    }}
                  >
                    <SelectTrigger className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer">
                      <SelectValue>
                        {approvalMode === "two_step" ? "2 pasos" : "1 paso (RH)"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent align="end">
                      <SelectItem value="single_step">1 paso (RH)</SelectItem>
                      <SelectItem value="two_step">2 pasos (Líder + RH)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <label className="min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-foreground block">
                      Complemento IMSS
                    </span>
                    <span className="text-xs text-muted-foreground block truncate">
                      Porcentaje voluntario sobre subsidio
                    </span>
                  </div>
                  <Switch
                    checked={config.imssComplement.enabled}
                    onCheckedChange={(checked) =>
                      setConfig((prev) => ({
                        ...prev,
                        imssComplement: {
                          ...prev.imssComplement,
                          enabled: checked,
                        },
                      }))
                    }
                  />
                </label>

                <label className="min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-foreground block">
                      Autorizar horas extra
                    </span>
                    <span className="text-xs text-muted-foreground block truncate">
                      Requiere aprobación previa de RH
                    </span>
                  </div>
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
                </label>
              </div>
            )}

            {activeSection === "nomina" && (
              <>
                <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-foreground">
                      Periodicidad
                    </span>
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
                      <SelectTrigger className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer">
                        <SelectValue>
                          {PERIODICITY_LABELS[config.payrollPeriodicity] ??
                            config.payrollPeriodicity}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent align="end">
                        <SelectItem value="semanal">Semanal</SelectItem>
                        <SelectItem value="catorcenal">Catorcenal</SelectItem>
                        <SelectItem value="quincenal">Quincenal</SelectItem>
                        <SelectItem value="mensual">Mensual</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-foreground">
                      Corte de incidencias
                    </span>
                    <Select
                      value={String(config.cutoffDaysBeforeEnd)}
                      onValueChange={(val) =>
                        setConfig((prev) => ({
                          ...prev,
                          cutoffDaysBeforeEnd: (
                            ["0", "1", "2", "3"].includes(String(val))
                              ? Number(val)
                              : 0
                          ) as CutoffDaysBeforeEnd,
                        }))
                      }
                    >
                      <SelectTrigger className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer">
                        <SelectValue>
                          {config.cutoffDaysBeforeEnd === 0
                            ? "Al cierre"
                            : `${config.cutoffDaysBeforeEnd}d antes`}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent align="end">
                        <SelectItem value="0">Al cierre del periodo</SelectItem>
                        <SelectItem value="1">1 día antes</SelectItem>
                        <SelectItem value="2">2 días antes</SelectItem>
                        <SelectItem value="3">3 días antes</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-foreground">
                      Redondeo de neto
                    </span>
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
                      <SelectTrigger className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer">
                        <SelectValue>
                          {(config.netPayRoundingStep ?? "none") === "none"
                            ? "Sin redondeo"
                            : `$${config.netPayRoundingStep}`}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent align="end">
                        <SelectItem value="none">Sin redondeo</SelectItem>
                        <SelectItem value="0.10">Múltiplo de $0.10</SelectItem>
                        <SelectItem value="0.50">Múltiplo de $0.50</SelectItem>
                        <SelectItem value="1.00">Peso cerrado ($1.00)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Bonos */}
                <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-foreground">
                      Bono de puntualidad
                    </span>
                    <div className="flex items-center gap-2.5">
                      {config.punctualityBonus.enabled && (
                        <Input
                          type="number"
                          min={0}
                          aria-label="Monto bono de puntualidad"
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
                          className="h-9 w-20 rounded-xl text-right tabular-nums"
                        />
                      )}
                      <Switch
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
                    </div>
                  </div>

                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-foreground">
                      Bono de asistencia
                    </span>
                    <div className="flex items-center gap-2.5">
                      {config.attendanceBonus.enabled && (
                        <Input
                          type="number"
                          min={0}
                          aria-label="Monto bono de asistencia"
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
                          className="h-9 w-20 rounded-xl text-right tabular-nums"
                        />
                      )}
                      <Switch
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
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Botón Guardar fijo abajo */}
          <div className="shrink-0 border-t border-border bg-background px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
            <Button
              type="button"
              onClick={handleSaveAndClose}
              disabled={isSaving || !hasUnsavedChanges}
              className="min-h-12 w-full rounded-xl text-sm font-semibold cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                "Guardar"
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Confirmación antes de aplicar plantilla */}
      <AlertDialog
        open={pendingPreset !== null}
        onOpenChange={(open) => {
          if (!open) setPendingPreset(null);
        }}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              ¿Aplicar plantilla &ldquo;{pendingPreset?.label}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Reemplazará tus valores actuales por: {pendingPreset?.summary}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 rounded-xl">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingPreset) {
                  onApplyPreset(pendingPreset);
                  setPendingPreset(null);
                }
              }}
              className="min-h-11 rounded-xl"
            >
              Aplicar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
