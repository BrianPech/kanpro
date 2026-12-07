"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Calendar, Download, Settings, ShieldCheck, Users } from "@/components/ui/icons";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { PayrollEmployeeItem } from "../../types/payroll";
import type { FiscalParameterBundle } from "../../repositories/fiscal-parameters.repository";
import { formatMXN, roundCurrency } from "../../utils/payroll-calculator";
import {
  DEFAULT_ACCOUNTING_ACCOUNTS,
  generatePayrollAccountingPolicy,
  type AccountingAccountsConfig,
  type AccountingExportFormat,
} from "../../utils/payroll-accounting-exporter";
import { getCompanyAccountingAccountsAction } from "../../actions/payroll";
import { AccountingAccountsModal } from "./accounting-accounts-modal";
import { calculateEmployerPayrollCost } from "../../utils/employer-cost-calculator";
import { CompanyStatusBadge } from "../shared/company-status-badge";

interface PayrollReportsComplianceTabProps {
  employees: PayrollEmployeeItem[];
  periodName: string;
  periodEndDate: string;
  fiscalBundle?: FiscalParameterBundle | null;
}

export function PayrollReportsComplianceTab({
  employees,
  periodName,
  periodEndDate,
  fiscalBundle,
}: PayrollReportsComplianceTabProps) {
  const [isnRatePercent, setIsnRatePercent] = useState(3.0);
  const [accountingAccounts, setAccountingAccounts] = useState<AccountingAccountsConfig>(
    DEFAULT_ACCOUNTING_ACCOUNTS
  );
  const [accountsModalOpen, setAccountsModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getCompanyAccountingAccountsAction().then((res) => {
      if (!active || !res.success || !res.data) return;
      setAccountingAccounts(res.data);
    });
    return () => {
      active = false;
    };
  }, []);

  const employerCost = useMemo(
    () =>
      calculateEmployerPayrollCost({
        employees,
        umaDiaria: fiscalBundle?.uma_diaria?.value.diaria ?? 113.14,
        isnRatePercent,
      }),
    [employees, fiscalBundle, isnRatePercent]
  );

  const handleDownloadAccountingPolicy = (format: AccountingExportFormat) => {
    if (employees.length === 0) {
      toast.error("No hay datos de nómina para exportar la póliza.");
      return;
    }
    const res = generatePayrollAccountingPolicy({
      employees,
      periodName,
      periodEndDate,
      format,
      accounts: accountingAccounts,
    });
    const blob = new Blob([res.content], { type: res.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = res.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Póliza ${format.toUpperCase()} descargada`, {
      description: `Cargos ${formatMXN(res.totalDebits)} = Abonos ${formatMXN(res.totalCredits)} (cuadrada).`,
    });
  };
  const departmentSummary = useMemo(() => {
    const map = new Map<
      string,
      { department: string; count: number; gross: number; isr: number; imss: number; net: number }
    >();

    for (const emp of employees) {
      const dept = emp.department || "Operaciones";
      const existing = map.get(dept) ?? {
        department: dept,
        count: 0,
        gross: 0,
        isr: 0,
        imss: 0,
        net: 0,
      };
      existing.count += 1;
      existing.gross = roundCurrency(existing.gross + emp.totalPerceptions);
      existing.isr = roundCurrency(existing.isr + emp.isrEstimated);
      existing.imss = roundCurrency(existing.imss + emp.imssDeduction);
      existing.net = roundCurrency(existing.net + emp.netPayEstimated);
      map.set(dept, existing);
    }

    return Array.from(map.values()).sort((a, b) => b.gross - a.gross);
  }, [employees]);

  const handleDownloadAccountingCsv = () => {
    if (departmentSummary.length === 0) {
      toast.error("No hay datos de nómina para exportar la póliza.");
      return;
    }

    const header = "Departamento,Colaboradores,Percepciones_Brutas,ISR_Retenido,IMSS_Obrero,Neto_Pagar";
    const lines = departmentSummary.map(
      (d) =>
        `"${d.department.replace(/"/g, '""')}",${d.count},${d.gross.toFixed(2)},${d.isr.toFixed(2)},${d.imss.toFixed(2)},${d.net.toFixed(2)}`
    );
    const blob = new Blob([[header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Poliza_Contable_${periodEndDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success("Póliza contable descargada", {
      description: `Resumen por departamento de ${periodName}.`,
    });
  };

  const monthNum = Number(periodEndDate.slice(5, 7)) || 1;
  const obligations: Array<{
    title: string;
    dueLabel: string;
    basis: string;
    status: "info" | "warning" | "success";
    statusLabel: string;
  }> = [
    {
      title: "Entero mensual de retenciones de ISR",
      dueLabel: "Día 17 del mes siguiente",
      basis: "Art. 96 LISR · SAT",
      status: "info",
      statusLabel: "Mensual",
    },
    {
      title: "Pago de cuotas obrero-patronales IMSS / SUA",
      dueLabel: "Día 17 del mes siguiente",
      basis: "Art. 39 LSS · IMSS",
      status: "info",
      statusLabel: "Mensual",
    },
    {
      title: "Pago de Aguinaldo anual (mín. 15 días)",
      dueLabel: "Antes del 20 de diciembre",
      basis: "Art. 87 LFT",
      status: monthNum >= 11 ? "warning" : "success",
      statusLabel: monthNum >= 11 ? "Próximo" : "Programado",
    },
    {
      title: "Reparto de Utilidades (PTU)",
      dueLabel: "Antes del 30 de mayo (PM)",
      basis: "Art. 122 LFT",
      status: monthNum === 4 || monthNum === 5 ? "warning" : "success",
      statusLabel: monthNum === 4 || monthNum === 5 ? "Próximo" : "Programado",
    },
  ];

  const fiscalRows = useMemo(() => {
    if (!fiscalBundle) return [];
    const list: Array<{
      name: string;
      summary: string;
      vigencia: string;
      version: string;
      fuente: string;
    }> = [];

    if (fiscalBundle.uma_diaria) {
      const r = fiscalBundle.uma_diaria;
      list.push({
        name: "UMA (Unidad de Medida)",
        summary: `Diaria ${formatMXN(r.value.diaria)} · Mensual ${formatMXN(r.value.mensual)}`,
        vigencia: `${r.vigenciaDesde} al ${r.vigenciaHasta ?? "vigente"}`,
        version: r.version,
        fuente: r.fuente,
      });
    }
    if (fiscalBundle.salario_minimo_general) {
      const r = fiscalBundle.salario_minimo_general;
      list.push({
        name: "Salario Mínimo General",
        summary: `General ${formatMXN(r.value.general)} · Frontera ${formatMXN(r.value.frontera_norte)}`,
        vigencia: `${r.vigenciaDesde} al ${r.vigenciaHasta ?? "vigente"}`,
        version: r.version,
        fuente: r.fuente,
      });
    }
    if (fiscalBundle.subsidio_empleo_mensual) {
      const r = fiscalBundle.subsidio_empleo_mensual;
      list.push({
        name: "Subsidio al Empleo",
        summary: `${formatMXN(r.value.monto_mensual)}/mes · Tope ${formatMXN(r.value.tope_ingresos_mensual)}`,
        vigencia: `${r.vigenciaDesde} al ${r.vigenciaHasta ?? "vigente"}`,
        version: r.version,
        fuente: r.fuente,
      });
    }
    for (const [key, label] of [
      ["isr_brackets_semanal", "Tarifa ISR Semanal (Art. 96)"],
      ["isr_brackets_quincenal", "Tarifa ISR Quincenal (Art. 96)"],
      ["isr_brackets_mensual", "Tarifa ISR Mensual (Art. 96)"],
    ] as const) {
      const r = fiscalBundle[key];
      if (r) {
        list.push({
          name: label,
          summary: `${r.value.length} rangos (1.92% a 35%)`,
          vigencia: `${r.vigenciaDesde} al ${r.vigenciaHasta ?? "vigente"}`,
          version: r.version,
          fuente: r.fuente,
        });
      }
    }
    return list;
  }, [fiscalBundle]);

  return (
    <div className="space-y-4">
      {/* Calendario de obligaciones */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Calendario de Obligaciones Fiscales
            </h3>
            <p className="text-xs text-muted-foreground">
              Avisos clave de cumplimiento laboral y fiscal para RH.
            </p>
          </div>
          <Calendar className="size-4 text-muted-foreground" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {obligations.map((ob) => (
            <div
              key={ob.title}
              className="p-3 rounded-xl border border-border bg-muted/20 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground truncate">{ob.title}</p>
                <p className="text-[11px] text-muted-foreground">
                  {ob.dueLabel} · {ob.basis}
                </p>
              </div>
              <CompanyStatusBadge status={ob.status} label={ob.statusLabel} />
            </div>
          ))}
        </div>
      </Card>

      {/* Costo Patronal Real (Carga Social: IMSS + RCV + INFONAVIT 5% + ISN) */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Costo Patronal Real (Carga Social) — {periodName}
            </h3>
            <p className="text-xs text-muted-foreground">
              Estimación de costo total empresa: nómina bruta + IMSS patronal + RCV + INFONAVIT 5% + ISN estatal.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="isn-rate-input" className="text-xs text-muted-foreground">
              ISN Estatal (%):
            </label>
            <input
              id="isn-rate-input"
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={isnRatePercent}
              onChange={(e) => setIsnRatePercent(Math.max(0, Number(e.target.value) || 0))}
              className="h-8 w-20 rounded-md border border-input bg-background px-2 text-xs text-right font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="rounded-xl border border-border p-3 bg-muted/20">
            <p className="text-muted-foreground">Nómina Bruta</p>
            <p className="text-sm font-semibold text-foreground tabular-nums">
              {formatMXN(employerCost.totalGross)}
            </p>
          </div>
          <div className="rounded-xl border border-border p-3 bg-muted/20">
            <p className="text-muted-foreground">IMSS Patronal</p>
            <p className="text-sm font-semibold text-foreground tabular-nums">
              {formatMXN(employerCost.totalImssEmployer)}
            </p>
          </div>
          <div className="rounded-xl border border-border p-3 bg-muted/20">
            <p className="text-muted-foreground">RCV (Retiro+CyV)</p>
            <p className="text-sm font-semibold text-foreground tabular-nums">
              {formatMXN(employerCost.totalRcvEmployer)}
            </p>
          </div>
          <div className="rounded-xl border border-border p-3 bg-muted/20">
            <p className="text-muted-foreground">INFONAVIT (5%)</p>
            <p className="text-sm font-semibold text-foreground tabular-nums">
              {formatMXN(employerCost.totalInfonavitEmployer)}
            </p>
          </div>
          <div className="rounded-xl border border-border p-3 bg-muted/20">
            <p className="text-muted-foreground">ISN ({isnRatePercent}%)</p>
            <p className="text-sm font-semibold text-foreground tabular-nums">
              {formatMXN(employerCost.totalIsnTax)}
            </p>
          </div>
          <div className="rounded-xl border border-primary/30 p-3 bg-primary/5">
            <p className="text-primary font-medium">
              Costo Total (+{employerCost.averageLoadPercentage}%)
            </p>
            <p className="text-sm font-bold text-foreground tabular-nums">
              {formatMXN(employerCost.totalCompanyCost)}
            </p>
          </div>
        </div>
      </Card>

      {/* Costo por departamento y póliza contable */}
      <Card className="overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Costos por Departamento — {periodName}
            </h3>
            <p className="text-xs text-muted-foreground">
              Base para contabilidad y conciliación de póliza de nómina.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
            <Button
              size="sm"
              variant="outline"
              onClick={handleDownloadAccountingCsv}
              disabled={departmentSummary.length === 0}
              className="gap-1.5"
            >
              <Download className="size-3.5" />
              <span>CSV Depto.</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleDownloadAccountingPolicy("contpaqi")}
              disabled={employees.length === 0}
              className="gap-1.5"
            >
              <Download className="size-3.5" />
              <span>CONTPAQi (.TXT)</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleDownloadAccountingPolicy("coi")}
              disabled={employees.length === 0}
              className="gap-1.5"
            >
              <Download className="size-3.5" />
              <span>Aspel COI (.CSV)</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setAccountsModalOpen(true)}
              className="gap-1.5"
            >
              <Settings className="size-3.5" />
              <span>Cuentas</span>
            </Button>
          </div>
        </div>

        <AccountingAccountsModal
          open={accountsModalOpen}
          onOpenChange={setAccountsModalOpen}
          onSaved={setAccountingAccounts}
        />

        {departmentSummary.length === 0 ? (
          <div className="p-8">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users className="size-5" />
                </EmptyMedia>
                <EmptyTitle>Sin costos por departamento</EmptyTitle>
                <EmptyDescription>
                  No hay colaboradores en el periodo {periodName} para generar el desglose contable.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Departamento</TableHead>
                  <TableHead className="text-right">Personal</TableHead>
                  <TableHead className="text-right">Percepciones</TableHead>
                  <TableHead className="text-right">ISR Retenido</TableHead>
                  <TableHead className="text-right">IMSS Obrero</TableHead>
                  <TableHead className="text-right">Neto Dispersado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {departmentSummary.map((row) => (
                  <TableRow key={row.department}>
                    <TableCell className="font-medium text-foreground">{row.department}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.count}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMXN(row.gross)}</TableCell>
                    <TableCell className="text-right tabular-nums text-destructive">
                      {formatMXN(row.isr)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-destructive">
                      {formatMXN(row.imss)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-semibold text-primary">
                      {formatMXN(row.net)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {/* Visor de parámetros fiscales vigentes */}
      {fiscalRows.length > 0 && (
        <Card className="overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Parámetros Fiscales Vigentes ({periodEndDate})
              </h3>
              <p className="text-xs text-muted-foreground">
                Catálogo versionado aplicado en el cálculo de este periodo (`fiscal_parameters`).
              </p>
            </div>
            <Badge variant="outline" className="gap-1 text-xs">
              <ShieldCheck className="size-3.5 text-primary" />
              <span>Solo lectura</span>
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Parámetro</TableHead>
                  <TableHead>Valor vigente</TableHead>
                  <TableHead>Vigencia</TableHead>
                  <TableHead>Versión</TableHead>
                  <TableHead>Fuente</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fiscalRows.map((row) => (
                  <TableRow key={row.name}>
                    <TableCell className="font-medium text-foreground">{row.name}</TableCell>
                    <TableCell className="text-xs tabular-nums">{row.summary}</TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground">
                      {row.vigencia}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-[11px] font-mono">
                        {row.version}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{row.fuente}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}
    </div>
  );
}
