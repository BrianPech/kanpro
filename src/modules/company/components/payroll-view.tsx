"use client";

import React, { useEffect, useState } from "react";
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
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { PayrollSummaryData, WorkforceKPIs } from "../types/dashboard";
import {
  type CompanyPayrollFiscalInfo,
  PayrollEmployeeItem,
  PayrollPeriodSummary,
} from "../types/payroll";
import { openPrintablePayrollReceipts } from "../utils/payroll-receipt-exporter";
import type { FiscalParameterBundle } from "../repositories/fiscal-parameters.repository";
import { PayrollSlipModal } from "./payroll/payroll-slip-modal";
import {
  AdjustPayrollItemModal,
  type InfonavitAdjustmentPayload,
} from "./payroll/adjust-payroll-item-modal";
import { PayrollPrenominaTab } from "./payroll/payroll-prenomina-tab";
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
  companyFiscal?: CompanyPayrollFiscalInfo;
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
  companyFiscal,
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

  const [isDispersing, setIsDispersing] = useState(false);
  const [isStamping, setIsStamping] = useState(false);

  const [selectedSlipEmployee, setSelectedSlipEmployee] =
    useState<PayrollEmployeeItem | null>(null);
  const [selectedAdjustEmployee, setSelectedAdjustEmployee] =
    useState<PayrollEmployeeItem | null>(null);

  const umaDiaria = fiscalBundle?.uma_diaria?.value.diaria ?? 117.31;
  const salarioMinimoGeneral = fiscalBundle?.salario_minimo_general?.value.general ?? 315.04;
  const totalNetCalculated = employees.reduce((acc, curr) => acc + curr.netPayEstimated, 0);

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
        <Button
          size="sm"
          variant="outline"
          onClick={handlePrintBatchReceipts}
          disabled={employees.length === 0}
          className="gap-1.5"
        >
          <Printer className="size-4" />
          <span>Recibos PDF</span>
        </Button>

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

        <TabsContent value="prenomina" className="mt-0">
          <PayrollPrenominaTab
            employees={employees}
            onSelectAdjust={setSelectedAdjustEmployee}
            onSelectSlip={setSelectedSlipEmployee}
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
        companyFiscal={companyFiscal}
        startDate={startDate}
        endDate={endDate}
        periodNumber={payrollSummary?.periodNumber}
        periodType={payrollSummary?.periodType}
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
