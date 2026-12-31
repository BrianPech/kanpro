"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Analytics01Icon,
  BankIcon,
  Calculator01Icon,
  GiftIcon,
  Invoice01Icon,
} from "@hugeicons/core-free-icons";
import {
  FileSpreadsheet,
  Building2,
  Receipt,
  Loader2,
  Layers,
  ShieldCheck,
  Printer,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Lock,
  ChevronLeft,
  ChevronRight,
  ListOrdered,
  Users,
  Eye,
} from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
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
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { PayrollSummaryData, WorkforceKPIs } from "../types/dashboard";
import {
  type CompanyPayrollFiscalInfo,
  type PayrollEmployeeItem,
  type PayrollPeriodOption,
  type PayrollPeriodSummary,
} from "../types/payroll";
import { openPrintablePayrollReceipts } from "../utils/payroll-receipt-exporter";
import { formatMXN, getFortnightPeriodInfo } from "../utils/payroll-calculator";
import type { FiscalParameterBundle } from "../repositories/fiscal-parameters.repository";
import { PayrollSlipModal } from "./payroll/payroll-slip-modal";
import {
  AdjustPayrollItemModal,
  type InfonavitAdjustmentPayload,
} from "./payroll/adjust-payroll-item-modal";
import { EmployeeFiscalModal } from "./payroll/employee-fiscal-modal";
import { PayrollPrenominaTab } from "./payroll/payroll-prenomina-tab";
import { PayrollConceptsTotalsTab } from "./payroll/payroll-concepts-totals-tab";
import { PayrollSpecialRunsTab } from "./payroll/payroll-special-runs-tab";
import { PayrollSettlementTab } from "./payroll/payroll-settlement-tab";
import { PayrollExportsTab } from "./payroll/payroll-exports-tab";
import { PayrollReportsComplianceTab } from "./payroll/payroll-reports-compliance-tab";
import { StampingProgressBanner } from "./payroll/stamping-progress-banner";
import type { PayrollStampingJobSnapshot } from "../services/payroll-stamping-job.service";
import {
  adjustEmployeeBonusesAction,
  cancelPayrollItemCfdiAction,
  disperseCompanyPayrollAction,
  stampPayrollItemAction,
  updateEmployeeInfonavitAction,
} from "../actions/payroll";
import {
  generateBankDispersalLayout,
  BankLayoutType,
} from "../utils/bank-layout-generator";
import { CompanyStatusBadge } from "./shared/company-status-badge";
import { AttentionBanner } from "./shared/attention-banner";
import { MobilePayrollView } from "./payroll/mobile-payroll-view";
import { CompanyPacOnboardingCard } from "./company-pac-onboarding-card";

interface PayrollViewProps {
  payrollSummary?: PayrollPeriodSummary;
  companyName?: string;
  companyFiscal?: CompanyPayrollFiscalInfo;
  kpis?: WorkforceKPIs;
  payroll?: PayrollSummaryData;
  fiscalBundle?: FiscalParameterBundle | null;
  fiscalBlockError?: {
    periodDate: string;
    missingParameters: string[];
  } | null;
  availablePeriods?: PayrollPeriodOption[];
  selectedPeriodId?: string;
  availableYears?: string[];
  selectedYear?: string;
  selectedPeriodicity?: string;
  pacLabel?: string;
}

export interface BatchBonusUpdateItem {
  employeeId: string;
  punctualityBonus: number;
  attendanceBonus: number;
  performanceBonus: number;
  overtimeHours: number;
  unjustifiedAbsences: number;
}

const PERIODICITY_LABELS: Record<string, string> = {
  all: "Todas",
  quincenal: "Quincenal",
  semanal: "Semanal",
  catorcenal: "Catorcenal",
  mensual: "Mensual",
};

type ConfirmActionType = "disperse" | "stamp" | null;

function resolveViewStatus(
  status?: PayrollPeriodSummary["status"],
  fallback?: PayrollSummaryData["status"]
): "borrador" | "calculada" | "pagada" | "timbrada" {
  if (status === "timbrada") return "timbrada";
  if (status === "dispersada" || status === "pagada") return "pagada";
  if (status === "borrador" || status === "calculada") return status;
  return fallback === "pagada" || fallback === "dispersada" ? "pagada" : "calculada";
}

function getPeriodStatusLabel(status: PayrollPeriodSummary["status"]): string {
  if (status === "timbrada") return "Timbrada";
  if (status === "pagada" || status === "dispersada") return "Dispersada";
  if (status === "borrador") return "Sin calcular";
  return "Por dispersar";
}

export function PayrollView({
  payrollSummary,
  companyName = "Mi Empresa",
  companyFiscal,
  payroll: fallbackPayroll,
  fiscalBundle = null,
  fiscalBlockError = null,
  availablePeriods = [],
  selectedPeriodId,
  availableYears = [],
  selectedYear = "all",
  selectedPeriodicity = "all",
  pacLabel = "PAC Sandbox",
}: PayrollViewProps) {
  const router = useRouter();
  const fallbackPeriod = useMemo(() => getFortnightPeriodInfo(), []);

  const periodName =
    payrollSummary?.periodName ||
    fallbackPayroll?.periodName ||
    fallbackPeriod.periodName;
  const startDate = payrollSummary?.startDate || fallbackPeriod.startDate;
  const endDate = payrollSummary?.endDate || fallbackPeriod.endDate;
  const payoutDate = payrollSummary?.payoutDate || endDate;
  const activePeriodType: "semanal" | "quincenal" | "mensual" =
    payrollSummary?.periodType === "semanal" || payrollSummary?.periodType === "mensual"
      ? payrollSummary.periodType
      : "quincenal";
  const fiscalVersion = payrollSummary?.fiscalParametersVersion;

  const [periodId, setPeriodId] = useState(payrollSummary?.periodId || "");
  const [employees, setEmployees] = useState<PayrollEmployeeItem[]>(
    payrollSummary?.employees || []
  );
  const [currentStatus, setCurrentStatus] = useState<
    "borrador" | "calculada" | "pagada" | "timbrada"
  >(resolveViewStatus(payrollSummary?.status, fallbackPayroll?.status));

  const [prevPayrollSummary, setPrevPayrollSummary] = useState(payrollSummary);
  const [prevFallbackStatus, setPrevFallbackStatus] = useState(fallbackPayroll?.status);
  if (payrollSummary !== prevPayrollSummary || fallbackPayroll?.status !== prevFallbackStatus) {
    setPrevPayrollSummary(payrollSummary);
    setPrevFallbackStatus(fallbackPayroll?.status);
    setPeriodId(payrollSummary?.periodId || "");
    setEmployees(payrollSummary?.employees || []);
    setCurrentStatus(resolveViewStatus(payrollSummary?.status, fallbackPayroll?.status));
  }

  const [isDispersing, setIsDispersing] = useState(false);
  const [isStamping, setIsStamping] = useState(false);
  const [stampingJob, setStampingJob] = useState<PayrollStampingJobSnapshot | null>(null);
  const cancelStampRef = React.useRef(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmActionType>(null);

  useEffect(() => {
    if (!periodId || periodId.startsWith("payroll-")) return;
    let active = true;
    fetch(`/api/company/payroll/${periodId}/stamp-batch`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { job?: PayrollStampingJobSnapshot | null } | null) => {
        if (!active || !payload?.job) return;
        if (payload.job.status === "running" || payload.job.status === "queued") {
          setStampingJob(payload.job);
        }
      })
      .catch(() => {
        // Ignorar errores transitorios de red al restaurar banner de progreso
      });
    return () => {
      active = false;
    };
  }, [periodId]);

  const [selectedSlipEmployee, setSelectedSlipEmployee] =
    useState<PayrollEmployeeItem | null>(null);
  const [selectedAdjustEmployee, setSelectedAdjustEmployee] =
    useState<PayrollEmployeeItem | null>(null);
  const [selectedFiscalEmployee, setSelectedFiscalEmployee] =
    useState<PayrollEmployeeItem | null>(null);
  const [activeEmployeeId, setActiveEmployeeId] = useState<string>(
    payrollSummary?.employees?.[0]?.employeeId || ""
  );

  const resolvedActiveEmployeeId =
    employees.length === 0
      ? ""
      : employees.some((e) => e.employeeId === activeEmployeeId)
        ? activeEmployeeId
        : employees[0].employeeId;

  const activeEmployeeIndex = employees.findIndex((e) => e.employeeId === resolvedActiveEmployeeId);
  const activeEmployee = activeEmployeeIndex >= 0 ? employees[activeEmployeeIndex] : employees[0] ?? null;
  const prevActiveEmployee = activeEmployeeIndex > 0 ? employees[activeEmployeeIndex - 1] : null;
  const nextActiveEmployee =
    activeEmployeeIndex >= 0 && activeEmployeeIndex < employees.length - 1
      ? employees[activeEmployeeIndex + 1]
      : null;

  const periodOptions = useMemo<PayrollPeriodOption[]>(() => {
    if (availablePeriods.length > 0) return availablePeriods;
    return [
      {
        id: periodId || `payroll-${startDate}`,
        periodName,
        startDate,
        endDate,
        status: currentStatus,
        isCurrent: true,
      },
    ];
  }, [availablePeriods, periodId, periodName, startDate, endDate, currentStatus]);

  const activePeriodOptionId =
    selectedPeriodId || periodId || periodOptions[0]?.id || "";
  const activePeriodIndex = periodOptions.findIndex((p) => p.id === activePeriodOptionId);
  const activePeriodOption = activePeriodIndex >= 0 ? periodOptions[activePeriodIndex] : periodOptions[0];
  // periodOptions viene ordenado descendente por start_date: +1 es anterior, -1 es siguiente
  const previousPeriodOption =
    activePeriodIndex >= 0 && activePeriodIndex < periodOptions.length - 1
      ? periodOptions[activePeriodIndex + 1]
      : null;
  const nextPeriodOption =
    activePeriodIndex > 0 ? periodOptions[activePeriodIndex - 1] : null;

  const umaDiaria = fiscalBundle?.uma_diaria?.value.diaria ?? 117.31;
  const salarioMinimoGeneral = fiscalBundle?.salario_minimo_general?.value.general ?? 315.04;

  const totals = useMemo(() => {
    let gross = 0;
    let deductions = 0;
    let net = 0;
    let withoutBank = 0;
    let zeroSalary = 0;

    for (const emp of employees) {
      gross += emp.totalPerceptions;
      deductions += emp.totalDeductions;
      net += emp.netPayEstimated;
      if (!emp.bankAccount?.clabe || !/^\d{18}$/.test(emp.bankAccount.clabe.trim())) {
        withoutBank += 1;
      }
      if (emp.baseSalaryPeriod <= 0) {
        zeroSalary += 1;
      }
    }

    return { gross, deductions, net, withoutBank, zeroSalary };
  }, [employees]);

  const isLocked = currentStatus === "pagada" || currentStatus === "timbrada";
  const canDisperse = !isLocked && employees.length > 0 && !fiscalBlockError;
  const canStamp = currentStatus === "pagada" && employees.length > 0 && !fiscalBlockError;

  const statusBadgeProps =
    employees.length === 0 && !isLocked
      ? { status: "neutral" as const, label: "Sin calcular", icon: Clock }
      : currentStatus === "timbrada"
        ? { status: "success" as const, label: "Timbrada SAT 4.0", icon: ShieldCheck }
        : currentStatus === "pagada"
          ? { status: "success" as const, label: "Dispersada", icon: CheckCircle2 }
          : currentStatus === "borrador"
            ? { status: "neutral" as const, label: "Sin calcular", icon: Clock }
            : { status: "warning" as const, label: "Por Dispersar", icon: Clock };

  const navigateWithFilters = (next: {
    periodId?: string;
    year?: string;
    periodicity?: string;
  }) => {
    const params = new URLSearchParams();
    const y = next.year ?? selectedYear;
    const p = next.periodicity ?? selectedPeriodicity;
    if (next.periodId) params.set("periodId", next.periodId);
    if (y && y !== "all") params.set("year", y);
    if (p && p !== "all") params.set("periodicity", p);
    const qs = params.toString();
    router.push(qs ? `/dashboard/company/payroll?${qs}` : "/dashboard/company/payroll");
  };

  const handleSelectPeriod = (nextPeriodId: string | null) => {
    if (!nextPeriodId || nextPeriodId === activePeriodOptionId) return;
    navigateWithFilters({ periodId: nextPeriodId });
  };

  const handleSelectYear = (nextYear: string | null) => {
    if (!nextYear || nextYear === selectedYear) return;
    navigateWithFilters({ year: nextYear, periodId: undefined });
  };

  const handleSelectPeriodicity = (nextPeriodicity: string | null) => {
    if (!nextPeriodicity || nextPeriodicity === selectedPeriodicity) return;
    navigateWithFilters({ periodicity: nextPeriodicity, periodId: undefined });
  };

  const handleBatchAdjustBonuses = async (
    updates: BatchBonusUpdateItem[]
  ): Promise<boolean> => {
    if (isLocked) {
      toast.error("Periodo cerrado", {
        description: "No es posible afectar una nómina dispersada o timbrada.",
      });
      return false;
    }
    if (updates.length === 0) return true;

    try {
      const results: Array<{ success: boolean; error?: string }> = [];
      const CHUNK_SIZE = 10;
      for (let i = 0; i < updates.length; i += CHUNK_SIZE) {
        const chunk = updates.slice(i, i + CHUNK_SIZE);
        const chunkResults = await Promise.all(
          chunk.map((item) =>
            adjustEmployeeBonusesAction({
              employeeId: item.employeeId,
              punctualityBonus: item.punctualityBonus,
              attendanceBonus: item.attendanceBonus,
              performanceBonus: item.performanceBonus,
              overtimeHours: item.overtimeHours,
              unjustifiedAbsences: item.unjustifiedAbsences,
              startDate,
              endDate,
              periodType: activePeriodType,
            })
          )
        );
        results.push(...chunkResults);
      }

      const failed = results.filter((r) => !r.success);
      if (failed.length > 0) {
        toast.error(`Falló la actualización en ${failed.length} colaborador(es)`, {
          description: failed[0]?.error || "Revisa los montos e intenta nuevamente.",
        });
        return false;
      }

      toast.success(`Se afectaron ${updates.length} colaborador(es)`, {
        description: "ISR, subsidio al empleo e IMSS recalculados en servidor.",
      });
      router.refresh();
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al guardar cambios en lote.";
      toast.error("Error al afectar nómina", { description: message });
      return false;
    }
  };

  const handleAdjustBonus = async (
    employeeId: string,
    punctuality: number,
    attendance: number,
    performance: number,
    infonavit?: InfonavitAdjustmentPayload
  ): Promise<boolean> => {
    if (isLocked) {
      toast.error("Periodo cerrado", {
        description: "No es posible modificar conceptos en una nómina dispersada o timbrada.",
      });
      return false;
    }

    try {
      const [bonusRes, infonavitRes] = await Promise.all([
        adjustEmployeeBonusesAction({
          employeeId,
          punctualityBonus: punctuality,
          attendanceBonus: attendance,
          performanceBonus: performance,
          startDate,
          endDate,
          periodType: activePeriodType,
        }),
        infonavit
          ? updateEmployeeInfonavitAction({
              employeeId,
              enabled: infonavit.enabled,
              creditNumber: infonavit.creditNumber || null,
              discountType: infonavit.enabled ? infonavit.discountType : null,
              discountValue: infonavit.enabled ? infonavit.discountValue : null,
            })
          : Promise.resolve({ success: true } as const),
      ]);

      if (!bonusRes.success) {
        toast.error("No se pudo guardar el ajuste de bonos", { description: bonusRes.error });
        return false;
      }

      if (!infonavitRes.success) {
        toast.error("No se pudo guardar el crédito INFONAVIT", {
          description: infonavitRes.error,
        });
        return false;
      }

      toast.success("Ajustes guardados en base de datos", {
        description: "ISR, subsidio al empleo, IMSS e INFONAVIT recalculados en servidor.",
      });
      router.refresh();
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al actualizar ajustes.";
      toast.error("Error al guardar ajustes", { description: message });
      return false;
    }
  };

  const handlePrintBatchReceipts = () => {
    if (employees.length === 0) {
      toast.error("No hay recibos de colaboradores para imprimir.");
      return;
    }

    try {
      openPrintablePayrollReceipts({
        employees,
        companyFiscal: companyFiscal ?? { legalName: companyName },
        periodName,
        startDate,
        endDate,
        periodType: payrollSummary?.periodType,
        periodNumber: payrollSummary?.periodNumber,
        receiptsPerPage: 2,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "No se pudo abrir la impresión masiva.";
      toast.error("Error al generar recibos PDF", { description: message });
    }
  };

  const handleDownloadLayout = (layoutType: BankLayoutType) => {
    if (employees.length === 0) {
      toast.error("No hay empleados para generar el layout bancario.");
      return;
    }

    try {
      const result = generateBankDispersalLayout(employees, periodName, layoutType);

      const blob = new Blob([result.content], { type: result.mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = result.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      const skippedMsg =
        result.skippedCount && result.skippedCount > 0
          ? ` (${result.skippedCount} excluido(s) por falta de CLABE válida)`
          : "";

      toast.success("Layout de Dispersión Bancaria Generado", {
        description: `Se descargó ${result.fileName} con ${result.includedCount ?? employees.length} registros${skippedMsg}.`,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al generar layout bancario.";
      toast.error("Imposible generar layout bancario", {
        description: message,
      });
    }
  };

  const requestDispersePayout = () => {
    if (employees.length === 0) {
      toast.error("No hay empleados para dispersar la nómina.");
      return;
    }
    setConfirmAction("disperse");
  };

  const requestStampPayroll = () => {
    if (employees.length === 0) {
      toast.error("No hay empleados en este periodo para timbrar.");
      return;
    }

    if (!periodId || periodId.startsWith("payroll-")) {
      toast.error("Dispersión requerida", {
        description:
          "Primero debes aprobar y dispersar la nómina antes de emitir los CFDI fiscales ante el SAT.",
      });
      return;
    }

    setConfirmAction("stamp");
  };

  const executeDispersePayout = async () => {
    setIsDispersing(true);
    try {
      const res = await disperseCompanyPayrollAction({
        periodName,
        startDate,
        endDate,
        payoutDate,
        periodType: activePeriodType,
      });

      if (!res.success) {
        toast.error("Error al procesar dispersión", { description: res.error });
        return;
      }

      const newPayrollId = res.payrollId || res.data?.payrollId;
      if (newPayrollId) {
        setPeriodId(newPayrollId);
      }
      setCurrentStatus("pagada");
      setConfirmAction(null);
      toast.success("Nómina dispersada y cerrada con éxito", {
        description: `Orden registrada por ${formatMXN(totals.net)} MXN para ${employees.length} colaboradores.`,
      });
      router.refresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al procesar la dispersión.";
      toast.error("Error al comunicar con el servidor", { description: message });
    } finally {
      setIsDispersing(false);
    }
  };

  const runStampingChunkLoop = async (initialJob: PayrollStampingJobSnapshot) => {
    cancelStampRef.current = false;
    setIsStamping(true);
    setStampingJob(initialJob);
    let current = initialJob;

    try {
      while (current.hasMore && !cancelStampRef.current) {
        const chunkRes = await fetch(`/api/company/payroll/${periodId}/stamp-batch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "next_chunk", jobId: current.id }),
        });
        const chunkPayload = (await chunkRes.json().catch(() => null)) as {
          job?: PayrollStampingJobSnapshot;
          error?: string;
        } | null;

        if (!chunkRes.ok || !chunkPayload?.job) {
          toast.error("Error procesando lote de timbrado", {
            description: chunkPayload?.error || `HTTP ${chunkRes.status}`,
          });
          break;
        }

        current = chunkPayload.job;
        setStampingJob(current);
      }

      if (cancelStampRef.current && current.hasMore) {
        const cancelRes = await fetch(`/api/company/payroll/${periodId}/stamp-batch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "cancel", jobId: current.id }),
        });
        const cancelPayload = (await cancelRes.json().catch(() => null)) as {
          job?: PayrollStampingJobSnapshot;
        } | null;
        if (cancelPayload?.job) {
          setStampingJob(cancelPayload.job);
        }
        toast.info("Timbrado masivo cancelado", {
          description: `Se conservaron ${current.stampedCount} recibo(s) ya timbrados.`,
        });
        router.refresh();
        return;
      }

      if (!current.hasMore) {
        if (current.failedCount > 0 && current.stampedCount === 0 && current.pendingCount === 0) {
          toast.error(`No se pudo timbrar ningún recibo (${current.failedCount} con error)`, {
            description: current.lastError ?? undefined,
          });
        } else if (current.failedCount > 0) {
          toast.warning(
            `Timbrado parcial: ${current.stampedCount} timbrados, ${current.pendingCount} en proceso, ${current.failedCount} con error`,
            { description: current.lastError ?? undefined }
          );
        } else if (current.pendingCount > 0) {
          toast.info(`Timbrado enviado a Facturapi (${current.pendingCount} en proceso)`, {
            description: `${current.stampedCount} timbrados de inmediato y ${current.pendingCount} pendientes de confirmación SAT.`,
          });
        } else {
          toast.success("Proceso de timbrado SAT 4.0 completado", {
            description: `Se certificaron ${current.stampedCount} recibo(s) de nómina.`,
          });
        }
        router.refresh();
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Error inesperado al conectar con el PAC.";
      toast.error("Error de timbrado fiscal", { description: message });
    } finally {
      setIsStamping(false);
    }
  };

  const executeStampPayroll = async () => {
    setIsStamping(true);
    try {
      const startRes = await fetch(`/api/company/payroll/${periodId}/stamp-batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", batchSize: 10 }),
      });
      const startPayload = (await startRes.json().catch(() => null)) as {
        job?: PayrollStampingJobSnapshot;
        error?: string;
      } | null;

      if (!startRes.ok || !startPayload?.job) {
        toast.error("Error al iniciar timbrado masivo con PAC", {
          description: startPayload?.error || `HTTP ${startRes.status}`,
        });
        setIsStamping(false);
        return;
      }

      setConfirmAction(null);
      await runStampingChunkLoop(startPayload.job);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Error inesperado al conectar con el PAC.";
      toast.error("Error de timbrado fiscal", { description: message });
      setIsStamping(false);
    }
  };

  const handleRetryStampItem = async (itemId: string): Promise<boolean> => {
    try {
      const res = await stampPayrollItemAction({ itemId });
      if (!res.success || !res.data) {
        toast.error("No se pudo re-timbrar el recibo", { description: res.error });
        return false;
      }
      if (!res.data.uuid) {
        toast.info("Recibo enviado a Facturapi (en proceso)", {
          description: "Facturapi está completando el timbrado ante el SAT.",
        });
      } else {
        toast.success("Recibo re-timbrado ante el SAT (CFDI 4.0)", {
          description: `Nuevo folio fiscal: ${res.data.uuid.slice(0, 12)}...`,
        });
      }
      router.refresh();
      return true;
    } catch (err: unknown) {
      toast.error("Error al re-timbrar recibo", {
        description: err instanceof Error ? err.message : "Intenta nuevamente.",
      });
      return false;
    }
  };

  const handleCancelItemCfdi = async (
    itemId: string,
    reason: "01" | "02" | "03" | "04",
    replacementUuid?: string
  ): Promise<boolean> => {
    try {
      const res = await cancelPayrollItemCfdiAction({
        itemId,
        reason,
        replacementUuid,
      });
      if (!res.success || !res.data) {
        toast.error("No se pudo cancelar el CFDI", { description: res.error });
        return false;
      }
      toast.success("CFDI cancelado ante el SAT", {
        description: `Acuse ${res.data.acuseFolio} · Motivo ${reason}.`,
      });
      router.refresh();
      return true;
    } catch (err: unknown) {
      toast.error("Error al cancelar CFDI", {
        description: err instanceof Error ? err.message : "Intenta nuevamente.",
      });
      return false;
    }
  };

  return (
    <div className="font-sans">
      {/* Vista móvil: consultar, revisar y aprobar */}
      <MobilePayrollView
        periodName={periodName}
        payoutDate={payoutDate}
        startDate={startDate}
        currentStatus={currentStatus}
        employees={employees}
        totals={totals}
        periodOptions={periodOptions}
        activePeriodOptionId={activePeriodOptionId}
        previousPeriodOption={previousPeriodOption}
        nextPeriodOption={nextPeriodOption}
        availableYears={availableYears}
        selectedYear={selectedYear}
        selectedPeriodicity={selectedPeriodicity}
        pacLabel={pacLabel}
        canDisperse={canDisperse}
        canStamp={canStamp}
        isDispersing={isDispersing}
        isStamping={isStamping}
        fiscalBlockError={fiscalBlockError}
        onSelectPeriod={handleSelectPeriod}
        onSelectYear={handleSelectYear}
        onSelectPeriodicity={handleSelectPeriodicity}
        onRequestDisperse={requestDispersePayout}
        onRequestStamp={requestStampPayroll}
        onDownloadLayout={handleDownloadLayout}
        onPrintReceipts={handlePrintBatchReceipts}
        onOpenSlip={setSelectedSlipEmployee}
      />

      {/* Vista escritorio (md+): captura masiva, tabs completos y herramientas */}
      <div className="hidden md:block space-y-6">
      {/* Header translúcido estilo Apple HIG: Clarity, Deference & Depth */}
      <header className="md:sticky md:top-0 z-30 -mx-1 px-1 py-3 backdrop-blur-md bg-background/80 border-b border-border/60">
        <div className="flex flex-col gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-heading text-2xl sm:text-[26px] font-semibold tracking-tight text-foreground">
                Nómina & Dispersión
              </h1>
              <CompanyStatusBadge
                status={fiscalBlockError ? "destructive" : statusBadgeProps.status}
                label={fiscalBlockError ? "Cálculo Bloqueado" : statusBadgeProps.label}
                icon={fiscalBlockError ? AlertTriangle : statusBadgeProps.icon}
              />
              {fiscalVersion && (
                <Badge
                  variant="outline"
                  className="text-[11px] font-medium text-muted-foreground font-mono border-border/60"
                >
                  {`UMA ${fiscalVersion.uma_diaria} · Sub ${fiscalVersion.subsidio_empleo_mensual}`}
                </Badge>
              )}
              <Badge variant="secondary" className="text-[11px] font-medium">
                {pacLabel}
              </Badge>
            </div>
          </div>

          {/* Barra de Contexto Operativo estilo Nominax (Periodo + Periodicidad + Año + Empleado Activo) */}
            <div className="rounded-xl border border-border/60 bg-muted/30 p-2 flex flex-col xl:flex-row xl:items-center justify-between gap-2">
              {/* Bloque izquierdo: Periodo ◄ ► + Periodicidad + Año */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-1.5 hidden sm:inline">
                  Periodo
                </span>
                <div className="flex items-center gap-1.5 w-full sm:w-auto">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    aria-label="Periodo anterior"
                    disabled={!previousPeriodOption}
                    onClick={() => previousPeriodOption && handleSelectPeriod(previousPeriodOption.id)}
                    className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 sm:size-8 rounded-lg border-border/60 bg-background shadow-none shrink-0"
                  >
                    <ChevronLeft className="size-4" />
                  </Button>

                  <Select value={activePeriodOptionId} onValueChange={handleSelectPeriod}>
                    <SelectTrigger
                      aria-label="Seleccionar periodo de nómina"
                      className="flex-1 min-w-0 overflow-hidden sm:flex-none sm:w-[250px] min-h-11 sm:min-h-8 sm:h-8 rounded-lg border-border/60 bg-background text-xs shadow-none"
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
                        <Calendar className="size-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate">
                          <SelectValue>
                            {activePeriodOption
                              ? `${activePeriodOption.periodName} · ${getPeriodStatusLabel(activePeriodOption.status)}`
                              : periodName}
                          </SelectValue>
                        </span>
                      </div>
                    </SelectTrigger>
                    <SelectContent align="start">
                      {periodOptions.map((opt) => (
                        <SelectItem key={opt.id} value={opt.id}>
                          <div className="flex items-center justify-between gap-3 w-full">
                            <span className="truncate">{opt.periodName}</span>
                            <span className="text-[11px] text-muted-foreground shrink-0">
                              {`${PERIODICITY_LABELS[opt.periodType ?? "quincenal"] ?? "Quincenal"} · ${getPeriodStatusLabel(opt.status)}`}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    aria-label="Periodo siguiente"
                    disabled={!nextPeriodOption}
                    onClick={() => nextPeriodOption && handleSelectPeriod(nextPeriodOption.id)}
                    className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 sm:size-8 rounded-lg border-border/60 bg-background shadow-none shrink-0"
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>

                <Select value={selectedPeriodicity} onValueChange={handleSelectPeriodicity}>
                  <SelectTrigger
                    aria-label="Filtrar por periodicidad"
                    className="w-[125px] min-h-11 sm:min-h-8 sm:h-8 rounded-lg border-border/60 bg-background text-xs shadow-none"
                  >
                    <SelectValue>{PERIODICITY_LABELS[selectedPeriodicity] ?? "Todas"}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas</SelectItem>
                    <SelectItem value="quincenal">Quincenal</SelectItem>
                    <SelectItem value="semanal">Semanal</SelectItem>
                    <SelectItem value="catorcenal">Catorcenal</SelectItem>
                    <SelectItem value="mensual">Mensual</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={selectedYear} onValueChange={handleSelectYear}>
                  <SelectTrigger
                    aria-label="Filtrar por año fiscal"
                    className="w-[92px] min-h-11 sm:min-h-8 sm:h-8 rounded-lg border-border/60 bg-background text-xs tabular-nums shadow-none"
                  >
                    <SelectValue>{selectedYear === "all" ? "Año" : selectedYear}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    {(availableYears.length > 0 ? availableYears : [startDate.slice(0, 4)]).map(
                      (yr) => (
                        <SelectItem key={yr} value={yr}>
                          {yr}
                        </SelectItem>
                      )
                    )}
                  </SelectContent>
                </Select>
              </div>

              {/* Bloque derecho: Empleado Activo ◄ ► + Acceso directo a Recibo */}
              {employees.length > 0 && activeEmployee && (
                <div className="flex flex-wrap items-center gap-1.5 xl:border-l xl:border-border/60 xl:pl-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-1 hidden sm:inline">
                    Empleado
                  </span>
                  <div className="flex items-center gap-1.5 w-full sm:w-auto">
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      aria-label="Empleado anterior"
                      disabled={!prevActiveEmployee}
                      onClick={() =>
                        prevActiveEmployee && setActiveEmployeeId(prevActiveEmployee.employeeId)
                      }
                      className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 sm:size-8 rounded-lg border-border/60 bg-background shadow-none shrink-0"
                    >
                      <ChevronLeft className="size-4" />
                    </Button>

                    <Select
                      value={activeEmployee.employeeId}
                      onValueChange={(val) => val && setActiveEmployeeId(val)}
                    >
                      <SelectTrigger
                        aria-label="Seleccionar empleado activo"
                        className="flex-1 min-w-0 overflow-hidden sm:flex-none sm:w-[220px] min-h-11 sm:min-h-8 sm:h-8 rounded-lg border-border/60 bg-background text-xs shadow-none"
                      >
                        <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
                          <Users className="size-3.5 text-muted-foreground shrink-0" />
                          <span className="truncate">
                            <SelectValue>
                              {`${activeEmployee.employeeCode ? `${activeEmployee.employeeCode} · ` : ""}${activeEmployee.employeeName}`}
                            </SelectValue>
                          </span>
                        </div>
                      </SelectTrigger>
                      <SelectContent align="end">
                        {employees.map((emp) => (
                          <SelectItem key={emp.employeeId} value={emp.employeeId}>
                            {`${emp.employeeCode ? `${emp.employeeCode} · ` : ""}${emp.employeeName}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      aria-label="Empleado siguiente"
                      disabled={!nextActiveEmployee}
                      onClick={() =>
                        nextActiveEmployee && setActiveEmployeeId(nextActiveEmployee.employeeId)
                      }
                      className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 sm:size-8 rounded-lg border-border/60 bg-background shadow-none shrink-0"
                    >
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedSlipEmployee(activeEmployee)}
                    className="min-h-11 sm:min-h-8 sm:h-8 px-2.5 text-xs gap-1 rounded-lg border-border/60 bg-background shadow-none shrink-0"
                  >
                    <Eye className="size-3.5 text-primary" />
                    <span>Recibo</span>
                  </Button>
                </div>
              )}
            </div>

          {/* Barra de acciones con jerarquía estricta: 1 CTA primario sólido + secundarios sutiles */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handlePrintBatchReceipts}
                disabled={employees.length === 0}
                className="min-h-11 sm:min-h-9 gap-1.5 border-border/60 shadow-none"
              >
                <Printer className="size-4" />
                <span>Recibos PDF</span>
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger
                  disabled={employees.length === 0}
                  render={
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={employees.length === 0}
                      className="min-h-11 sm:min-h-9 gap-1.5 border-border/60 shadow-none"
                    >
                      <FileSpreadsheet className="size-4" />
                      <span>Layout Bancario</span>
                    </Button>
                  }
                />
                <DropdownMenuContent align="start" className="w-64">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="text-xs font-semibold">
                      Formatos de Banca Empresarial
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => handleDownloadLayout("csv_universal")}
                      className="text-xs cursor-pointer"
                    >
                      <FileSpreadsheet className="size-3.5 mr-2 text-primary" />
                      <span>CSV Universal (Banca / Excel)</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleDownloadLayout("bbva")}
                      className="text-xs cursor-pointer"
                    >
                      <Building2 className="size-3.5 mr-2 text-muted-foreground" />
                      <span>Layout BBVA (.TXT)</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleDownloadLayout("banorte")}
                      className="text-xs cursor-pointer"
                    >
                      <Building2 className="size-3.5 mr-2 text-muted-foreground" />
                      <span>Layout Banorte B-Net (.TXT)</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleDownloadLayout("stp")}
                      className="text-xs cursor-pointer"
                    >
                      <Layers className="size-3.5 mr-2 text-muted-foreground" />
                      <span>Layout STP SPEI Masivo (.CSV)</span>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentStatus === "timbrada" ? (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled
                  className="min-h-11 sm:min-h-9 gap-1.5"
                >
                  <ShieldCheck className="size-4 text-primary" />
                  <span>Nómina Timbrada SAT 4.0</span>
                </Button>
              ) : currentStatus === "pagada" ? (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled
                    className="min-h-11 sm:min-h-9 gap-1.5 text-muted-foreground"
                  >
                    <Lock className="size-3.5" />
                    <span>Dispersada</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="default"
                    onClick={requestStampPayroll}
                    disabled={isStamping || !canStamp}
                    className="min-h-11 sm:min-h-9 gap-1.5"
                  >
                    {isStamping ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>Timbrando...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="size-4" />
                        <span>Timbrar SAT 4.0</span>
                      </>
                    )}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={requestStampPayroll}
                    disabled={isStamping || employees.length === 0}
                    className="min-h-11 sm:min-h-9 gap-1.5 text-muted-foreground hover:text-foreground"
                  >
                    <ShieldCheck className="size-4" />
                    <span>Timbrar SAT 4.0</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="default"
                    onClick={requestDispersePayout}
                    disabled={isDispersing || !canDisperse}
                    className="min-h-11 sm:min-h-9 gap-1.5"
                  >
                    {isDispersing ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>Dispersando...</span>
                      </>
                    ) : (
                      <>
                        <Receipt className="size-4" />
                        <span>Aprobar & Dispersar</span>
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Bloqueo estricto cuando faltan parámetros fiscales vigentes */}
      {fiscalBlockError && (
        <AttentionBanner
          title={`Cálculo bloqueado para el periodo ${fiscalBlockError.periodDate}`}
          description={`Faltan parámetros fiscales vigentes en la base de datos (${fiscalBlockError.missingParameters.join(", ")}). El motor bloquea el cálculo para evitar retenciones incorrectas hasta cargar las tablas vigentes.`}
        />
      )}

      {/* Progreso en vivo de timbrado masivo por lotes */}
      {stampingJob && (
        <StampingProgressBanner
          job={stampingJob}
          isProcessing={isStamping}
          onResume={() => void runStampingChunkLoop(stampingJob)}
          onCancel={() => {
            cancelStampRef.current = true;
          }}
          onDismiss={() => setStampingJob(null)}
        />
      )}

      {/* Navegación interna alineada al vocabulario de RH en México */}
      <Tabs defaultValue="prenomina" className="space-y-4">
        <div className="border-b border-border/60 overflow-x-auto overflow-y-hidden">
          <TabsList
            variant="line"
            className="group-data-horizontal/tabs:h-auto w-max min-w-full justify-start gap-2 sm:gap-5 rounded-none p-0 bg-transparent"
          >
            <TabsTrigger
              value="prenomina"
              className="flex-none min-h-11 sm:min-h-10 rounded-none border-none px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground data-active:text-foreground data-active:font-semibold group-data-horizontal/tabs:after:bottom-0 after:h-[2px] after:bg-foreground gap-2"
            >
              <HugeiconsIcon icon={Invoice01Icon} size={18} strokeWidth={1.8} className="shrink-0" />
              <span>Resumen de Nómina</span>
            </TabsTrigger>
            <TabsTrigger
              value="conceptos"
              className="flex-none min-h-11 sm:min-h-10 rounded-none border-none px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground data-active:text-foreground data-active:font-semibold group-data-horizontal/tabs:after:bottom-0 after:h-[2px] after:bg-foreground gap-2"
            >
              <ListOrdered className="size-4 shrink-0" />
              <span>Totales de Conceptos</span>
            </TabsTrigger>
            <TabsTrigger
              value="especiales"
              className="flex-none min-h-11 sm:min-h-10 rounded-none border-none px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground data-active:text-foreground data-active:font-semibold group-data-horizontal/tabs:after:bottom-0 after:h-[2px] after:bg-foreground gap-2"
            >
              <HugeiconsIcon icon={GiftIcon} size={18} strokeWidth={1.8} className="shrink-0" />
              <span>Procesos Anuales</span>
            </TabsTrigger>
            <TabsTrigger
              value="finiquitos"
              className="flex-none min-h-11 sm:min-h-10 rounded-none border-none px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground data-active:text-foreground data-active:font-semibold group-data-horizontal/tabs:after:bottom-0 after:h-[2px] after:bg-foreground gap-2"
            >
              <HugeiconsIcon icon={Calculator01Icon} size={18} strokeWidth={1.8} className="shrink-0" />
              <span>Finiquitos</span>
            </TabsTrigger>
            <TabsTrigger
              value="exportaciones"
              className="flex-none min-h-11 sm:min-h-10 rounded-none border-none px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground data-active:text-foreground data-active:font-semibold group-data-horizontal/tabs:after:bottom-0 after:h-[2px] after:bg-foreground gap-2"
            >
              <HugeiconsIcon icon={BankIcon} size={18} strokeWidth={1.8} className="shrink-0" />
              <span>Bancos, IDSE y SUA</span>
            </TabsTrigger>
            <TabsTrigger
              value="reportes"
              className="flex-none min-h-11 sm:min-h-10 rounded-none border-none px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground data-active:text-foreground data-active:font-semibold group-data-horizontal/tabs:after:bottom-0 after:h-[2px] after:bg-foreground gap-2"
            >
              <HugeiconsIcon icon={Analytics01Icon} size={18} strokeWidth={1.8} className="shrink-0" />
              <span>Pólizas y Cumplimiento</span>
            </TabsTrigger>
            <TabsTrigger
              value="configuracion"
              className="flex-none min-h-11 sm:min-h-10 rounded-none border-none px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground data-active:text-foreground data-active:font-semibold group-data-horizontal/tabs:after:bottom-0 after:h-[2px] after:bg-foreground gap-2"
            >
              <span>Configuración</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="prenomina" className="mt-0">
          <PayrollPrenominaTab
            employees={employees}
            payrollStatus={currentStatus}
            periodMeta={{
              periodName,
              periodNumber: payrollSummary?.periodNumber,
              periodType: payrollSummary?.periodType ?? "quincenal",
              startDate,
              endDate,
              payoutDate,
              statusLabel: statusBadgeProps.label,
              statusType: statusBadgeProps.status,
            }}
            activeEmployeeId={activeEmployeeId}
            onSelectActiveEmployee={setActiveEmployeeId}
            onSelectAdjust={setSelectedAdjustEmployee}
            onSelectSlip={setSelectedSlipEmployee}
            onSelectFiscal={setSelectedFiscalEmployee}
            onRetryStamp={requestStampPayroll}
            onRetryStampItem={handleRetryStampItem}
            onBatchAdjustBonuses={handleBatchAdjustBonuses}
          />
        </TabsContent>

        <TabsContent value="conceptos" className="mt-0">
          <PayrollConceptsTotalsTab
            employees={employees}
            periodName={periodName}
            periodEndDate={endDate}
          />
        </TabsContent>

        <TabsContent value="especiales" className="mt-0">
          <PayrollSpecialRunsTab
            employees={employees}
            umaDiaria={umaDiaria}
            periodEndDate={endDate}
          />
        </TabsContent>

        <TabsContent value="finiquitos" className="mt-0">
          <PayrollSettlementTab
            employees={employees}
            salarioMinimoGeneral={salarioMinimoGeneral}
            umaDiaria={umaDiaria}
            defaultDate={endDate}
            companyName={companyName}
            companyFiscal={companyFiscal}
          />
        </TabsContent>

        <TabsContent value="exportaciones" className="mt-0">
          <PayrollExportsTab
            payrollId={payrollSummary?.periodId}
            periodName={periodName}
            periodStartDate={startDate}
            periodEndDate={endDate}
            companyFiscal={companyFiscal}
            employees={employees}
            onDownloadBankLayout={handleDownloadLayout}
          />
        </TabsContent>

        <TabsContent value="reportes" className="mt-0">
          <PayrollReportsComplianceTab
            employees={employees}
            periodName={periodName}
            periodEndDate={endDate}
            fiscalBundle={fiscalBundle}
          />
        </TabsContent>

        <TabsContent value="configuracion" className="mt-0">
          <CompanyPacOnboardingCard
            legalName={companyFiscal?.legalName || companyName || ""}
            companyName={companyName || ""}
            fiscalRegimeCode="601"
            fiscalZip={
              companyFiscal?.fiscalAddress?.match(/\b\d{5}\b/)?.[0] || ""
            }
          />
        </TabsContent>
      </Tabs>
      </div>

      {/* AlertDialog nativo de confirmación para Dispersión y Timbrado SAT 4.0 */}
      <AlertDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open && !isDispersing && !isStamping) {
            setConfirmAction(null);
          }
        }}
      >
        <AlertDialogContent className="z-[70] sm:max-w-md rounded-2xl p-6 border border-border/60">
          <AlertDialogHeader className="text-left space-y-1.5">
            <AlertDialogTitle className="text-lg font-semibold tracking-tight">
              {confirmAction === "disperse"
                ? "Confirmar aprobación y dispersión"
                : "Emitir timbrado fiscal SAT (CFDI 4.0)"}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs sm:text-sm text-muted-foreground">
              {confirmAction === "disperse"
                ? `Al confirmar, el periodo ${periodName} pasará a modo solo lectura y se registrará la orden de dispersión.`
                : `Esta acción certificará ante el PAC los recibos de ${periodName}. Los timbres emitidos ante el SAT son irreversibles (requieren cancelación fiscal).`}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {/* Resumen financiero de verificación */}
          <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 space-y-2 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Periodo</span>
              <span className="font-medium text-foreground">{periodName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Fecha de pago</span>
              <span className="font-medium text-foreground">{payoutDate}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Colaboradores</span>
              <span className="font-medium text-foreground text-right">{employees.length}</span>
            </div>
            <Separator className="bg-border/60" />
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Percepciones Brutas</span>
              <span className="font-medium text-foreground text-right">
                {formatMXN(totals.gross)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Deducciones Totales</span>
              <span className="font-medium text-destructive text-right">
                -{formatMXN(totals.deductions)}
              </span>
            </div>
            <Separator className="bg-border/60" />
            <div className="flex items-center justify-between text-sm pt-0.5">
              <span className="font-semibold text-foreground">Neto a Dispersar</span>
              <span className="font-bold text-primary text-right">
                {formatMXN(totals.net)} MXN
              </span>
            </div>
          </div>

          {(totals.withoutBank > 0 || totals.zeroSalary > 0) && (
            <div className="rounded-xl bg-warning/80 border border-warning-foreground/15 p-3 text-xs text-warning-foreground flex items-start gap-2.5">
              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                {totals.withoutBank > 0 && (
                  <p>
                    <strong>{totals.withoutBank} colaborador(es)</strong> no tienen CLABE válida y
                    quedarán excluidos del layout bancario.
                  </p>
                )}
                {totals.zeroSalary > 0 && (
                  <p>
                    <strong>{totals.zeroSalary} colaborador(es)</strong> registran sueldo base $0.00.
                  </p>
                )}
              </div>
            </div>
          )}

          <AlertDialogFooter className="gap-2 pt-1">
            <AlertDialogCancel
              disabled={isDispersing || isStamping}
              className="min-h-11 sm:min-h-9"
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isDispersing || isStamping}
              onClick={(e) => {
                e.preventDefault();
                if (confirmAction === "disperse") {
                  void executeDispersePayout();
                } else if (confirmAction === "stamp") {
                  void executeStampPayroll();
                }
              }}
              className="min-h-11 sm:min-h-9 gap-1.5"
            >
              {isDispersing || isStamping ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{confirmAction === "disperse" ? "Dispersando..." : "Timbrando..."}</span>
                </>
              ) : confirmAction === "disperse" ? (
                <>
                  <Receipt className="size-4" />
                  <span>Confirmar Dispersión</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="size-4" />
                  <span>Emitir CFDI 4.0</span>
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modal 1: Recibo Individual con navegación Anterior/Siguiente y Cancelación CFDI */}
      <PayrollSlipModal
        isOpen={!!selectedSlipEmployee}
        onOpenChange={(open) => !open && setSelectedSlipEmployee(null)}
        employee={
          selectedSlipEmployee
            ? (employees.find((e) => e.employeeId === selectedSlipEmployee.employeeId) ??
              selectedSlipEmployee)
            : null
        }
        employees={employees}
        onSelectEmployee={setSelectedSlipEmployee}
        onCancelCfdi={handleCancelItemCfdi}
        onRetryStampItem={handleRetryStampItem}
        periodName={periodName}
        companyName={companyName}
        companyFiscal={companyFiscal}
        startDate={startDate}
        endDate={endDate}
        periodNumber={payrollSummary?.periodNumber}
        periodType={payrollSummary?.periodType}
      />

      {/* Modal 2: Ajustar Bonos e INFONAVIT */}
      <AdjustPayrollItemModal
        isOpen={!!selectedAdjustEmployee}
        onOpenChange={(open) => !open && setSelectedAdjustEmployee(null)}
        employee={selectedAdjustEmployee}
        onAdjust={handleAdjustBonus}
      />

      {/* Modal 3: Datos Fiscales SAT (CFDI 4.0) */}
      <EmployeeFiscalModal
        isOpen={!!selectedFiscalEmployee}
        onOpenChange={(open) => !open && setSelectedFiscalEmployee(null)}
        employee={
          selectedFiscalEmployee
            ? (employees.find((e) => e.employeeId === selectedFiscalEmployee.employeeId) ??
              selectedFiscalEmployee)
            : null
        }
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
