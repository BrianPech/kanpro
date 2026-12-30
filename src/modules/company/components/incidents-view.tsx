"use client";

import React, { useState } from "react";
import {
  Search,
  Plus,
  AlertTriangle,
  Award,
  Eye,
  Paperclip,
  CheckCircle2,
  Trash2,
  Download,
  Clock,
  X,
  RotateCcw,
} from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { downloadSafeCsv } from "../utils/csv-sanitizer";
import { LaborIncident } from "../types/incidents";
import { NewIncidentModal, EmployeeRosterOption } from "./incidents/new-incident-modal";
import { IncidentEvidenceModal } from "./incidents/incident-evidence-modal";
import { MobileIncidentsView } from "./incidents/mobile-incidents-view";
import { updateIncidentStatusAction, deleteIncidentAction } from "../actions/incidents";
import { CompanyStatusBadge } from "./shared/company-status-badge";
import { parseCompanyWorkRulesConfig } from "../strategies/company-policies.parser";
import { getResetPeriodKey } from "../strategies/punctuality-policy.engine";
import { calculateAbsenceDeduction } from "../utils/payroll-calculator";
import {
  evaluatePeriodBonuses,
  type SingleBonusEvaluation,
} from "../strategies/payroll-period-bonuses.engine";
import { getMexicoDateISO } from "@/lib/formatters";
import type { CompanyMemberRole } from "../schemas/tenant.schema";

interface IncidentsViewProps {
  initialIncidents?: LaborIncident[];
  employees?: EmployeeRosterOption[];
  kpis?: {
    pendingIncidentsCount?: number;
    criticalIncidentsCount?: number;
  };
  payrollImpactConfig?: unknown;
  userRole?: CompanyMemberRole;
  managedDepartments?: string[];
}

export function IncidentsView({
  initialIncidents = [],
  employees = [],
  kpis,
  payrollImpactConfig,
  userRole,
  managedDepartments = [],
}: IncidentsViewProps) {
  const isAreaLeader = userRole === "area_leader";
  const [incidents, setIncidents] = useState<LaborIncident[]>(initialIncidents);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [selectedIncident, setSelectedIncident] = useState<LaborIncident | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const filteredIncidents = incidents.filter((item) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      item.employeeName.toLowerCase().includes(query) ||
      item.title.toLowerCase().includes(query) ||
      item.department.toLowerCase().includes(query) ||
      item.categoryLabel.toLowerCase().includes(query);

    const matchesStatus =
      statusFilter === "all" || statusFilter === "impacto"
        ? true
        : item.status === statusFilter;
    const matchesCategory = categoryFilter === "all" ? true : item.category === categoryFilter;

    return matchesSearch && matchesStatus && matchesCategory;
  });

  const handleResolve = async (id: string, newStatus: "aprobado" | "rechazado" | "resuelto") => {
    const prevIncidents = [...incidents];
    // Optimistic update
    setIncidents((prev) =>
      prev.map((i) => (i.id === id ? { ...i, status: newStatus } : i))
    );

    try {
      const res = await updateIncidentStatusAction({
        incidentId: id,
        status: newStatus,
      });

      if (!res.success) {
        setIncidents(prevIncidents);
        toast.error("Error al actualizar la incidencia", {
          description: res.error || "No se pudo guardar la resolución.",
        });
        return;
      }

      toast.success("Estatus de la incidencia actualizado", {
        description: `La resolución ha sido guardada en la base de datos.`,
      });
    } catch (err: unknown) {
      setIncidents(prevIncidents);
      toast.error("Error de conexión", {
        description:
          err instanceof Error ? err.message : "No se pudo comunicar con el servidor.",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Deseas eliminar este registro de incidencia permanentemente?")) return;

    const prevIncidents = [...incidents];
    setIncidents((prev) => prev.filter((i) => i.id !== id));

    try {
      const res = await deleteIncidentAction(id);
      if (!res.success) {
        setIncidents(prevIncidents);
        toast.error("No se pudo eliminar la incidencia", {
          description: res.error,
        });
        return;
      }
      toast.success("Incidencia eliminada del expediente");
    } catch (err: unknown) {
      setIncidents(prevIncidents);
      toast.error("Error al eliminar", {
        description: err instanceof Error ? err.message : "Error inesperado.",
      });
    }
  };

  const handleIncidentCreated = (newInc: LaborIncident) => {
    setIncidents((prev) => [newInc, ...prev]);
  };

  const handleExport = () => {
    if (incidents.length === 0) {
      toast.error("No hay incidencias registradas para exportar.");
      return;
    }

    setIsExporting(true);
    try {
      const headers = [
        "Empleado",
        "Puesto",
        "Departamento",
        "Categoría",
        "Título",
        "Descripción",
        "Fecha",
        "Severidad",
        "Supervisor",
        "Estatus",
      ];

      const rows = incidents.map((i) => [
        i.employeeName || "",
        i.jobTitle || "",
        i.department || "",
        i.categoryLabel || "",
        i.title || "",
        i.description || "",
        i.incidentDate || "",
        i.severity || "",
        i.responsibleSupervisor || "",
        i.status || "",
      ]);

      downloadSafeCsv(
        `bitacora_incidencias_${new Date().toISOString().split("T")[0]}.csv`,
        headers,
        rows
      );

      toast.success("Bitácora de Incidencias descargada", {
        description: `Exportados ${incidents.length} registros en formato CSV.`,
      });
    } catch {
      toast.error("Error al exportar los datos.");
    } finally {
      setIsExporting(false);
    }
  };

  const pendingCount = incidents.filter((i) => i.status === "pendiente").length;
  const recognitionCount = incidents.filter((i) => i.category === "reconocimiento").length;
  const criticalCount = incidents.filter(
    (i) =>
      i.severity === "alta" ||
      i.severity === "critica" ||
      i.category === "falta_injustificada" ||
      i.category === "incumplimiento"
  ).length;

  const workRules = React.useMemo(
    () => parseCompanyWorkRulesConfig(payrollImpactConfig),
    [payrollImpactConfig]
  );
  const currentPeriodKey = React.useMemo(
    () => getResetPeriodKey(getMexicoDateISO(), workRules.resetPeriod),
    [workRules.resetPeriod]
  );

  const salaryByEmployeeId = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const emp of employees) {
      const salary = emp.baseSalaryMonthly !== null && emp.baseSalaryMonthly !== undefined
        ? Number(emp.baseSalaryMonthly)
        : 0;
      if (salary > 0) {
        map.set(emp.id, salary);
      }
    }
    return map;
  }, [employees]);

  const payrollImpactRows = React.useMemo(() => {
    const byEmp = new Map<
      string,
      {
        employeeName: string;
        delaysCount: number;
        absencesCount: number;
        pendingClarifications: number;
        imssCount: number;
        eligibleForBonuses: Array<{
          category: LaborIncident["category"];
          status: string;
          incident_date: string;
        }>;
      }
    >();

    for (const inc of incidents) {
      if (inc.status === "rechazado") continue;
      const inResetPeriod =
        getResetPeriodKey(inc.incidentDate, workRules.resetPeriod) === currentPeriodKey;
      const entry = byEmp.get(inc.employeeId) ?? {
        employeeName: inc.employeeName,
        delaysCount: 0,
        absencesCount: 0,
        pendingClarifications: 0,
        imssCount: 0,
        eligibleForBonuses: [],
      };
      entry.eligibleForBonuses.push({
        category: inc.category,
        status: inc.status,
        incident_date: inc.incidentDate,
      });
      if (inResetPeriod) {
        if (inc.status === "por_aclarar") {
          entry.pendingClarifications += 1;
        } else if (inc.category === "retardo" && inc.status === "aprobado") {
          entry.delaysCount += 1;
        } else if (inc.category === "falta_injustificada" && inc.status === "aprobado") {
          entry.absencesCount += 1;
        } else if (inc.category === "incapacidad") {
          entry.imssCount += 1;
        }
      }
      byEmp.set(inc.employeeId, entry);
    }

    const formatBonusEffect = (label: string, bonus: SingleBonusEvaluation): string | null => {
      if (!bonus.enabled || bonus.status === "disabled" || bonus.baseAmount <= 0) {
        return null;
      }
      if (bonus.status === "cancelled_full") {
        return `${label}: cancelado (-$${bonus.baseAmount.toLocaleString("es-MX")} MXN)`;
      }
      if (bonus.status === "cancelled_partial") {
        const lostAmount = Math.max(0, bonus.baseAmount - bonus.finalAmount);
        return `${label}: parcial -${bonus.reductionPercentage}% (-$${lostAmount.toLocaleString("es-MX")} MXN)`;
      }
      return `${label}: íntegro ($${bonus.finalAmount.toLocaleString("es-MX")} MXN)`;
    };

    const todayISO = getMexicoDateISO();

    return Array.from(byEmp.entries()).map(([employeeId, row]) => {
      const delayAbsenceEquivalents =
        Math.floor(row.delaysCount / workRules.delaysPerAbsence) * workRules.delayDeductionDays;
      const totalAbsenceEquivalents = row.absencesCount + delayAbsenceEquivalents;
      const knownSalary = salaryByEmployeeId.get(employeeId);
      const usesSalaryEstimateFallback = knownSalary === undefined;
      const monthlySalaryForCalc = knownSalary ?? 15000;
      const estimatedDeductionMxn = calculateAbsenceDeduction(
        monthlySalaryForCalc,
        totalAbsenceEquivalents,
        workRules.seventhDayMode
      );
      const bonusEval = evaluatePeriodBonuses({
        incidents: row.eligibleForBonuses,
        attendance: [],
        monthlySalary: monthlySalaryForCalc,
        config: payrollImpactConfig ?? workRules,
        refDateISO: todayISO,
      });
      const bonusImpactNotes = [
        formatBonusEffect("Bono puntualidad", bonusEval.punctualityBonus),
        formatBonusEffect("Bono asistencia", bonusEval.attendanceBonus),
      ].filter((note): note is string => note !== null);

      const hasBonusImpact =
        bonusEval.punctualityBonus.status === "cancelled_full" ||
        bonusEval.punctualityBonus.status === "cancelled_partial" ||
        bonusEval.attendanceBonus.status === "cancelled_full" ||
        bonusEval.attendanceBonus.status === "cancelled_partial";

      const statusLabel =
        row.pendingClarifications > 0
          ? "Por aclarar"
          : totalAbsenceEquivalents > 0 || hasBonusImpact
            ? "Impacta nómina"
            : row.imssCount > 0
              ? "IMSS (sin falta)"
              : "En rango";
      return {
        employeeId,
        ...row,
        delayAbsenceEquivalents,
        totalAbsenceEquivalents,
        estimatedDeductionMxn,
        usesSalaryEstimateFallback,
        bonusImpactNotes,
        deferredToNextPeriodCount: bonusEval.deferredToNextPeriodCount,
        hasBonusImpact,
        statusLabel,
      };
    });
  }, [incidents, salaryByEmployeeId, workRules, payrollImpactConfig, currentPeriodKey]);

  const approvedCount = incidents.filter((i) => i.status === "aprobado").length;
  const resolvedCount = incidents.filter((i) => i.status === "resuelto").length;
  const rejectedCount = incidents.filter((i) => i.status === "rechazado").length;

  const isFiltered = searchQuery.trim().length > 0 || categoryFilter !== "all";
  const handleClearFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
  };

  const tabTotal =
    statusFilter === "pendiente"
      ? pendingCount
      : statusFilter === "aprobado"
        ? approvedCount
        : statusFilter === "resuelto"
          ? resolvedCount
          : statusFilter === "rechazado"
            ? rejectedCount
            : statusFilter === "impacto"
              ? payrollImpactRows.length
              : incidents.length;

  const kpiCards = [
    {
      label: "Por resolver",
      value: pendingCount,
      subtitle: "Requieren dictamen de RH",
      icon: Clock,
    },
    {
      label: "Severidad alta",
      value: criticalCount,
      subtitle: "Faltas o actas administrativas",
      icon: AlertTriangle,
    },
    {
      label: "Reconocimientos",
      value: recognitionCount,
      subtitle: "Méritos otorgados",
      icon: Award,
    },
  ];

  return (
    <div className="w-full font-sans">
      <MobileIncidentsView
        incidents={incidents}
        filteredIncidents={filteredIncidents}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        categoryFilter={categoryFilter}
        setCategoryFilter={setCategoryFilter}
        pendingCount={pendingCount}
        approvedCount={approvedCount}
        resolvedCount={resolvedCount}
        rejectedCount={rejectedCount}
        criticalCount={criticalCount}
        recognitionCount={recognitionCount}
        isAreaLeader={isAreaLeader}
        onOpenNew={() => setIsNewModalOpen(true)}
        onOpenEvidenceModal={setSelectedIncident}
        onResolve={handleResolve}
        onExport={handleExport}
      />

      <div className="hidden md:flex flex-col gap-6 w-full pb-12">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] font-semibold leading-[40px] tracking-tight text-foreground">
            Incidencias
          </h1>
          <p className="text-[14px] font-normal leading-[20px] text-muted-foreground">
            Registro de faltas, retardos, incapacidades IMSS, actas administrativas y reconocimientos.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={handleExport}
            disabled={isExporting}
            className="rounded-lg"
          >
            <Download
              aria-hidden="true"
              className="size-4 text-muted-foreground"
            />
            <span>{isExporting ? "Exportando..." : "Exportar CSV"}</span>
          </Button>

          <Button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="rounded-lg"
          >
            <Plus aria-hidden="true" className="size-4" />
            <span>Registrar incidencia</span>
          </Button>
        </div>
      </div>

      {/* 2. Compact KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-card border border-border rounded-xl px-4 py-3 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground truncate">
                  {card.label}
                </span>
                <Icon
                  aria-hidden="true"
                  className="size-4 text-muted-foreground shrink-0"
                />
              </div>
              <span className="text-2xl font-bold leading-tight tracking-tight text-foreground tabular-nums">
                {card.value}
              </span>
              <span className="text-xs font-medium leading-tight text-muted-foreground truncate">
                {card.subtitle}
              </span>
            </div>
          );
        })}
      </div>

      {/* 3. Unified Tabs + filters + clean table (no outer card) */}
      <div className="flex flex-col gap-3">
        <Tabs
          value={statusFilter}
          onValueChange={(val) => {
            if (typeof val === "string") setStatusFilter(val);
          }}
        >
          <TabsList
            variant="line"
            className="w-full justify-start border-b border-border rounded-none p-0 h-auto gap-5 flex-wrap"
          >
            {[
              { key: "all", label: "Todas", count: incidents.length },
              { key: "pendiente", label: "Pendientes", count: pendingCount },
              { key: "aprobado", label: "Aprobadas", count: approvedCount },
              { key: "resuelto", label: "Resueltas", count: resolvedCount },
              { key: "rechazado", label: "Rechazadas", count: rejectedCount },
              {
                key: "impacto",
                label: "Impacto en nómina",
                count: payrollImpactRows.length,
              },
            ].map((tab) => (
              <TabsTrigger
                key={tab.key}
                value={tab.key}
                className="flex-none rounded-none px-1 pb-2.5 pt-1 text-sm gap-2 cursor-pointer"
              >
                <span>{tab.label}</span>
                <span className="inline-flex items-center justify-center rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                  {tab.count}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {statusFilter !== "impacto" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
              />
              <input
                type="text"
                aria-label="Buscar incidencias"
                placeholder="Buscar empleado o incidencia..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <Select
              value={categoryFilter}
              onValueChange={(val) => setCategoryFilter(val || "all")}
            >
              <SelectTrigger
                aria-label="Filtrar por categoría"
                className="h-9 w-full sm:w-48 rounded-lg border border-input bg-background px-3 text-sm font-normal text-foreground"
              >
                <SelectValue placeholder="Categoría">
                  {({
                    all: "Categoría: Todas",
                    falta_injustificada: "Falta injustificada",
                    retardo: "Retardo",
                    accidente: "Accidente de trabajo",
                    incapacidad: "Incapacidad médica",
                    queja: "Queja / Conducta",
                    permiso: "Permiso especial",
                    suspension: "Suspensión",
                    incumplimiento: "Acta administrativa",
                    reconocimiento: "Reconocimiento",
                    otro: "Otra incidencia",
                  } as Record<string, string>)[categoryFilter] || categoryFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-sm cursor-pointer">
                  Todas las categorías
                </SelectItem>
                <SelectItem value="falta_injustificada" className="text-sm cursor-pointer">
                  Falta injustificada
                </SelectItem>
                <SelectItem value="retardo" className="text-sm cursor-pointer">
                  Retardo
                </SelectItem>
                <SelectItem value="accidente" className="text-sm cursor-pointer">
                  Accidente de trabajo
                </SelectItem>
                <SelectItem value="incapacidad" className="text-sm cursor-pointer">
                  Incapacidad médica
                </SelectItem>
                <SelectItem value="queja" className="text-sm cursor-pointer">
                  Queja / Conducta
                </SelectItem>
                <SelectItem value="permiso" className="text-sm cursor-pointer">
                  Permiso especial
                </SelectItem>
                <SelectItem value="suspension" className="text-sm cursor-pointer">
                  Suspensión
                </SelectItem>
                <SelectItem value="incumplimiento" className="text-sm cursor-pointer">
                  Acta administrativa
                </SelectItem>
                <SelectItem value="reconocimiento" className="text-sm cursor-pointer">
                  Reconocimiento
                </SelectItem>
                <SelectItem value="otro" className="text-sm cursor-pointer">
                  Otra incidencia
                </SelectItem>
              </SelectContent>
            </Select>

            {isFiltered && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
                className="h-9 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground gap-1.5 cursor-pointer shrink-0"
              >
                <RotateCcw aria-hidden="true" className="size-3.5" />
                <span>Limpiar</span>
              </Button>
            )}

            <span className="ml-auto text-xs font-medium text-muted-foreground tabular-nums whitespace-nowrap">
              Mostrando {filteredIncidents.length} de {tabTotal}
            </span>
          </div>
        )}

        {/* Impacto en nómina (mantenido en DOM para accesibilidad y SSR) */}
        <div
          className={
            statusFilter === "impacto" ? "space-y-3 pt-1" : "hidden"
          }
        >
          <p className="text-xs text-muted-foreground">
            Regla activa: {workRules.delaysPerAbsence} retardos ={" "}
            {workRules.delayDeductionDays} día(s) · reinicio{" "}
            {workRules.resetPeriod} · 7° día {workRules.seventhDayMode}
          </p>

          {payrollImpactRows.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-1">
              <p className="text-sm font-medium text-foreground">
                Sin impacto en nómina
              </p>
              <p className="text-xs text-muted-foreground">
                No hay retardos acumulados ni faltas equivalentes en el periodo vigente.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {payrollImpactRows.map((row) => (
                <div
                  key={row.employeeId}
                  className="p-3.5 rounded-xl border border-border bg-card flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium text-foreground truncate">
                      {row.employeeName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {row.delaysCount} retardo(s) → {row.totalAbsenceEquivalents} falta(s) equiv.
                    </p>
                    <p className="text-xs font-medium text-foreground tabular-nums">
                      {row.totalAbsenceEquivalents > 0
                        ? `Descuento est.: -$${row.estimatedDeductionMxn.toLocaleString("es-MX")} MXN${row.usesSalaryEstimateFallback ? " (base est.)" : ""}`
                        : "Descuento est.: $0 MXN"}
                    </p>
                    {row.bonusImpactNotes.length > 0 && (
                      <p className="text-xs text-warning-foreground">
                        {row.bonusImpactNotes.join(" · ")}
                      </p>
                    )}
                    {row.deferredToNextPeriodCount > 0 && (
                      <p className="text-[11px] text-muted-foreground">
                        {row.deferredToNextPeriodCount} incidencia(s) pasan al siguiente periodo por corte
                      </p>
                    )}
                  </div>
                  <Badge
                    variant={
                      row.totalAbsenceEquivalents > 0 || row.hasBonusImpact
                        ? "destructive"
                        : "outline"
                    }
                    className="text-[11px] shrink-0"
                  >
                    {row.statusLabel}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tabla limpia de incidencias */}
        {statusFilter !== "impacto" && (filteredIncidents.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-3">
            <div className="size-10 rounded-lg bg-muted text-muted-foreground flex items-center justify-center mx-auto">
              <CheckCircle2 aria-hidden="true" className="size-5" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <p className="text-sm font-semibold text-foreground">
                Sin incidencias registradas
              </p>
              <p className="text-xs text-muted-foreground">
                {isFiltered
                  ? "No hay incidencias que coincidan con los filtros aplicados."
                  : "Aún no se han registrado incidencias o reconocimientos."}
              </p>
            </div>
            {!isFiltered && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsNewModalOpen(true)}
                className="rounded-lg"
              >
                <Plus aria-hidden="true" className="size-3.5" />
                <span>Registrar primera incidencia</span>
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full">
              <TableHeader className="bg-transparent border-b border-border">
                <TableRow className="hover:bg-transparent border-none">
                  <TableHead className="h-10 px-3 pl-1 text-xs font-medium text-muted-foreground">
                    Empleado
                  </TableHead>
                  <TableHead className="h-10 px-3 text-xs font-medium text-muted-foreground">
                    Incidencia
                  </TableHead>
                  <TableHead className="h-10 px-3 text-xs font-medium text-muted-foreground">
                    Fecha
                  </TableHead>
                  <TableHead className="h-10 px-3 text-xs font-medium text-muted-foreground">
                    Estatus
                  </TableHead>
                  <TableHead className="h-10 px-3 pr-1 text-xs font-medium text-muted-foreground text-right">
                    Acciones
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-border/60">
                {filteredIncidents.map((inc) => (
                  <TableRow
                    key={inc.id}
                    className="border-border/60 hover:bg-muted/40 transition-colors"
                  >
                    <TableCell className="py-2.5 px-3 pl-1 align-middle">
                      <div className="flex items-center gap-2.5 min-w-[180px]">
                        <Avatar className="size-8 rounded-lg shrink-0 after:hidden">
                          <AvatarImage
                            src={inc.avatarUrl || ""}
                            alt=""
                            className="rounded-lg object-cover"
                          />
                          <AvatarFallback className="rounded-lg text-xs font-semibold bg-muted text-foreground">
                            {inc.employeeName.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="text-sm font-medium leading-tight text-foreground truncate">
                            {inc.employeeName}
                          </p>
                          <p className="text-xs leading-tight text-muted-foreground truncate mt-0.5">
                            {inc.jobTitle} · {inc.department}
                          </p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="py-2.5 px-3 align-middle max-w-[260px]">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium leading-tight text-foreground truncate">
                          {inc.title}
                        </p>
                        {inc.evidenceFileName && (
                          <Paperclip
                            aria-label="Con evidencia adjunta"
                            className="size-3.5 text-link shrink-0"
                          />
                        )}
                      </div>
                      <p className="text-xs leading-tight text-muted-foreground truncate mt-0.5">
                        {inc.categoryLabel} · Resp: {inc.responsibleSupervisor}
                      </p>
                    </TableCell>

                    <TableCell className="py-2.5 px-3 align-middle whitespace-nowrap">
                      <span className="text-sm text-foreground tabular-nums">
                        {inc.incidentDate}
                      </span>
                    </TableCell>

                    <TableCell className="py-2.5 px-3 align-middle whitespace-nowrap">
                      <CompanyStatusBadge
                        status={
                          inc.status === "aprobado" || inc.status === "resuelto"
                            ? "completed"
                            : inc.status === "pendiente"
                              ? "pending"
                              : "inactive"
                        }
                        label={
                          inc.status === "aprobado"
                            ? "Aprobado"
                            : inc.status === "resuelto"
                              ? "Resuelto"
                              : inc.status === "pendiente"
                                ? "Por resolver"
                                : "Rechazado"
                        }
                      />
                    </TableCell>

                    <TableCell className="py-2.5 px-3 pr-1 align-middle text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedIncident(inc)}
                          className="rounded-lg text-xs"
                        >
                          <Eye
                            aria-hidden="true"
                            className="size-3.5 text-muted-foreground"
                          />
                          <span>Ver ficha</span>
                        </Button>

                        {!isAreaLeader && (
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => handleDelete(inc.id)}
                            className="rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            aria-label={`Eliminar incidencia ${inc.title}`}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ))}
      </div>
      </div>

      {/* Modal 1: New Incident */}
      <NewIncidentModal
        isOpen={isNewModalOpen}
        onOpenChange={setIsNewModalOpen}
        onIncidentCreated={handleIncidentCreated}
        employees={employees}
      />

      {/* Modal 2: Evidence & Details */}
      <IncidentEvidenceModal
        isOpen={!!selectedIncident}
        onOpenChange={(open) => !open && setSelectedIncident(null)}
        incident={selectedIncident}
        onResolve={handleResolve}
        readOnly={isAreaLeader}
      />
    </div>
  );
}
