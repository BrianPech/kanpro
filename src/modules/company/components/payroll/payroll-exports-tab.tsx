"use client";

import React from "react";
import {
  Building2,
  Download,
  FileSpreadsheet,
  Layers,
  ShieldCheck,
} from "@/components/ui/icons";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { PayrollEmployeeItem } from "../../types/payroll";
import type { BankLayoutType } from "../../utils/bank-layout-generator";
import { CompanyStatusBadge } from "../shared/company-status-badge";

interface PayrollExportsTabProps {
  employees: PayrollEmployeeItem[];
  onDownloadBankLayout: (layoutType: BankLayoutType) => void;
}

export function PayrollExportsTab({
  employees,
  onDownloadBankLayout,
}: PayrollExportsTabProps) {
  const validBankCount = employees.filter(
    (e) => e.bankAccount?.clabe && /^\d{18}$/.test(e.bankAccount.clabe.trim())
  ).length;
  const missingBankCount = employees.length - validBankCount;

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
  ];

  return (
    <div className="space-y-4">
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
            <Badge variant="secondary" className="text-[11px]">
              Fase 3
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Generará el lote de movimientos afiliatorios del periodo con el Salario Base de
            Cotización integrado por antigüedad (Art. 27 LSS) para subir directo al portal IDSE.
          </p>
          <Button size="sm" variant="outline" disabled className="w-full gap-1.5">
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
            <Badge variant="secondary" className="text-[11px]">
              Fase 3
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Generará los archivos de incapacidades, ausentismos y créditos INFONAVIT del periodo
            para importar en el Sistema Único de Autodeterminación (SUA).
          </p>
          <Button size="sm" variant="outline" disabled className="w-full gap-1.5">
            <Building2 className="size-3.5" />
            <span>Exportar archivos SUA</span>
          </Button>
        </Card>
      </div>
    </div>
  );
}
