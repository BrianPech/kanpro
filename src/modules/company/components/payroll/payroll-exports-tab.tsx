"use client";

import React, { useState } from "react";
import {
  Building2,
  Download,
  FileSpreadsheet,
  Layers,
  Loader2,
  Mail,
  ShieldCheck,
} from "@/components/ui/icons";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  type CompanyPayrollFiscalInfo,
  type PayrollEmployeeItem,
} from "../../types/payroll";
import type { BankLayoutType } from "../../utils/bank-layout-generator";
import { CompanyStatusBadge } from "../shared/company-status-badge";
import { sendPayrollPeriodReceiptsByEmailAction } from "../../actions/payroll";
import { generateIdseDispmagFile } from "../../utils/idse-dispmag-exporter";
import { generateSuaExportBundle } from "../../utils/sua-exporter";

interface PayrollExportsTabProps {
  payrollId?: string;
  periodName?: string;
  periodStartDate?: string;
  periodEndDate?: string;
  companyFiscal?: CompanyPayrollFiscalInfo;
  employees: PayrollEmployeeItem[];
  onDownloadBankLayout: (layoutType: BankLayoutType) => void;
}

export function PayrollExportsTab({
  payrollId,
  periodName = "Periodo actual",
  periodStartDate = "",
  periodEndDate = "",
  companyFiscal,
  employees,
  onDownloadBankLayout,
}: PayrollExportsTabProps) {
  const [isSendingEmails, setIsSendingEmails] = useState(false);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);

  const validNssCount = employees.filter(
    (e) => e.nss && /^\d{11}$/.test(e.nss.replace(/\D/g, ""))
  ).length;
  const imssRegistry = companyFiscal?.imssPatronalRegistry?.trim() || "";

  const handleDownloadIdse = () => {
    if (!imssRegistry) {
      toast.error("Falta el Registro Patronal IMSS", {
        description: "Configura tu Registro Patronal en Datos Fiscales de la empresa para exportar IDSE.",
      });
      return;
    }
    const todayIso = periodEndDate || new Date().toISOString().slice(0, 10);
    const res = generateIdseDispmagFile({
      employees,
      imssPatronalRegistry: imssRegistry,
      movementDateIso: todayIso,
      movementType: "07",
    });
    if (res.includedCount === 0) {
      toast.error("No hay colaboradores listos para IDSE", {
        description: "Verifica que los colaboradores tengan NSS de 11 dígitos y SBC válido.",
      });
      return;
    }
    const blob = new Blob([res.content], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = res.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Lote IDSE (DISPMAG) descargado", {
      description: `${res.includedCount} colaborador(es) incluidos${res.skipped.length > 0 ? ` · ${res.skipped.length} omitido(s) por falta de NSS` : ""}.`,
    });
  };

  const handleDownloadSua = () => {
    if (!imssRegistry) {
      toast.error("Falta el Registro Patronal IMSS", {
        description: "Configura tu Registro Patronal en Datos Fiscales de la empresa para exportar SUA.",
      });
      return;
    }
    const startIso = periodStartDate || new Date().toISOString().slice(0, 10);
    const endIso = periodEndDate || startIso;
    const res = generateSuaExportBundle({
      employees,
      imssPatronalRegistry: imssRegistry,
      periodStartDate: startIso,
      periodEndDate: endIso,
    });
    if (res.insuredCount === 0) {
      toast.error("No hay asegurados listos para SUA", {
        description: "Verifica que los colaboradores cuenten con NSS de 11 dígitos.",
      });
      return;
    }
    const blob = new Blob([new Uint8Array(res.zipBytes)], { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = res.zipFileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Paquete SUA (ASEG.TXT + MOVS.TXT) descargado", {
      description: `${res.insuredCount} asegurado(s) · ${res.movementsCount} incidencia(s)${res.skipped.length > 0 ? ` · ${res.skipped.length} omitido(s)` : ""}.`,
    });
  };

  const validBankCount = employees.filter(
    (e) => e.bankAccount?.clabe && /^\d{18}$/.test(e.bankAccount.clabe.trim())
  ).length;
  const missingBankCount = employees.length - validBankCount;

  const stampedCount = employees.filter(
    (e) => e.cfdi?.status === "timbrado"
  ).length;
  const hasPersistedPayroll = Boolean(
    payrollId && /^[0-9a-f-]{36}$/i.test(payrollId)
  );

  const handleBatchSendEmails = async () => {
    if (!hasPersistedPayroll || !payrollId) {
      toast.error("Dispersa y timbra el periodo antes de enviar recibos.");
      return;
    }
    setIsSendingEmails(true);
    try {
      const res = await sendPayrollPeriodReceiptsByEmailAction({ payrollId });
      if (!res.success || !res.data) {
        toast.error("No se pudieron enviar los recibos", {
          description: res.error || "Intenta nuevamente.",
        });
        return;
      }
      const { sentCount, skippedCount, failedCount } = res.data;
      if (failedCount > 0) {
        toast.warning("Envío masivo completado con incidencias", {
          description: `${sentCount} enviados · ${skippedCount} omitidos (sin correo/timbre) · ${failedCount} con error.`,
        });
      } else {
        toast.success("Recibos enviados por correo", {
          description: `${sentCount} recibo(s) enviados en ${periodName}${skippedCount > 0 ? ` (${skippedCount} omitido(s) sin correo)` : ""}.`,
        });
      }
    } finally {
      setIsSendingEmails(false);
    }
  };

  const handleDownloadZip = async () => {
    if (!hasPersistedPayroll || !payrollId) {
      toast.error("Dispersa y timbra el periodo para descargar el ZIP.");
      return;
    }
    setIsDownloadingZip(true);
    try {
      const response = await fetch(`/api/company/payroll/${payrollId}/receipts-zip`, {
        method: "GET",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error("No se pudo generar el ZIP de recibos", {
          description: body?.error || `Error HTTP ${response.status}`,
        });
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="([^"]+)"/);
      a.download = match?.[1] || `Recibos_CFDI_${periodName.replace(/\s+/g, "_")}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("ZIP de recibos CFDI descargado", {
        description: `${stampedCount} recibo(s) empaquetados (PDF + XML).`,
      });
    } catch (error) {
      toast.error("Error al descargar ZIP", {
        description: error instanceof Error ? error.message : "Intenta nuevamente.",
      });
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const bankFormats: Array<{
    type: BankLayoutType;
    name: string;
    format: string;
    description: string;
  }> = [
    {
      type: "csv_universal",
      name: "CSV Universal (Banca / Excel)",
      format: ".CSV",
      description: "Compatible con portales bancarios y conciliación contable.",
    },
    {
      type: "bbva",
      name: "BBVA Empresas",
      format: ".TXT",
      description: "Layout estándar de dispersión masiva BBVA México.",
    },
    {
      type: "banorte",
      name: "Banorte B-Net",
      format: ".TXT",
      description: "Formato de pagos de nómina para Banorte en Línea.",
    },
    {
      type: "stp",
      name: "STP SPEI Masivo",
      format: ".CSV",
      description: "Dispersión interbancaria SPEI por clave CLABE.",
    },
    {
      type: "santander",
      name: "Santander Enlace / H2H",
      format: ".TXT",
      description: "Layout de dispersión de nómina Santander México.",
    },
    {
      type: "citibanamex",
      name: "Citibanamex BancaNet",
      format: ".TXT",
      description: "Layout D empresarial para pagos masivos Citibanamex.",
    },
    {
      type: "hsbc",
      name: "HSBCnet Empresas",
      format: ".CSV",
      description: "Dispersión masiva MXN para portal HSBCnet.",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Bloque 0: Entrega Masiva de Recibos CFDI 4.0 */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Entrega Masiva de Recibos CFDI 4.0
            </h3>
            <p className="text-xs text-muted-foreground">
              Descarga el paquete ZIP oficial (PDF + XML) del periodo o envía todos los recibos timbrados por correo.
            </p>
          </div>
          <CompanyStatusBadge
            status={stampedCount > 0 ? "success" : "warning"}
            label={`${stampedCount} recibo(s) timbrado(s)`}
          />
        </div>

        <Separator />

        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            variant="default"
            disabled={!hasPersistedPayroll || stampedCount === 0 || isDownloadingZip}
            onClick={handleDownloadZip}
            className="gap-1.5"
          >
            {isDownloadingZip ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Download className="size-3.5" />
            )}
            <span>Descargar ZIP (PDF + XML)</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!hasPersistedPayroll || stampedCount === 0 || isSendingEmails}
            onClick={handleBatchSendEmails}
            className="gap-1.5"
          >
            {isSendingEmails ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Mail className="size-3.5" />
            )}
            <span>Enviar recibos por correo</span>
          </Button>
        </div>
      </Card>

      {/* Bloque 1: Dispersión Bancaria */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Dispersión Bancaria de Nómina
            </h3>
            <p className="text-xs text-muted-foreground">
              Genera archivos listos para carga en banca empresarial o dispersión SPEI.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <CompanyStatusBadge status="success" label={`${validBankCount} con CLABE válida`} />
            {missingBankCount > 0 && (
              <CompanyStatusBadge status="warning" label={`${missingBankCount} excluido(s)`} />
            )}
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {bankFormats.map((item) => (
            <div
              key={item.type}
              className="p-3.5 rounded-xl border border-border bg-muted/20 flex items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-foreground truncate">{item.name}</span>
                  <Badge variant="outline" className="text-[10px] font-mono">
                    {item.format}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground truncate">{item.description}</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={validBankCount === 0}
                onClick={() => onDownloadBankLayout(item.type)}
                className="shrink-0 gap-1.5"
              >
                <Download className="size-3.5" />
                <span>Descargar</span>
              </Button>
            </div>
          ))}
        </div>
      </Card>

      {/* Bloque 2 y 3: IDSE y SUA */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-lg bg-info text-info-foreground flex items-center justify-center shrink-0">
                <ShieldCheck className="size-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">IMSS — IDSE (DISPMAG)</h3>
                <p className="text-xs text-muted-foreground">
                  Altas, bajas y modificaciones de SBC
                </p>
              </div>
            </div>
            <CompanyStatusBadge
              status={validNssCount > 0 ? "success" : "warning"}
              label={`${validNssCount} con NSS`}
            />
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Genera el lote de movimientos afiliatorios (DISPMAG) del periodo con el Salario Base de
            Cotización integrado por antigüedad (Art. 27 LSS) para subir directo al portal IDSE.
          </p>
          <Button
            size="sm"
            variant="outline"
            disabled={validNssCount === 0}
            onClick={handleDownloadIdse}
            className="w-full gap-1.5"
          >
            <FileSpreadsheet className="size-3.5" />
            <span>Exportar lote IDSE (.TXT)</span>
          </Button>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Layers className="size-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">IMSS / INFONAVIT — SUA</h3>
                <p className="text-xs text-muted-foreground">
                  Cuotas obrero-patronales e incidencias
                </p>
              </div>
            </div>
            <CompanyStatusBadge
              status={validNssCount > 0 ? "success" : "warning"}
              label="ASEG + MOVS"
            />
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Genera el paquete ZIP con ASEG.TXT (asegurados + INFONAVIT) y MOVS.TXT (ausentismos e
            incapacidades IMSS) para importar directo en el SUA.
          </p>
          <Button
            size="sm"
            variant="outline"
            disabled={validNssCount === 0}
            onClick={handleDownloadSua}
            className="w-full gap-1.5"
          >
            <Building2 className="size-3.5" />
            <span>Exportar archivos SUA (.ZIP)</span>
          </Button>
        </Card>
      </div>
    </div>
  );
}
