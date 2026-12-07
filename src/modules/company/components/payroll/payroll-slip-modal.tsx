"use client";

import React, { useEffect, useState } from "react";
import {
  Printer,
  CheckCircle2,
  ShieldCheck,
  FileCode,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  XCircle,
  Loader2,
  Download,
  Mail,
} from "@/components/ui/icons";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  type CompanyPayrollFiscalInfo,
  type PayrollEmployeeItem,
} from "../../types/payroll";
import { CompanyStatusBadge } from "../shared/company-status-badge";
import {
  buildPayrollReceiptLines,
  PAYROLL_RECEIPT_LEGAL_DISCLAIMER,
} from "../../utils/payroll-concepts-catalog";
import { openPrintablePayrollReceipts } from "../../utils/payroll-receipt-exporter";
import { formatMXN } from "../../utils/payroll-calculator";
import {
  getPayrollItemOfficialDownloadUrlAction,
  replaceAndCancelPayrollItemCfdiAction,
  sendPayrollItemByEmailAction,
} from "../../actions/payroll";

const SAT_CANCEL_REASONS: Record<"01" | "02" | "03" | "04", string> = {
  "01": "01 — Comprobante emitido con errores con relación",
  "02": "02 — Comprobante emitido con errores sin relación",
  "03": "03 — No se llevó a cabo la operación",
  "04": "04 — Operación nominativa relacionada en factura global",
};

interface PayrollSlipModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  employee: PayrollEmployeeItem | null;
  employees?: PayrollEmployeeItem[];
  onSelectEmployee?: (employee: PayrollEmployeeItem) => void;
  onCancelCfdi?: (
    itemId: string,
    reason: "01" | "02" | "03" | "04",
    replacementUuid?: string
  ) => Promise<boolean>;
  onRetryStampItem?: (itemId: string) => Promise<boolean>;
  periodName: string;
  companyName?: string;
  companyFiscal?: CompanyPayrollFiscalInfo;
  startDate?: string;
  endDate?: string;
  periodNumber?: number;
  periodType?: string;
}

export function PayrollSlipModal({
  isOpen,
  onOpenChange,
  employee,
  employees = [],
  onSelectEmployee,
  onCancelCfdi,
  onRetryStampItem,
  periodName,
  companyName = "K'anPro Solutions S.A. de C.V.",
  companyFiscal,
  startDate,
  endDate,
  periodNumber,
  periodType,
}: PayrollSlipModalProps) {
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState<"01" | "02" | "03" | "04">("02");
  const [replacementUuid, setReplacementUuid] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);
  const [isRetryingStamp, setIsRetryingStamp] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isReplacingCfdi, setIsReplacingCfdi] = useState(false);

  const currentIndex = employee
    ? employees.findIndex((item) => item.id === employee.id)
    : -1;
  const canNavigate = Boolean(onSelectEmployee && employees.length > 1 && currentIndex >= 0);
  const prevEmployee = canNavigate && currentIndex > 0 ? employees[currentIndex - 1] : null;
  const nextEmployee =
    canNavigate && currentIndex < employees.length - 1 ? employees[currentIndex + 1] : null;

  useEffect(() => {
    if (!isOpen || !canNavigate || !onSelectEmployee) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      if (event.key === "ArrowLeft" && prevEmployee) {
        event.preventDefault();
        onSelectEmployee(prevEmployee);
      } else if (event.key === "ArrowRight" && nextEmployee) {
        event.preventDefault();
        onSelectEmployee(nextEmployee);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, canNavigate, onSelectEmployee, prevEmployee, nextEmployee]);

  if (!employee) return null;

  const isStamped = Boolean(employee.cfdi && employee.cfdi.status === "timbrado");
  const { perceptions, deductions } = buildPayrollReceiptLines(employee);
  const resolvedFiscal: CompanyPayrollFiscalInfo = companyFiscal ?? {
    legalName: companyName,
  };
  const dailySalary =
    employee.dailySalary ?? (employee.monthlySalary ? employee.monthlySalary / 30 : 0);

  const handlePrint = () => {
    try {
      openPrintablePayrollReceipts({
        employees: [employee],
        companyFiscal: resolvedFiscal,
        periodName,
        startDate: startDate || "",
        endDate: endDate || "",
        periodType,
        periodNumber,
        receiptsPerPage: 1,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "No se pudo abrir la vista de impresión.";
      toast.error("Error al imprimir recibo", { description: message });
    }
  };

  const handleDownloadXml = () => {
    if (!employee.cfdi?.xml) {
      toast.error("El XML no está disponible", {
        description: "Esta nómina aún no ha sido timbrada ante el SAT.",
      });
      return;
    }

    const blob = new Blob([employee.cfdi.xml], { type: "application/xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CFDI_Nomina_${employee.employeeName.replace(/\s+/g, "_")}_${employee.cfdi.uuid.slice(0, 8)}.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success("XML CFDI 4.0 Descargado", {
      description: `Folio fiscal: ${employee.cfdi.uuid.slice(0, 8)}...`,
    });
  };

  const hasFacturapiInvoice = Boolean(
    isStamped && employee.cfdi?.facturapiInvoiceId && !employee.id.startsWith("pay-")
  );

  const handleDownloadOfficialPdf = async () => {
    setIsDownloadingPdf(true);
    try {
      const res = await getPayrollItemOfficialDownloadUrlAction({
        itemId: employee.id,
        format: "pdf",
      });
      if (!res.success || !res.data) {
        toast.error("No se pudo obtener el PDF oficial", {
          description: res.error || "Intenta nuevamente.",
        });
        return;
      }
      window.open(res.data.url, "_blank", "noopener,noreferrer");
      toast.success("PDF oficial CFDI 4.0 generado", {
        description: `Archivo: ${res.data.filename}`,
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleSendByEmail = async () => {
    setIsSendingEmail(true);
    try {
      const res = await sendPayrollItemByEmailAction({ itemId: employee.id });
      if (!res.success || !res.data) {
        toast.error("No se pudo enviar el recibo por correo", {
          description: res.error || "Verifica el correo del colaborador.",
        });
        return;
      }
      toast.success("Recibo enviado por correo", {
        description: `Enviado a ${res.data.email}`,
      });
    } finally {
      setIsSendingEmail(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[660px] rounded-2xl p-6 bg-card border-border max-h-[90vh] overflow-y-auto">
        <DialogHeader className="space-y-2 text-left pb-3 border-b border-border">
          <div className="flex items-center justify-between gap-3 flex-wrap pr-8">
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs font-semibold">
                Recibo de Nómina
              </Badge>
              {isStamped ? (
                <CompanyStatusBadge
                  status="success"
                  label="Timbrado SAT 4.0"
                  icon={ShieldCheck}
                />
              ) : (
                <CompanyStatusBadge status="warning" label="Sin Timbrar" />
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="h-8 px-2.5 text-xs gap-1"
              >
                <Printer className="size-3.5" />
                <span>Imprimir</span>
              </Button>
              {hasFacturapiInvoice && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isDownloadingPdf}
                  onClick={handleDownloadOfficialPdf}
                  className="h-8 px-2.5 text-xs gap-1"
                >
                  {isDownloadingPdf ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Download className="size-3.5 text-primary" />
                  )}
                  <span>PDF SAT</span>
                </Button>
              )}
              {isStamped && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadXml}
                  className="h-8 px-2.5 text-xs gap-1"
                >
                  <FileCode className="size-3.5 text-primary" />
                  <span>XML SAT</span>
                </Button>
              )}
              {hasFacturapiInvoice && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isSendingEmail}
                  onClick={handleSendByEmail}
                  className="h-8 px-2.5 text-xs gap-1"
                >
                  {isSendingEmail ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Mail className="size-3.5 text-primary" />
                  )}
                  <span>Enviar correo</span>
                </Button>
              )}
              {isStamped && onCancelCfdi && !employee.id.startsWith("pay-") && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setCancelReason("02");
                    setReplacementUuid("");
                    setCancelDialogOpen(true);
                  }}
                  className="h-8 px-2.5 text-xs gap-1 border-destructive/30 text-destructive hover:text-destructive"
                >
                  <XCircle className="size-3.5" />
                  <span>Cancelar CFDI</span>
                </Button>
              )}
              {(employee.cfdi?.status === "error" || employee.cfdi?.status === "cancelado") &&
                onRetryStampItem &&
                !employee.id.startsWith("pay-") && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isRetryingStamp}
                    onClick={async () => {
                      setIsRetryingStamp(true);
                      try {
                        await onRetryStampItem(employee.id);
                      } finally {
                        setIsRetryingStamp(false);
                      }
                    }}
                    className="h-8 px-2.5 text-xs gap-1"
                  >
                    {isRetryingStamp ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="size-3.5 text-primary" />
                    )}
                    <span>Re-timbrar SAT</span>
                  </Button>
                )}
            </div>
          </div>

          <DialogTitle className="text-lg font-bold text-foreground tracking-tight">
            {employee.employeeCode ? `${employee.employeeCode} · ` : ""}
            {employee.employeeName}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {employee.jobTitle} · {employee.department} · Periodo: {periodName}
          </DialogDescription>

          {canNavigate && onSelectEmployee && (
            <div className="flex items-center justify-between gap-2 pt-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!prevEmployee}
                onClick={() => prevEmployee && onSelectEmployee(prevEmployee)}
                className="min-h-9 px-2.5 text-xs gap-1 border-border/60 shadow-none"
              >
                <ChevronLeft className="size-3.5" />
                <span>Anterior</span>
              </Button>
              <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                {`Recibo ${currentIndex + 1} de ${employees.length} · Usa ← →`}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!nextEmployee}
                onClick={() => nextEmployee && onSelectEmployee(nextEmployee)}
                className="min-h-9 px-2.5 text-xs gap-1 border-border/60 shadow-none"
              >
                <span>Siguiente</span>
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
          )}
        </DialogHeader>

        <div className="space-y-4 pt-1 text-xs">
          {/* Encabezado Patronal y Ficha Fiscal del Colaborador (estilo Nominax) */}
          <div className="p-3.5 rounded-xl bg-muted/40 border border-border space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div className="space-y-0.5">
                <span className="text-[11px] text-muted-foreground font-medium block">
                  Empresa Pagadora
                </span>
                <span className="font-semibold text-foreground block">
                  {resolvedFiscal.legalName}
                </span>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground font-mono">
                  {resolvedFiscal.rfc && <span>RFC: {resolvedFiscal.rfc}</span>}
                  {resolvedFiscal.imssPatronalRegistry && (
                    <span>Reg. Patronal IMSS: {resolvedFiscal.imssPatronalRegistry}</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-4 sm:text-right">
                <div>
                  <span className="text-[11px] text-muted-foreground font-medium block">
                    {periodNumber ? `Periodo #${periodNumber}` : "Días Pagados"}
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {employee.daysWorked} días
                  </span>
                </div>
                {employee.bankAccount && (
                  <div>
                    <span className="text-[11px] text-muted-foreground font-medium block">
                      Cuenta de Dispersión
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {employee.bankAccount.bankName} ••••{employee.bankAccount.clabe.slice(-4)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <Separator />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div>
                <span className="text-muted-foreground block">CURP</span>
                <span className="font-mono font-medium text-foreground">
                  {employee.curp || "—"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">Afil. IMSS (NSS)</span>
                <span className="font-mono font-medium text-foreground">
                  {employee.nss || "—"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">Fecha Ingreso</span>
                <span className="font-medium text-foreground tabular-nums">
                  {employee.hireDate || "—"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">Salario Diario / SBC</span>
                <span className="font-medium text-foreground tabular-nums">
                  {`${formatMXN(dailySalary)} / ${formatMXN(employee.sbcDaily ?? 0)}`}
                </span>
              </div>
            </div>
          </div>

          {/* Estado de error o procesamiento PAC */}
          {employee.cfdi?.status === "error" && (
            <div className="p-3.5 rounded-xl bg-destructive/5 border border-destructive/30 space-y-1">
              <p className="font-semibold text-destructive text-xs">
                Error de timbrado PAC{employee.cfdi.errorCode ? ` (${employee.cfdi.errorCode})` : ""}
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {employee.cfdi.errorMessage ||
                  "El PAC rechazó el timbre fiscal. Verifica RFC, CURP, código postal fiscal y clave de estado del colaborador."}
              </p>
            </div>
          )}

          {employee.cfdi?.status === "procesando" && (
            <div className="p-3.5 rounded-xl bg-muted/50 border border-border space-y-1">
              <p className="font-semibold text-foreground text-xs">
                Timbrado en proceso en Facturapi (HTTP 202)
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                El comprobante fue aceptado por Facturapi y está en recuperación/timbrado ante el SAT. No lo vuelvas a emitir hasta recibir el estado final.
              </p>
            </div>
          )}

          {/* Timbre Fiscal SAT 4.0 */}
          {isStamped && employee.cfdi && (
            <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-primary text-xs">
                  <ShieldCheck className="size-4" />
                  <span>Timbre Fiscal Digital SAT (CFDI 4.0)</span>
                </div>
                {employee.cfdi.qrCode && (
                  <a
                    href={employee.cfdi.qrCode}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-medium text-primary hover:underline flex items-center gap-1"
                  >
                    <span>Verificar en SAT</span>
                    <ExternalLink className="size-3" />
                  </a>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono text-muted-foreground">
                <div>
                  <span className="font-sans font-semibold text-foreground block">
                    Folio Fiscal (UUID)
                  </span>
                  <span className="break-all select-all text-primary">{employee.cfdi.uuid}</span>
                </div>
                <div>
                  <span className="font-sans font-semibold text-foreground block">
                    Fecha de Certificación
                  </span>
                  <span>{employee.cfdi.stampDate || "Inmediata"}</span>
                </div>
                <div>
                  <span className="font-sans font-semibold text-foreground block">
                    RFC Proveedor PAC
                  </span>
                  <span>{employee.cfdi.pacRfc || "SAT970701NN3"}</span>
                </div>
                <div>
                  <span className="font-sans font-semibold text-foreground block">
                    Sello Digital SAT
                  </span>
                  <span className="truncate block max-w-[240px]">
                    {employee.cfdi.satSeal || "N/A"}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Desglose Percepciones vs Deducciones con claves estándar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Percepciones */}
            <div className="p-4 rounded-xl bg-muted/30 border border-border space-y-2.5 flex flex-col justify-between">
              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  Percepciones
                </h4>

                <div className="space-y-1.5 text-xs tabular-nums">
                  {perceptions.map((line) => (
                    <div key={line.code} className="flex justify-between gap-2">
                      <span className="text-muted-foreground">
                        <span className="font-mono text-[10px] mr-1.5 text-muted-foreground/80">
                          {line.code}
                        </span>
                        {line.label}
                      </span>
                      <span className="font-medium text-foreground">
                        {formatMXN(line.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2.5 border-t border-border flex justify-between font-semibold text-foreground tabular-nums">
                <span>Total Percepciones</span>
                <span>{formatMXN(employee.totalPerceptions)}</span>
              </div>
            </div>

            {/* Deducciones */}
            <div className="p-4 rounded-xl bg-muted/30 border border-border space-y-2.5 flex flex-col justify-between">
              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold text-destructive uppercase tracking-wider">
                  Deducciones
                </h4>

                <div className="space-y-1.5 text-xs tabular-nums">
                  {deductions.length === 0 ? (
                    <span className="text-muted-foreground">Sin deducciones en el periodo</span>
                  ) : (
                    deductions.map((line) => (
                      <div key={line.code} className="flex justify-between gap-2">
                        <span className="text-muted-foreground">
                          <span className="font-mono text-[10px] mr-1.5 text-muted-foreground/80">
                            {line.code}
                          </span>
                          {line.label}
                        </span>
                        <span
                          className={
                            line.amount < 0
                              ? "font-medium text-primary"
                              : "font-medium text-destructive"
                          }
                        >
                          {line.amount < 0 ? formatMXN(line.amount) : `-${formatMXN(line.amount)}`}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="pt-2.5 border-t border-border flex justify-between font-semibold text-destructive tabular-nums">
                <span>Total Deducciones</span>
                <span>-{formatMXN(employee.totalDeductions)}</span>
              </div>
            </div>
          </div>

          {/* Base fiscal e integración (trazabilidad) */}
          {(employee.taxableBase !== undefined || employee.sbcDaily !== undefined) && (
            <div className="p-3.5 rounded-xl bg-muted/30 border border-border space-y-2">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Base Fiscal & Integración IMSS
              </span>
              <Separator />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] tabular-nums">
                <div>
                  <span className="text-muted-foreground block">Exento Art. 93</span>
                  <span className="font-semibold text-foreground">
                    {formatMXN(employee.exemptAmount ?? 0)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Base Gravable</span>
                  <span className="font-semibold text-foreground">
                    {formatMXN(employee.taxableBase ?? 0)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Subsidio Empleo</span>
                  <span className="font-semibold text-primary">
                    {formatMXN(employee.employmentSubsidy ?? 0)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">
                    {`SBC (${employee.integrationFactor ?? 1.0493}x)`}
                  </span>
                  <span className="font-semibold text-foreground">
                    {formatMXN(employee.sbcDaily ?? 0)}/día
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Neto a Dispersar */}
          <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Neto a Dispersar al Colaborador
              </span>
              <div className="text-2xl font-bold text-primary tabular-nums">
                {formatMXN(employee.netPayEstimated)} MXN
              </div>
            </div>
            <CheckCircle2 className="size-7 text-primary shrink-0" />
          </div>

          {/* Leyenda legal de conformidad (estilo recibo físico Nominax) */}
          <p className="text-[11px] text-muted-foreground leading-relaxed px-1">
            {PAYROLL_RECEIPT_LEGAL_DISCLAIMER}
          </p>
        </div>

        <DialogFooter className="pt-3 border-t border-border flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cerrar Recibo
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* AlertDialog de Cancelación CFDI 4.0 con Motivos SAT */}
      <AlertDialog
        open={cancelDialogOpen}
        onOpenChange={(open) => !isCancelling && setCancelDialogOpen(open)}
      >
        <AlertDialogContent className="sm:max-w-md rounded-2xl p-6 border border-border/60">
          <AlertDialogHeader className="text-left space-y-1.5">
            <AlertDialogTitle className="text-lg font-semibold tracking-tight text-destructive">
              Cancelar CFDI 4.0 ante el SAT
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              {`Se solicitará la cancelación del folio ${employee.cfdi?.uuid ?? ""} de ${employee.employeeName}.`}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-3 text-xs">
            <div className="space-y-1.5">
              <Label htmlFor="sat-cancel-reason" className="text-xs font-medium">
                Motivo oficial SAT
              </Label>
              <Select
                value={cancelReason}
                onValueChange={(val) =>
                  val && setCancelReason(val as "01" | "02" | "03" | "04")
                }
              >
                <SelectTrigger id="sat-cancel-reason" className="w-full min-h-10 rounded-lg border-border/60">
                  <SelectValue>{SAT_CANCEL_REASONS[cancelReason]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(SAT_CANCEL_REASONS) as Array<"01" | "02" | "03" | "04">).map(
                    (key) => (
                      <SelectItem key={key} value={key}>
                        {SAT_CANCEL_REASONS[key]}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>

            {cancelReason === "01" && (
              <div className="space-y-2.5">
                <div className="rounded-lg border border-primary/25 bg-primary/5 p-3 space-y-2">
                  <p className="text-[11px] text-foreground leading-relaxed">
                    <strong>Sustitución guiada en 1 clic:</strong> emite primero el nuevo CFDI
                    sustituto y cancela automáticamente el anterior ante el SAT con motivo{" "}
                    <code>01</code>.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="default"
                    disabled={isCancelling || isReplacingCfdi}
                    onClick={async () => {
                      setIsReplacingCfdi(true);
                      try {
                        const res = await replaceAndCancelPayrollItemCfdiAction({
                          itemId: employee.id,
                        });
                        if (!res.success || !res.data) {
                          toast.error("Error en sustitución SAT 01", {
                            description: res.error || "No se pudo sustituir el CFDI.",
                          });
                          return;
                        }
                        toast.success("CFDI sustituido y anterior cancelado (SAT 01)", {
                          description: `Nuevo folio: ${res.data.newUuid.slice(0, 8)}... · Acuse: ${res.data.acuseFolio}`,
                        });
                        setCancelDialogOpen(false);
                        onOpenChange(false);
                      } finally {
                        setIsReplacingCfdi(false);
                      }
                    }}
                    className="w-full h-9 text-xs gap-1.5"
                  >
                    {isReplacingCfdi ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="size-3.5" />
                    )}
                    <span>Emitir sustituto y cancelar anterior (SAT 01)</span>
                  </Button>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sat-replacement-uuid" className="text-xs font-medium">
                    O ingresa manualmente un UUID sustituto ya emitido
                  </Label>
                  <Input
                    id="sat-replacement-uuid"
                    type="text"
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    value={replacementUuid}
                    onChange={(e) => setReplacementUuid(e.target.value)}
                    className="font-mono text-xs min-h-10 border-border/60"
                  />
                </div>
              </div>
            )}
          </div>

          <AlertDialogFooter className="gap-2 pt-2">
            <AlertDialogCancel disabled={isCancelling} className="min-h-10 sm:min-h-9">
              Volver
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isCancelling || (cancelReason === "01" && !replacementUuid.trim())}
              onClick={async (e) => {
                e.preventDefault();
                if (!onCancelCfdi) return;
                setIsCancelling(true);
                try {
                  const ok = await onCancelCfdi(
                    employee.id,
                    cancelReason,
                    cancelReason === "01" ? replacementUuid.trim() : undefined
                  );
                  if (ok) {
                    setCancelDialogOpen(false);
                  }
                } finally {
                  setIsCancelling(false);
                }
              }}
              className="min-h-10 sm:min-h-9 bg-destructive text-destructive-foreground hover:bg-destructive/90 gap-1.5"
            >
              {isCancelling ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Cancelando...</span>
                </>
              ) : (
                <>
                  <XCircle className="size-3.5" />
                  <span>Confirmar Cancelación</span>
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
