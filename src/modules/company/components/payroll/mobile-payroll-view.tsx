"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Layers,
  Loader2,
  Printer,
  Receipt,
  Search,
  ShieldCheck,
  Users,
  X,
} from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatMexicoDateShort } from "@/lib/formatters";
import { formatMXN } from "../../utils/payroll-calculator";
import type { BankLayoutType } from "../../utils/bank-layout-generator";
import type {
  PayrollEmployeeItem,
  PayrollPeriodOption,
} from "../../types/payroll";
import { cn } from "@/lib/utils";

const PERIODICITY_LABELS: Record<string, string> = {
  all: "Todas",
  quincenal: "Quincenal",
  semanal: "Semanal",
  catorcenal: "Catorcenal",
  mensual: "Mensual",
};

function formatCompactPeriodName(name: string): string {
  return name
    .replace(/Quincena/gi, "qna.")
    .replace(/Enero/gi, "ene")
    .replace(/Febrero/gi, "feb")
    .replace(/Marzo/gi, "mar")
    .replace(/Abril/gi, "abr")
    .replace(/Mayo/gi, "may")
    .replace(/Junio/gi, "jun")
    .replace(/Julio/gi, "jul")
    .replace(/Agosto/gi, "ago")
    .replace(/Septiembre/gi, "sep")
    .replace(/Octubre/gi, "oct")
    .replace(/Noviembre/gi, "nov")
    .replace(/Diciembre/gi, "dic");
}

export interface MobilePayrollViewProps {
  periodName: string;
  payoutDate: string;
  startDate: string;
  currentStatus: "borrador" | "calculada" | "pagada" | "timbrada";
  employees: PayrollEmployeeItem[];
  totals: {
    gross: number;
    deductions: number;
    net: number;
    withoutBank: number;
    zeroSalary: number;
  };
  periodOptions: PayrollPeriodOption[];
  activePeriodOptionId: string;
  previousPeriodOption: PayrollPeriodOption | null;
  nextPeriodOption: PayrollPeriodOption | null;
  availableYears: string[];
  selectedYear: string;
  selectedPeriodicity: string;
  pacLabel: string;
  canDisperse: boolean;
  canStamp: boolean;
  isDispersing: boolean;
  isStamping: boolean;
  fiscalBlockError: { periodDate: string; missingParameters: string[] } | null;
  onSelectPeriod: (periodId: string | null) => void;
  onSelectYear: (year: string | null) => void;
  onSelectPeriodicity: (periodicity: string | null) => void;
  onRequestDisperse: () => void;
  onRequestStamp: () => void;
  onDownloadLayout: (layoutType: BankLayoutType) => void;
  onPrintReceipts: () => void;
  onOpenSlip: (employee: PayrollEmployeeItem) => void;
}

export function MobilePayrollView({
  periodName,
  payoutDate,
  startDate,
  currentStatus,
  employees,
  totals,
  periodOptions,
  activePeriodOptionId,
  previousPeriodOption,
  nextPeriodOption,
  availableYears,
  selectedYear,
  selectedPeriodicity,
  pacLabel,
  canDisperse,
  canStamp,
  isDispersing,
  isStamping,
  fiscalBlockError,
  onSelectPeriod,
  onSelectYear,
  onSelectPeriodicity,
  onRequestDisperse,
  onRequestStamp,
  onDownloadLayout,
  onPrintReceipts,
  onOpenSlip,
}: MobilePayrollViewProps) {
  const [activeTab, setActiveTab] = React.useState<
    "empleados" | "conceptos" | "mas"
  >("empleados");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isPeriodSheetOpen, setIsPeriodSheetOpen] = React.useState(false);
  const [isActionsSheetOpen, setIsActionsSheetOpen] = React.useState(false);
  const [detailEmployee, setDetailEmployee] =
    React.useState<PayrollEmployeeItem | null>(null);

  React.useEffect(() => {
    const handleOpenActions = () => setIsActionsSheetOpen(true);
    window.addEventListener("open-payroll-actions-menu", handleOpenActions);
    return () => {
      window.removeEventListener("open-payroll-actions-menu", handleOpenActions);
    };
  }, []);

  const isSandbox = /sandbox|prueba|mock|test/i.test(pacLabel);
  const hasEmployees = employees.length > 0;

  const statusPill = !hasEmployees
    ? { label: "Sin calcular", className: "bg-muted text-muted-foreground" }
    : currentStatus === "timbrada"
      ? { label: "Timbrada", className: "bg-success text-success-foreground" }
      : currentStatus === "pagada"
        ? { label: "Dispersada", className: "bg-success text-success-foreground" }
        : { label: "Por pagar", className: "bg-warning text-warning-foreground" };

  const filteredEmployees = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.employeeName.toLowerCase().includes(q) ||
        e.jobTitle.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q)
    );
  }, [employees, searchQuery]);

  const conceptTotals = React.useMemo(() => {
    return employees.reduce(
      (acc, emp) => {
        acc.base += emp.baseSalaryPeriod;
        acc.overtime += emp.overtimePay;
        acc.bonuses +=
          emp.punctualityBonus + emp.attendanceBonus + emp.performanceBonus;
        acc.isr += emp.isrEstimated;
        acc.imss += emp.imssDeduction;
        acc.absences += emp.absenceDeductions + emp.delayDeductions;
        acc.infonavit += emp.infonavitDeduction ?? 0;
        return acc;
      },
      {
        base: 0,
        overtime: 0,
        bonuses: 0,
        isr: 0,
        imss: 0,
        absences: 0,
        infonavit: 0,
      }
    );
  }, [employees]);

  const shortPayoutDate = React.useMemo(() => {
    const formatted = formatMexicoDateShort(payoutDate);
    return formatted.replace(/\s+\d{4}$/, "");
  }, [payoutDate]);

  const showFixedCta = hasEmployees && (canDisperse || canStamp);

  return (
    <div
      className={cn(
        "md:hidden flex flex-col gap-3.5 w-full min-w-0",
        showFixedCta ? "pb-36" : "pb-24"
      )}
    >
      {/* Selector de periodo */}
      <div className="flex items-center justify-between gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={!previousPeriodOption}
          onClick={() =>
            previousPeriodOption && onSelectPeriod(previousPeriodOption.id)
          }
          aria-label="Periodo anterior"
          className="size-12 -ml-2 rounded-full text-foreground active:bg-muted shrink-0 cursor-pointer"
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
        </Button>

        <button
          type="button"
          onClick={() => setIsPeriodSheetOpen(true)}
          aria-label="Seleccionar periodo y filtros"
          className="min-h-11 px-3 rounded-xl inline-flex items-center gap-1.5 text-sm font-semibold text-foreground active:bg-muted transition-colors cursor-pointer min-w-0"
        >
          <span className="truncate">{formatCompactPeriodName(periodName)}</span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 text-muted-foreground shrink-0"
          />
        </button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={!nextPeriodOption}
          onClick={() => nextPeriodOption && onSelectPeriod(nextPeriodOption.id)}
          aria-label="Periodo siguiente"
          className="size-12 -mr-2 rounded-full text-foreground active:bg-muted shrink-0 cursor-pointer"
        >
          <ChevronRight aria-hidden="true" className="size-5" />
        </Button>
      </div>

      {/* Estado vacío (0 empleados): solo periodo, estado, mensaje e "Ir a Equipo" */}
      {!hasEmployees ? (
        <div className="py-10 px-4 flex flex-col items-center text-center gap-3">
          <span
            className={cn(
              "inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-medium",
              statusPill.className
            )}
          >
            {statusPill.label}
          </span>
          <div className="space-y-1 max-w-[260px]">
            <p className="text-base font-semibold text-foreground">
              Sin empleados en este periodo
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Registra colaboradores en tu plantilla para calcular y dispersar la
              nómina.
            </p>
          </div>
          <Button
            nativeButton={false}
            render={<Link href="/dashboard/company/employees" />}
            className="mt-1 min-h-11 px-5 rounded-xl text-sm font-semibold gap-2 cursor-pointer"
          >
            <Users aria-hidden="true" className="size-4" />
            <span>Ir a Equipo</span>
          </Button>
        </div>
      ) : (
        <>
          {fiscalBlockError && (
            <div className="rounded-xl bg-destructive/10 border border-destructive/25 px-3.5 py-2.5 text-xs text-destructive">
              Faltan parámetros fiscales para {fiscalBlockError.periodDate}.
            </div>
          )}

          {/* Tarjeta resumen de periodo */}
          <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Neto a pagar
              </span>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center rounded-lg px-2.5 py-1 text-xs font-medium",
                  statusPill.className
                )}
              >
                {statusPill.label}
              </span>
            </div>

            <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {formatMXN(totals.net)}{" "}
              <span className="text-xs font-medium text-muted-foreground">
                MXN
              </span>
            </div>

            <div className="text-xs text-muted-foreground tabular-nums space-y-0.5">
              <p>
                Perc. {formatMXN(totals.gross)} · Deduc.{" "}
                {formatMXN(totals.deductions)}
              </p>
              <p>
                Pago: {shortPayoutDate} · {employees.length}{" "}
                {employees.length === 1 ? "empleado" : "empleados"}
                {isSandbox ? " · Modo de prueba" : ""}
              </p>
            </div>
          </div>

          {/* Pestañas: Empleados | Conceptos | Más */}
          <Tabs
            value={activeTab}
            onValueChange={(val) => {
              if (val === "empleados" || val === "conceptos" || val === "mas") {
                setActiveTab(val);
              }
            }}
          >
            <TabsList
              variant="line"
              className="w-full justify-start border-b border-border rounded-none p-0 h-auto gap-5 flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <TabsTrigger
                value="empleados"
                className="flex-none whitespace-nowrap rounded-none px-1 pb-2.5 pt-1 text-sm cursor-pointer"
              >
                Empleados
              </TabsTrigger>
              <TabsTrigger
                value="conceptos"
                className="flex-none whitespace-nowrap rounded-none px-1 pb-2.5 pt-1 text-sm cursor-pointer"
              >
                Conceptos
              </TabsTrigger>
              <TabsTrigger
                value="mas"
                className="flex-none whitespace-nowrap rounded-none px-1 pb-2.5 pt-1 text-sm cursor-pointer"
              >
                Más
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Tab 1: Empleados */}
          {activeTab === "empleados" && (
            <div className="space-y-2.5">
              <div className="relative w-full">
                <Search
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none"
                />
                <input
                  id="mobile-payroll-search"
                  type="text"
                  aria-label="Buscar empleado"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar empleado"
                  className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-9 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Limpiar búsqueda"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground cursor-pointer"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>

              {filteredEmployees.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No se encontraron empleados
                </p>
              ) : (
                <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                  {filteredEmployees.map((emp) => (
                    <button
                      key={emp.employeeId}
                      type="button"
                      onClick={() => setDetailEmployee(emp)}
                      className="w-full min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <span className="text-sm font-semibold text-foreground block truncate">
                          {emp.employeeName}
                        </span>
                        <span className="text-xs text-muted-foreground block truncate">
                          {[
                            emp.department || emp.jobTitle,
                            `${emp.daysWorked} ${emp.daysWorked === 1 ? "día" : "días"}`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 shrink-0">
                        <span className="text-sm font-semibold text-foreground tabular-nums">
                          {formatMXN(emp.netPayEstimated)}
                        </span>
                        <ChevronRight
                          aria-hidden="true"
                          className="size-4 text-muted-foreground"
                        />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Conceptos */}
          {activeTab === "conceptos" && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                <div className="px-4 py-2.5 text-xs font-medium text-muted-foreground bg-muted/30">
                  Percepciones ({formatMXN(totals.gross)})
                </div>
                <div className="px-4 py-3 flex items-center justify-between text-sm">
                  <span className="text-foreground">Sueldo base</span>
                  <span className="font-medium tabular-nums">
                    {formatMXN(conceptTotals.base)}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between text-sm">
                  <span className="text-foreground">Horas extra</span>
                  <span className="font-medium tabular-nums">
                    {formatMXN(conceptTotals.overtime)}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between text-sm">
                  <span className="text-foreground">Bonos y premios</span>
                  <span className="font-medium tabular-nums">
                    {formatMXN(conceptTotals.bonuses)}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                <div className="px-4 py-2.5 text-xs font-medium text-muted-foreground bg-muted/30">
                  Deducciones ({formatMXN(totals.deductions)})
                </div>
                <div className="px-4 py-3 flex items-center justify-between text-sm">
                  <span className="text-foreground">ISR estimado</span>
                  <span className="font-medium tabular-nums">
                    {formatMXN(conceptTotals.isr)}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between text-sm">
                  <span className="text-foreground">IMSS obrero</span>
                  <span className="font-medium tabular-nums">
                    {formatMXN(conceptTotals.imss)}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between text-sm">
                  <span className="text-foreground">Faltas e incidencias</span>
                  <span className="font-medium tabular-nums">
                    {formatMXN(conceptTotals.absences)}
                  </span>
                </div>
                {conceptTotals.infonavit > 0 && (
                  <div className="px-4 py-3 flex items-center justify-between text-sm">
                    <span className="text-foreground">INFONAVIT</span>
                    <span className="font-medium tabular-nums">
                      {formatMXN(conceptTotals.infonavit)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Más (acciones de exportación y timbrado) */}
          {activeTab === "mas" && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                <button
                  type="button"
                  onClick={onPrintReceipts}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Printer
                      aria-hidden="true"
                      className="size-5 text-muted-foreground"
                    />
                    <span className="text-sm font-medium text-foreground">
                      Recibos PDF
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onDownloadLayout("csv_universal")}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <FileSpreadsheet
                      aria-hidden="true"
                      className="size-5 text-muted-foreground"
                    />
                    <span className="text-sm font-medium text-foreground">
                      Layout bancario (CSV)
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />
                </button>

                <button
                  type="button"
                  disabled={!canStamp}
                  onClick={onRequestStamp}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted disabled:opacity-50 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <ShieldCheck
                      aria-hidden="true"
                      className="size-5 text-muted-foreground"
                    />
                    <span className="text-sm font-medium text-foreground">
                      Timbrar recibos CFDI 4.0
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />
                </button>
              </div>
              <p className="text-xs text-muted-foreground px-1">
                Para edición masiva de bonos, finiquitos o pólizas contables,
                abre Nómina desde computadora.
              </p>
            </div>
          )}

          {/* Botón fijo con la siguiente acción según estado */}
          {showFixedCta && (
            <div className="fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] z-40">
              <Button
                type="button"
                disabled={isDispersing || isStamping}
                onClick={canDisperse ? onRequestDisperse : onRequestStamp}
                className="min-h-12 w-full rounded-2xl text-sm font-semibold shadow-lg gap-2 cursor-pointer"
              >
                {isDispersing || isStamping ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>
                      {isDispersing ? "Dispersando..." : "Timbrando..."}
                    </span>
                  </>
                ) : canDisperse ? (
                  <>
                    <Receipt aria-hidden="true" className="size-4" />
                    <span>Aprobar y dispersar</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck aria-hidden="true" className="size-4" />
                    <span>Timbrar recibos</span>
                  </>
                )}
              </Button>
            </div>
          )}
        </>
      )}

      {/* Detalle del empleado a pantalla completa (oculta barra inferior) */}
      {detailEmployee && (
        <div className="fixed inset-0 z-[60] bg-background flex flex-col">
          <header className="shrink-0 flex min-h-14 items-center gap-1 px-4 pt-[env(safe-area-inset-top,0px)] bg-background">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setDetailEmployee(null)}
              aria-label="Regresar a nómina"
              className="-ml-2 size-12 shrink-0 rounded-full text-foreground active:bg-muted cursor-pointer"
            >
              <ArrowLeft aria-hidden="true" className="size-5" />
            </Button>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold leading-5 text-foreground truncate">
                {detailEmployee.employeeName}
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                {detailEmployee.jobTitle} · {detailEmployee.daysWorked} días
              </p>
            </div>
          </header>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-2 pb-6 space-y-4">
            <div className="rounded-2xl border border-border bg-card p-4">
              <span className="text-xs font-medium text-muted-foreground block">
                Neto a recibir
              </span>
              <span className="text-2xl font-bold text-foreground tabular-nums">
                {formatMXN(detailEmployee.netPayEstimated)} MXN
              </span>
            </div>

            <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
              <div className="px-4 py-2.5 text-xs font-medium text-muted-foreground bg-muted/30">
                Percepciones ({formatMXN(detailEmployee.totalPerceptions)})
              </div>
              <div className="px-4 py-3 flex justify-between text-sm">
                <span>Sueldo del periodo</span>
                <span className="font-medium tabular-nums">
                  {formatMXN(detailEmployee.baseSalaryPeriod)}
                </span>
              </div>
              {detailEmployee.overtimePay > 0 && (
                <div className="px-4 py-3 flex justify-between text-sm">
                  <span>Horas extra ({detailEmployee.overtimeHours} h)</span>
                  <span className="font-medium tabular-nums">
                    {formatMXN(detailEmployee.overtimePay)}
                  </span>
                </div>
              )}
              {detailEmployee.punctualityBonus +
                detailEmployee.attendanceBonus +
                detailEmployee.performanceBonus >
                0 && (
                <div className="px-4 py-3 flex justify-between text-sm">
                  <span>Bonos</span>
                  <span className="font-medium tabular-nums">
                    {formatMXN(
                      detailEmployee.punctualityBonus +
                        detailEmployee.attendanceBonus +
                        detailEmployee.performanceBonus
                    )}
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
              <div className="px-4 py-2.5 text-xs font-medium text-muted-foreground bg-muted/30">
                Deducciones ({formatMXN(detailEmployee.totalDeductions)})
              </div>
              <div className="px-4 py-3 flex justify-between text-sm">
                <span>ISR</span>
                <span className="font-medium tabular-nums">
                  {formatMXN(detailEmployee.isrEstimated)}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between text-sm">
                <span>IMSS</span>
                <span className="font-medium tabular-nums">
                  {formatMXN(detailEmployee.imssDeduction)}
                </span>
              </div>
              {detailEmployee.absenceDeductions > 0 && (
                <div className="px-4 py-3 flex justify-between text-sm">
                  <span>Faltas ({detailEmployee.unjustifiedAbsences})</span>
                  <span className="font-medium tabular-nums">
                    {formatMXN(detailEmployee.absenceDeductions)}
                  </span>
                </div>
              )}
              {(detailEmployee.infonavitDeduction ?? 0) > 0 && (
                <div className="px-4 py-3 flex justify-between text-sm">
                  <span>INFONAVIT</span>
                  <span className="font-medium tabular-nums">
                    {formatMXN(detailEmployee.infonavitDeduction ?? 0)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0 border-t border-border bg-background px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
            <Button
              type="button"
              onClick={() => {
                const target = detailEmployee;
                setDetailEmployee(null);
                onOpenSlip(target);
              }}
              className="min-h-12 w-full rounded-xl text-sm font-semibold gap-2 cursor-pointer"
            >
              <Printer aria-hidden="true" className="size-4" />
              <span>Ver recibo PDF</span>
            </Button>
          </div>
        </div>
      )}

      {/* Panel inferior: Selector de periodo + filtros Periodicidad y Año */}
      <Sheet open={isPeriodSheetOpen} onOpenChange={setIsPeriodSheetOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-2xl max-h-[82vh] flex flex-col pb-[calc(1rem+env(safe-area-inset-bottom,0px))]"
        >
          <SheetHeader className="px-5 pt-5 pb-3 shrink-0">
            <SheetTitle>Periodo de nómina</SheetTitle>
          </SheetHeader>

          <div className="px-5 pb-3 grid grid-cols-2 gap-2 shrink-0">
            <Select
              value={selectedPeriodicity}
              onValueChange={(val) => onSelectPeriodicity(val)}
            >
              <SelectTrigger
                aria-label="Filtrar por periodicidad"
                className="h-11 data-[size=default]:h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
              >
                <SelectValue>
                  {PERIODICITY_LABELS[selectedPeriodicity] ?? "Todas"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="quincenal">Quincenal</SelectItem>
                <SelectItem value="semanal">Semanal</SelectItem>
                <SelectItem value="catorcenal">Catorcenal</SelectItem>
                <SelectItem value="mensual">Mensual</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={selectedYear}
              onValueChange={(val) => onSelectYear(val)}
            >
              <SelectTrigger
                aria-label="Filtrar por año"
                className="h-11 data-[size=default]:h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal tabular-nums"
              >
                <SelectValue>
                  {selectedYear === "all" ? "Año" : selectedYear}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {(availableYears.length > 0
                  ? availableYears
                  : [startDate.slice(0, 4)]
                ).map((yr) => (
                  <SelectItem key={yr} value={yr}>
                    {yr}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex-1 overflow-y-auto px-5 pb-2 space-y-1.5">
            {periodOptions.map((opt) => {
              const active = opt.id === activePeriodOptionId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setIsPeriodSheetOpen(false);
                    onSelectPeriod(opt.id);
                  }}
                  className={cn(
                    "w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer",
                    active
                      ? "border-primary bg-primary/5 text-foreground font-semibold"
                      : "border-border bg-card text-foreground active:bg-muted"
                  )}
                >
                  <span className="text-sm truncate">{opt.periodName}</span>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {PERIODICITY_LABELS[opt.periodType ?? "quincenal"] ??
                      "Quincenal"}
                  </span>
                </button>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>

      {/* Panel inferior: Menú ⋯ (Recibos PDF, Layout bancario, Timbrado) */}
      <Sheet open={isActionsSheetOpen} onOpenChange={setIsActionsSheetOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-2xl pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]"
        >
          <SheetHeader className="px-5 pt-5 pb-2">
            <SheetTitle>Acciones de nómina</SheetTitle>
          </SheetHeader>

          <div className="px-4 space-y-3">
            {!hasEmployees ? (
              <p className="px-1 py-3 text-sm text-muted-foreground">
                Registra empleados para generar recibos, layouts bancarios o
                timbrar este periodo.
              </p>
            ) : (
              <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setIsActionsSheetOpen(false);
                    onPrintReceipts();
                  }}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center gap-3 text-left active:bg-muted cursor-pointer"
                >
                  <Printer
                    aria-hidden="true"
                    className="size-5 text-muted-foreground shrink-0"
                  />
                  <span className="text-sm font-medium text-foreground">
                    Recibos PDF
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsActionsSheetOpen(false);
                    onDownloadLayout("csv_universal");
                  }}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center gap-3 text-left active:bg-muted cursor-pointer"
                >
                  <FileSpreadsheet
                    aria-hidden="true"
                    className="size-5 text-muted-foreground shrink-0"
                  />
                  <span className="text-sm font-medium text-foreground">
                    Layout bancario CSV
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsActionsSheetOpen(false);
                    onDownloadLayout("bbva");
                  }}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center gap-3 text-left active:bg-muted cursor-pointer"
                >
                  <Building2
                    aria-hidden="true"
                    className="size-5 text-muted-foreground shrink-0"
                  />
                  <span className="text-sm font-medium text-foreground">
                    Layout BBVA (.TXT)
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsActionsSheetOpen(false);
                    onDownloadLayout("stp");
                  }}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center gap-3 text-left active:bg-muted cursor-pointer"
                >
                  <Layers
                    aria-hidden="true"
                    className="size-5 text-muted-foreground shrink-0"
                  />
                  <span className="text-sm font-medium text-foreground">
                    Layout STP SPEI (.CSV)
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!canStamp}
                  onClick={() => {
                    setIsActionsSheetOpen(false);
                    onRequestStamp();
                  }}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center gap-3 text-left active:bg-muted disabled:opacity-45 cursor-pointer"
                >
                  <ShieldCheck
                    aria-hidden="true"
                    className="size-5 text-muted-foreground shrink-0"
                  />
                  <span className="text-sm font-medium text-foreground">
                    Timbrar CFDI 4.0
                  </span>
                </button>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
