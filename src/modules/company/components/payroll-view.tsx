"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Analytics01Icon,
  BankIcon,
  Calculator01Icon,
  GiftIcon,
  Invoice01Icon,
} from "@hugeicons/core-free-icons";
import {
  DollarSign,
  Clock,
  FileSpreadsheet,
  Building2,
  Receipt,
  Users,
  Search,
  Plus,
  Eye,
  Edit2,
  AlertTriangle,
  Loader2,
  Layers,
  ShieldCheck,
  CreditCard,
} from "@/components/ui/icons";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "@/components/ui/empty";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { PayrollSummaryData, WorkforceKPIs } from "../types/dashboard";
import { PayrollEmployeeItem, PayrollPeriodSummary } from "../types/payroll";
import type { FiscalParameterBundle } from "../repositories/fiscal-parameters.repository";
import { PayrollSlipModal } from "./payroll/payroll-slip-modal";
import {
  AdjustPayrollItemModal,
  type InfonavitAdjustmentPayload,
} from "./payroll/adjust-payroll-item-modal";
import { PayrollSpecialRunsTab } from "./payroll/payroll-special-runs-tab";
import { PayrollSettlementTab } from "./payroll/payroll-settlement-tab";
import { PayrollExportsTab } from "./payroll/payroll-exports-tab";
import { PayrollReportsComplianceTab } from "./payroll/payroll-reports-compliance-tab";
import {
  adjustEmployeeBonusesAction,
  disperseCompanyPayrollAction,
  stampPayrollPeriodAction,
  updateEmployeeInfonavitAction,
} from "../actions/payroll";
import {
  generateBankDispersalLayout,
  BankLayoutType,
} from "../utils/bank-layout-generator";
import { CompanyPageHeader } from "./shared/company-page-header";
import { CompanyStatusBadge } from "./shared/company-status-badge";
import { AttentionBanner } from "./shared/attention-banner";

interface PayrollViewProps {
  payrollSummary?: PayrollPeriodSummary;
  companyName?: string;
  kpis?: WorkforceKPIs;
  payroll?: PayrollSummaryData;
  fiscalBundle?: FiscalParameterBundle | null;
  fiscalBlockError?: {
    periodDate: string;
    missingParameters: string[];
  } | null;
}

function formatMXN(amount: number): string {
  return `$${amount.toLocaleString("es-MX", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function PayrollView({
  payrollSummary,
  companyName = "Mi Empresa",
  payroll: fallbackPayroll,
  fiscalBundle = null,
  fiscalBlockError = null,
}: PayrollViewProps) {
  const router = useRouter();
  const periodName =
    payrollSummary?.periodName ||
    fallbackPayroll?.periodName ||
    "Quincena Actual";
  const startDate = payrollSummary?.startDate || "2026-09-01";
  const endDate = payrollSummary?.endDate || "2026-09-15";
  const payoutDate = payrollSummary?.payoutDate || endDate;
  const fiscalVersion = payrollSummary?.fiscalParametersVersion;

  const resolveViewStatus = (
    status?: PayrollPeriodSummary["status"],
    fallback?: PayrollSummaryData["status"]
  ): "borrador" | "calculada" | "pagada" | "timbrada" => {
    if (status === "timbrada") return "timbrada";
    if (status === "dispersada" || status === "pagada") return "pagada";
    if (status === "borrador" || status === "calculada") return status;
    return fallback === "pagada" || fallback === "dispersada" ? "pagada" : "calculada";
  };

  const [periodId, setPeriodId] = useState(payrollSummary?.periodId || "");
  const [employees, setEmployees] = useState<PayrollEmployeeItem[]>(
    payrollSummary?.employees || []
  );
  const [currentStatus, setCurrentStatus] = useState<
    "borrador" | "calculada" | "pagada" | "timbrada"
  >(resolveViewStatus(payrollSummary?.status, fallbackPayroll?.status));

  useEffect(() => {
    setPeriodId(payrollSummary?.periodId || "");
    setEmployees(payrollSummary?.employees || []);
    setCurrentStatus(resolveViewStatus(payrollSummary?.status, fallbackPayroll?.status));
  }, [payrollSummary, fallbackPayroll?.status]);

  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [isDispersing, setIsDispersing] = useState(false);
  const [isStamping, setIsStamping] = useState(false);

  const [selectedSlipEmployee, setSelectedSlipEmployee] =
    useState<PayrollEmployeeItem | null>(null);
  const [selectedAdjustEmployee, setSelectedAdjustEmployee] =
    useState<PayrollEmployeeItem | null>(null);

  const departments = Array.from(
    new Set(employees.map((e) => e.department).filter(Boolean))
  ).sort();

  const filteredEmployees = employees.filter((e) => {
    const matchesSearch =
      e.employeeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.jobTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.department.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = departmentFilter === "all" || e.department === departmentFilter;
    return matchesSearch && matchesDept;
  });

  const umaDiaria = fiscalBundle?.uma_diaria?.value.diaria ?? 117.31;
  const salarioMinimoGeneral = fiscalBundle?.salario_minimo_general?.value.general ?? 315.04;

  const totalGrossCalculated = employees.reduce((acc, curr) => acc + curr.totalPerceptions, 0);
  const totalDeductionsCalculated = employees.reduce((acc, curr) => acc + curr.totalDeductions, 0);
  const totalNetCalculated = employees.reduce((acc, curr) => acc + curr.netPayEstimated, 0);
  const totalOvertimeCalculated = employees.reduce((acc, curr) => acc + curr.overtimePay, 0);
  const employeesWithoutBank = employees.filter(
    (e) => !e.bankAccount?.clabe || !/^\d{18}$/.test(e.bankAccount.clabe.trim())
  );

  const statusBadgeProps =
    currentStatus === "timbrada"
      ? { status: "success" as const, label: "Timbrada SAT 4.0" }
      : currentStatus === "pagada"
        ? { status: "success" as const, label: "Dispersada" }
        : currentStatus === "borrador"
          ? { status: "neutral" as const, label: "Borrador" }
          : { status: "warning" as const, label: "Por Dispersar" };

  const handleAdjustBonus = async (
    employeeId: string,
    punctuality: number,
    attendance: number,
    performance: number,
    infonavit?: InfonavitAdjustmentPayload
  ) => {
    const prevEmployees = [...employees];

    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.employeeId === employeeId) {
          const totalPerceptions =
            emp.baseSalaryPeriod +
            emp.overtimePay +
            punctuality +
            attendance +
            performance +
            (emp.vacationPremiumPay ?? 0) +
            (emp.imssComplementPay ?? 0);
          const netPayEstimated = Math.max(0, totalPerceptions - emp.totalDeductions);
          return {
            ...emp,
            punctualityBonus: punctuality,
            attendanceBonus: attendance,
            performanceBonus: performance,
            infonavitCredit: infonavit
              ? infonavit.enabled
                ? {
                    creditNumber: infonavit.creditNumber || null,
                    discountType: infonavit.discountType,
                    discountValue: infonavit.discountValue,
                  }
                : null
              : emp.infonavitCredit,
            totalPerceptions,
            netPayEstimated,
          };
        }
        return emp;
      })
    );

    try {
      const [bonusRes, infonavitRes] = await Promise.all([
        adjustEmployeeBonusesAction({
          employeeId,
          punctualityBonus: punctuality,
          attendanceBonus: attendance,
          performanceBonus: performance,
          startDate,
          endDate,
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
        setEmployees(prevEmployees);
        toast.error("No se pudo guardar el ajuste de bonos", { description: bonusRes.error });
        return;
      }

      if (!infonavitRes.success) {
        setEmployees(prevEmployees);
        toast.error("No se pudo guardar el crédito INFONAVIT", {
          description: infonavitRes.error,
        });
        return;
      }

      toast.success("Ajustes guardados en base de datos", {
        description: "La pre-nómina se actualizará con el recálculo fiscal y de INFONAVIT.",
      });
      router.refresh();
    } catch (err: unknown) {
      setEmployees(prevEmployees);
      const message = err instanceof Error ? err.message : "Error al actualizar ajustes.";
      toast.error("Error al guardar ajustes", { description: message });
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

  const handleDispersePayout = async () => {
    if (employees.length === 0) {
      toast.error("No hay empleados para dispersar la nómina.");
      return;
    }

    if (
      !confirm(
        `¿Deseas confirmar la dispersión de la ${periodName} por un monto total neto de ${formatMXN(totalNetCalculated)} MXN para ${employees.length} empleados?`
      )
    ) {
      return;
    }

    setIsDispersing(true);
    try {
      const res = await disperseCompanyPayrollAction({
        periodName,
        startDate,
        endDate,
        payoutDate,
        totalGross: totalGrossCalculated,
        totalOvertime: totalOvertimeCalculated,
        totalBonuses: employees.reduce(
          (acc, e) => acc + e.punctualityBonus + e.attendanceBonus + e.performanceBonus,
          0
        ),
        totalDeductions: totalDeductionsCalculated,
        totalNet: totalNetCalculated,
        fiscalParametersVersion: payrollSummary?.fiscalParametersVersion ?? null,
        employees,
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
      toast.success("Nómina dispersada y registrada con éxito", {
        description: `Se procesó la orden por ${formatMXN(totalNetCalculated)} MXN respaldada en Supabase.`,
      });
      router.refresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al procesar la dispersión.";
      toast.error("Error al comunicar con el servidor", { description: message });
    } finally {
      setIsDispersing(false);
    }
  };

  const handleStampPayroll = async () => {
    if (employees.length === 0) {
      toast.error("No hay empleados en este periodo para timbrar.");
      return;
    }

    if (!periodId || periodId.startsWith("payroll-")) {
      toast.error("Dispersión requerida", {
        description:
          "Primero debes procesar y dispersar la nómina antes de emitir los CFDI fiscales ante el SAT.",
      });
      return;
    }

    setIsStamping(true);
    try {
      const res = await stampPayrollPeriodAction({ payrollId: periodId });
      if (!res.success || !res.data) {
        toast.error("Error al timbrar nómina con PAC", { description: res.error });
        return;
      }

      setCurrentStatus("timbrada");
      setEmployees((prev) =>
        prev.map((emp) => ({
          ...emp,
          cfdi: emp.cfdi
            ? { ...emp.cfdi, status: "timbrado" }
            : { uuid: `CFDI-${emp.employeeId.slice(0, 8).toUpperCase()}`, status: "timbrado" },
        }))
      );
      toast.success("Nómina timbrada exitosamente ante el SAT (CFDI 4.0)", {
        description: `Se certificaron ${res.data.stampedCount} recibos de nómina con Timbre Fiscal Digital oficial.`,
      });
      router.refresh();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Error inesperado al conectar con el PAC.";
      toast.error("Error de timbrado fiscal", { description: message });
    } finally {
      setIsStamping(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300 font-sans">
      {/* Header Unificado */}
      <CompanyPageHeader
        title="Nómina & Dispersión"
        description={`Pre-nómina para ${periodName} (${startDate} al ${endDate}). Cálculo conforme a LFT, ISR Art. 96 e IMSS 2.375%.`}
        badge={
          <div className="flex items-center gap-2 flex-wrap">
            <CompanyStatusBadge
              status={fiscalBlockError ? "destructive" : statusBadgeProps.status}
              label={fiscalBlockError ? "Cálculo Bloqueado" : statusBadgeProps.label}
            />
            {fiscalVersion && (
              <Badge
                variant="outline"
                className="text-xs font-medium text-muted-foreground font-mono"
              >
                {`UMA ${fiscalVersion.uma_diaria} · Sub ${fiscalVersion.subsidio_empleo_mensual}`}
              </Badge>
            )}
            <Badge variant="secondary" className="text-[11px] font-medium">
              PAC Sandbox
            </Badge>
          </div>
        }
      >
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="outline" size="sm" className="gap-1.5">
                <FileSpreadsheet className="size-4" />
                <span>Layout Bancario</span>
              </Button>
            }
          />
          <DropdownMenuContent align="end" className="w-60">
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
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          size="sm"
          variant={currentStatus === "pagada" || currentStatus === "timbrada" ? "secondary" : "default"}
          onClick={handleDispersePayout}
          disabled={
            isDispersing ||
            currentStatus === "pagada" ||
            currentStatus === "timbrada" ||
            employees.length === 0
          }
          className="gap-1.5"
        >
          {isDispersing ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Dispersando...</span>
            </>
          ) : (
            <>
              <Receipt className="size-4" />
              <span>
                {currentStatus === "pagada" || currentStatus === "timbrada"
                  ? "Nómina Dispersada"
                  : "Aprobar & Dispersar"}
              </span>
            </>
          )}
        </Button>

        <Button
          size="sm"
          variant={currentStatus === "pagada" ? "default" : "outline"}
          onClick={handleStampPayroll}
          disabled={isStamping || currentStatus === "timbrada" || employees.length === 0}
          className="gap-1.5"
        >
          {isStamping ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Timbrando...</span>
            </>
          ) : currentStatus === "timbrada" ? (
            <>
              <ShieldCheck className="size-4" />
              <span>Timbrada SAT 4.0</span>
            </>
          ) : (
            <>
              <ShieldCheck className="size-4" />
              <span>Timbrar SAT 4.0</span>
            </>
          )}
        </Button>
      </CompanyPageHeader>

      {/* Bloqueo estricto cuando faltan parámetros fiscales vigentes */}
      {fiscalBlockError && (
        <AttentionBanner
          title={`Cálculo bloqueado para el periodo ${fiscalBlockError.periodDate}`}
          description={`Faltan parámetros fiscales vigentes en la base de datos (${fiscalBlockError.missingParameters.join(", ")}). El motor bloquea el cálculo para evitar retenciones incorrectas hasta cargar las tablas vigentes.`}
        />
      )}

      {/* Navegación interna de 5 pestañas estilo línea inferior con Hugeicons */}
      <Tabs defaultValue="prenomina" className="space-y-4">
        <div className="border-b border-border overflow-x-auto overflow-y-hidden">
          <TabsList
            variant="line"
            className="group-data-horizontal/tabs:h-auto w-max min-w-full justify-start gap-2 sm:gap-6 rounded-none p-0 bg-transparent"
          >
            <TabsTrigger
              value="prenomina"
              className="flex-none h-auto rounded-none border-none px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground data-active:text-foreground data-active:font-semibold group-data-horizontal/tabs:after:bottom-0 after:h-[2px] after:bg-foreground gap-2"
            >
              <HugeiconsIcon icon={Invoice01Icon} size={18} strokeWidth={1.8} className="shrink-0" />
              <span>Pre-nómina</span>
            </TabsTrigger>
            <TabsTrigger
              value="especiales"
              className="flex-none h-auto rounded-none border-none px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground data-active:text-foreground data-active:font-semibold group-data-horizontal/tabs:after:bottom-0 after:h-[2px] after:bg-foreground gap-2"
            >
              <HugeiconsIcon icon={GiftIcon} size={18} strokeWidth={1.8} className="shrink-0" />
              <span>Especiales</span>
            </TabsTrigger>
            <TabsTrigger
              value="finiquitos"
              className="flex-none h-auto rounded-none border-none px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground data-active:text-foreground data-active:font-semibold group-data-horizontal/tabs:after:bottom-0 after:h-[2px] after:bg-foreground gap-2"
            >
              <HugeiconsIcon icon={Calculator01Icon} size={18} strokeWidth={1.8} className="shrink-0" />
              <span>Finiquitos</span>
            </TabsTrigger>
            <TabsTrigger
              value="exportaciones"
              className="flex-none h-auto rounded-none border-none px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground data-active:text-foreground data-active:font-semibold group-data-horizontal/tabs:after:bottom-0 after:h-[2px] after:bg-foreground gap-2"
            >
              <HugeiconsIcon icon={BankIcon} size={18} strokeWidth={1.8} className="shrink-0" />
              <span>Bancos, IDSE y SUA</span>
            </TabsTrigger>
            <TabsTrigger
              value="reportes"
              className="flex-none h-auto rounded-none border-none px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground data-active:text-foreground data-active:font-semibold group-data-horizontal/tabs:after:bottom-0 after:h-[2px] after:bg-foreground gap-2"
            >
              <HugeiconsIcon icon={Analytics01Icon} size={18} strokeWidth={1.8} className="shrink-0" />
              <span>Reportes y Cumplimiento</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="prenomina" className="space-y-4 mt-0">
      {/* KPI Cards compactas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card size="sm" className="gap-1 p-3 rounded-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              Percepciones Brutas
            </span>
            <div className="size-6 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <DollarSign className="size-3.5" />
            </div>
          </div>
          <div className="text-lg font-bold text-foreground tracking-tight tabular-nums leading-tight">
            {formatMXN(totalGrossCalculated)}{" "}
            <span className="text-[11px] font-medium text-muted-foreground">MXN</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-tight truncate">
            Sueldos base, bonos y prima
          </p>
        </Card>

        <Card size="sm" className="gap-1 p-3 rounded-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              Horas Extras
            </span>
            <div className="size-6 rounded-md bg-info text-info-foreground flex items-center justify-center shrink-0">
              <Clock className="size-3.5" />
            </div>
          </div>
          <div className="text-lg font-bold text-foreground tracking-tight tabular-nums leading-tight">
            +{formatMXN(totalOvertimeCalculated)}{" "}
            <span className="text-[11px] font-medium text-muted-foreground">MXN</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-tight truncate">
            Tarifa LFT 2x (9h/sem) y 3x
          </p>
        </Card>

        <Card size="sm" className="gap-1 p-3 rounded-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              Deducciones Totales
            </span>
            <div className="size-6 rounded-md bg-error text-error-foreground flex items-center justify-center shrink-0">
              <AlertTriangle className="size-3.5" />
            </div>
          </div>
          <div className="text-lg font-bold text-destructive tracking-tight tabular-nums leading-tight">
            -{formatMXN(totalDeductionsCalculated)}{" "}
            <span className="text-[11px] font-medium text-muted-foreground">MXN</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-tight truncate">
            Ausencias, IMSS 2.375% e ISR
          </p>
        </Card>

        <Card size="sm" className="gap-1 p-3 rounded-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              Dispersión Neta
            </span>
            <div className="size-6 rounded-md bg-success text-success-foreground flex items-center justify-center shrink-0">
              <CreditCard className="size-3.5" />
            </div>
          </div>
          <div className="text-lg font-bold text-primary tracking-tight tabular-nums leading-tight">
            {formatMXN(totalNetCalculated)}{" "}
            <span className="text-[11px] font-medium text-muted-foreground">MXN</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-tight truncate">
            {`${employees.length} colaborador${employees.length === 1 ? "" : "es"} en el periodo`}
          </p>
        </Card>
      </div>

      {/* Alerta de cuentas CLABE faltantes (componente compartido) */}
      {employeesWithoutBank.length > 0 && (
        <AttentionBanner
          title="Cuentas bancarias pendientes para dispersión"
          description={`${employeesWithoutBank.length} colaborador(es) no cuentan con una CLABE de 18 dígitos registrada y serán excluidos de los archivos bancarios hasta completar sus datos.`}
          actions={[
            { label: "Completar en Plantilla", href: "/dashboard/company/employees" },
          ]}
        />
      )}

      {/* Tabla de Pre-Nómina */}
      <Card className="overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar colaborador, puesto o departamento..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full"
              />
            </div>

            {departments.length > 1 && (
              <Select
                value={departmentFilter}
                onValueChange={(val) => val && setDepartmentFilter(val)}
              >
                <SelectTrigger className="w-full sm:w-52 h-9 rounded-lg border-border bg-background">
                  <SelectValue>
                    {departmentFilter === "all" ? "Todos los departamentos" : departmentFilter}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los departamentos</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept} value={dept}>
                      {dept}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <Badge variant="secondary" className="text-xs font-medium tabular-nums">
              {`${filteredEmployees.length} de ${employees.length} colaboradores`}
            </Badge>
          </div>
        </div>

        {employees.length === 0 ? (
          <div className="p-8">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users className="size-5" />
                </EmptyMedia>
                <EmptyTitle>No hay colaboradores activos en la plantilla</EmptyTitle>
                <EmptyDescription>
                  Agrega colaboradores en Plantilla o contrata candidatos para calcular la
                  nómina y generar layouts de dispersión bancaria.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  nativeButton={false}
                  render={<Link href="/dashboard/company/employees" />}
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                >
                  <Plus className="size-4" />
                  <span>Ir a Plantilla</span>
                </Button>
              </EmptyContent>
            </Empty>
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="p-8">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Search className="size-5" />
                </EmptyMedia>
                <EmptyTitle>Sin resultados para tu búsqueda</EmptyTitle>
                <EmptyDescription>
                  No se encontraron colaboradores que coincidan con &ldquo;{searchQuery}&rdquo;.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="min-w-[240px]">Colaborador</TableHead>
                  <TableHead className="text-right">Días</TableHead>
                  <TableHead className="text-right">Percepciones</TableHead>
                  <TableHead className="text-right">ISR / IMSS</TableHead>
                  <TableHead className="text-right">Deducciones</TableHead>
                  <TableHead className="text-right">Neto a Pagar</TableHead>
                  <TableHead>Estado / Banco</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEmployees.map((emp) => {
                  const totalBonuses =
                    emp.punctualityBonus + emp.attendanceBonus + emp.performanceBonus;
                  const hasValidClabe = Boolean(
                    emp.bankAccount?.clabe && /^\d{18}$/.test(emp.bankAccount.clabe.trim())
                  );

                  return (
                    <TableRow key={emp.id}>
                      <TableCell>
                        <div className="flex items-start gap-3">
                          <Avatar className="size-9 rounded-lg shrink-0 border border-border">
                            <AvatarImage src={emp.avatarUrl || ""} />
                            <AvatarFallback className="rounded-lg text-xs font-semibold bg-muted text-muted-foreground">
                              {emp.employeeName.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>

                          <div className="min-w-0 space-y-1">
                            <div className="font-semibold text-sm text-foreground truncate">
                              {emp.employeeName}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">
                              {emp.jobTitle} · {emp.department}
                            </div>

                            {/* Señales contextuales del periodo */}
                            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                              {emp.baseSalaryPeriod <= 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-warning text-warning-foreground border-transparent text-[11px] gap-1"
                                >
                                  <AlertTriangle className="size-3" />
                                  <span>Sueldo $0 —</span>
                                  <Link
                                    href="/dashboard/company/employees"
                                    className="underline hover:opacity-80"
                                  >
                                    Configurar
                                  </Link>
                                </Badge>
                              )}
                              {emp.overtimeHours > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-info text-info-foreground border-transparent text-[11px]"
                                >
                                  {`+${emp.overtimeHours}h extra (${formatMXN(emp.overtimePay)})`}
                                </Badge>
                              )}
                              {totalBonuses > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-success text-success-foreground border-transparent text-[11px]"
                                >
                                  {`+${formatMXN(totalBonuses)} bonos`}
                                </Badge>
                              )}
                              {(emp.vacationPremiumPay ?? 0) > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-success text-success-foreground border-transparent text-[11px]"
                                >
                                  {`Prima vac. +${formatMXN(emp.vacationPremiumPay ?? 0)}`}
                                </Badge>
                              )}
                              {emp.unjustifiedAbsences > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-error text-error-foreground border-transparent text-[11px]"
                                >
                                  {`-${emp.unjustifiedAbsences} falta(s)`}
                                </Badge>
                              )}
                              {(emp.suspensionDays ?? 0) > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-error text-error-foreground border-transparent text-[11px]"
                                >
                                  {`Suspensión ${emp.suspensionDays}d`}
                                </Badge>
                              )}
                              {((emp.incidentDelays ?? 0) > 0 ||
                                (emp.delayAbsenceEquivalents ?? 0) > 0) && (
                                <Badge
                                  variant="outline"
                                  className="bg-warning text-warning-foreground border-transparent text-[11px]"
                                >
                                  {`${emp.incidentDelays ?? 0} retardos → ${emp.delayAbsenceEquivalents ?? 0} ${(emp.delayAbsenceEquivalents ?? 0) === 1 ? "falta" : "faltas"} (−$${(emp.delayConversionDeduction ?? 0).toLocaleString()})`}
                                </Badge>
                              )}
                              {(emp.imssDisabilityDays ?? 0) > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-info text-info-foreground border-transparent text-[11px]"
                                >
                                  {`Incapacidad IMSS: ${emp.imssDisabilityDays}d${(emp.imssComplementPay ?? 0) > 0 ? ` (+${formatMXN(emp.imssComplementPay ?? 0)} comp.)` : ""}`}
                                </Badge>
                              )}
                              {(emp.absorbedIncidentsCount ?? 0) > 0 && (
                                <Badge variant="outline" className="text-[11px] text-muted-foreground">
                                  {`${emp.absorbedIncidentsCount} ${emp.absorbedIncidentsCount === 1 ? "absorbida por asistencia" : "absorbidas por asistencia"}`}
                                </Badge>
                              )}
                              {(emp.infonavitDeduction ?? 0) > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-error text-error-foreground border-transparent text-[11px]"
                                >
                                  {`INFONAVIT -${formatMXN(emp.infonavitDeduction ?? 0)}`}
                                </Badge>
                              )}
                              {(emp.deferredIncidentsCount ?? 0) > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-warning text-warning-foreground border-transparent text-[11px]"
                                >
                                  {`${emp.deferredIncidentsCount} pasa(n) al siguiente periodo`}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="text-right tabular-nums text-sm font-medium text-foreground">
                        {emp.daysWorked}
                      </TableCell>

                      <TableCell className="text-right tabular-nums">
                        <div className="text-sm font-semibold text-foreground">
                          {formatMXN(emp.totalPerceptions)}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Base {formatMXN(emp.baseSalaryPeriod)}
                        </div>
                      </TableCell>

                      <TableCell className="text-right tabular-nums">
                        <div className="text-xs font-medium text-foreground">
                          ISR {formatMXN(emp.isrEstimated)}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          IMSS {formatMXN(emp.imssDeduction)}
                        </div>
                      </TableCell>

                      <TableCell className="text-right tabular-nums text-sm font-medium text-destructive">
                        -{formatMXN(emp.totalDeductions)}
                      </TableCell>

                      <TableCell className="text-right tabular-nums">
                        <span className="text-sm font-bold text-primary">
                          {formatMXN(emp.netPayEstimated)}
                        </span>
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-col gap-1 items-start">
                          {emp.cfdi?.status === "timbrado" ? (
                            <CompanyStatusBadge status="success" label="SAT CFDI" />
                          ) : (
                            <CompanyStatusBadge status="neutral" label="Sin Timbre" />
                          )}
                          {hasValidClabe && emp.bankAccount ? (
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {emp.bankAccount.bankName} ••••{emp.bankAccount.clabe.slice(-4)}
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-warning-foreground">
                              Sin CLABE válida
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedAdjustEmployee(emp)}
                            className="h-8 px-2.5 text-xs gap-1"
                          >
                            <Edit2 className="size-3.5" />
                            <span>Ajustar</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedSlipEmployee(emp)}
                            className="h-8 px-2.5 text-xs gap-1"
                          >
                            <Eye className="size-3.5" />
                            <span>Recibo</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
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
            defaultDate={endDate}
          />
        </TabsContent>

        <TabsContent value="exportaciones" className="mt-0">
          <PayrollExportsTab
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
      </Tabs>

      {/* Modal 1: Recibo Individual */}
      <PayrollSlipModal
        isOpen={!!selectedSlipEmployee}
        onOpenChange={(open) => !open && setSelectedSlipEmployee(null)}
        employee={selectedSlipEmployee}
        periodName={periodName}
        companyName={companyName}
      />

      {/* Modal 2: Ajustar Bonos */}
      <AdjustPayrollItemModal
        isOpen={!!selectedAdjustEmployee}
        onOpenChange={(open) => !open && setSelectedAdjustEmployee(null)}
        employee={selectedAdjustEmployee}
        onAdjust={handleAdjustBonus}
      />
    </div>
  );
}
