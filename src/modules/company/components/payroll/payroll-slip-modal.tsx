"use client";

import React from "react";
import {
  Printer,
  CheckCircle2,
  ShieldCheck,
  FileCode,
  ExternalLink,
} from "@/components/ui/icons";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { PayrollEmployeeItem } from "../../types/payroll";
import { CompanyStatusBadge } from "../shared/company-status-badge";

interface PayrollSlipModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  employee: PayrollEmployeeItem | null;
  periodName: string;
  companyName?: string;
}

function formatMXN(amount: number): string {
  return `$${amount.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function PayrollSlipModal({
  isOpen,
  onOpenChange,
  employee,
  periodName,
  companyName = "K'anPro Solutions S.A. de C.V.",
}: PayrollSlipModalProps) {
  if (!employee) return null;

  const isStamped = Boolean(employee.cfdi && employee.cfdi.status === "timbrado");

  const handlePrint = () => {
    window.print();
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

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="h-8 px-2.5 text-xs gap-1"
              >
                <Printer className="size-3.5" />
                <span>Imprimir</span>
              </Button>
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
            </div>
          </div>

          <DialogTitle className="text-lg font-bold text-foreground tracking-tight">
            {employee.employeeName}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {employee.jobTitle} · {employee.department} · Periodo: {periodName}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-1 text-xs">
          {/* Encabezado Empresa y Cuenta */}
          <div className="p-3.5 rounded-xl bg-muted/40 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-[11px] text-muted-foreground font-medium block">
                Empresa Pagadora
              </span>
              <span className="font-semibold text-foreground">{companyName}</span>
            </div>
            <div className="flex items-center gap-4 sm:text-right">
              <div>
                <span className="text-[11px] text-muted-foreground font-medium block">
                  Días Pagados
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

          {/* Desglose Percepciones vs Deducciones */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Percepciones */}
            <div className="p-4 rounded-xl bg-muted/30 border border-border space-y-2.5 flex flex-col justify-between">
              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  Percepciones
                </h4>

                <div className="space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Sueldo Base Periodo</span>
                    <span className="font-medium text-foreground">
                      {formatMXN(employee.baseSalaryPeriod)}
                    </span>
                  </div>

                  {employee.overtimeHours > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">
                        {`Horas Extra (+${employee.overtimeHours}h)`}
                      </span>
                      <span className="font-medium text-foreground">
                        +{formatMXN(employee.overtimePay)}
                      </span>
                    </div>
                  )}

                  {employee.punctualityBonus > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Bono de Puntualidad</span>
                      <span className="font-medium text-foreground">
                        +{formatMXN(employee.punctualityBonus)}
                      </span>
                    </div>
                  )}

                  {employee.attendanceBonus > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Bono de Asistencia</span>
                      <span className="font-medium text-foreground">
                        +{formatMXN(employee.attendanceBonus)}
                      </span>
                    </div>
                  )}

                  {employee.performanceBonus > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Bono de Desempeño</span>
                      <span className="font-medium text-foreground">
                        +{formatMXN(employee.performanceBonus)}
                      </span>
                    </div>
                  )}

                  {(employee.vacationPremiumPay ?? 0) > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Prima Vacacional (25%)</span>
                      <span className="font-medium text-foreground">
                        +{formatMXN(employee.vacationPremiumPay ?? 0)}
                      </span>
                    </div>
                  )}

                  {(employee.imssComplementPay ?? 0) > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Complemento IMSS</span>
                      <span className="font-medium text-foreground">
                        +{formatMXN(employee.imssComplementPay ?? 0)}
                      </span>
                    </div>
                  )}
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
                  {employee.unjustifiedAbsences > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">
                        {`Faltas Injustificadas (${employee.unjustifiedAbsences}d)`}
                      </span>
                      <span className="font-medium text-destructive">
                        -{formatMXN(employee.absenceDeductions)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">IMSS Cuota Obrera (2.375%)</span>
                    <span className="font-medium text-destructive">
                      -{formatMXN(employee.imssDeduction)}
                    </span>
                  </div>

                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">ISR Art. 96 a Pagar</span>
                    <span className="font-medium text-destructive">
                      -{formatMXN(employee.isrEstimated)}
                    </span>
                  </div>

                  {(employee.infonavitDeduction ?? 0) > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Crédito INFONAVIT</span>
                      <span className="font-medium text-destructive">
                        -{formatMXN(employee.infonavitDeduction ?? 0)}
                      </span>
                    </div>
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
    </Dialog>
  );
}
