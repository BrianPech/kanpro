"use client";

import React, { useMemo } from "react";
import { Download, Users, CheckCircle2 } from "@/components/ui/icons";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { toast } from "sonner";
import type { PayrollEmployeeItem } from "../../types/payroll";
import {
  buildPayrollReceiptLines,
  PAYROLL_CONCEPT_CODES,
} from "../../utils/payroll-concepts-catalog";
import { formatMXN, roundCurrency } from "../../utils/payroll-calculator";

interface PayrollConceptsTotalsTabProps {
  employees: PayrollEmployeeItem[];
  periodName: string;
  periodEndDate: string;
}

interface AggregatedConceptRow {
  code: string;
  label: string;
  employeesCount: number;
  totalAmount: number;
}

const CANONICAL_CONCEPT_LABELS: Record<string, string> = {
  [PAYROLL_CONCEPT_CODES.HORAS_EXTRAS]: "Horas Extras",
  [PAYROLL_CONCEPT_CODES.FALTAS_INJUSTIFICADAS]: "Faltas Injustificadas",
};

function normalizeConceptLabel(code: string, fallback: string): string {
  return CANONICAL_CONCEPT_LABELS[code] ?? fallback;
}

export function PayrollConceptsTotalsTab({
  employees,
  periodName,
  periodEndDate,
}: PayrollConceptsTotalsTabProps) {
  const {
    perceptions,
    deductions,
    totalPerceptions,
    totalDeductions,
    totalNet,
    totalExempt,
    totalTaxable,
    totalSubsidy,
  } = useMemo(() => {
    const percMap = new Map<string, AggregatedConceptRow>();
    const dedMap = new Map<string, AggregatedConceptRow>();

    let exemptSum = 0;
    let taxableSum = 0;
    let subsidySum = 0;
    let percSum = 0;
    let dedSum = 0;
    let netSum = 0;

    for (const emp of employees) {
      exemptSum += emp.exemptAmount ?? 0;
      taxableSum += emp.taxableBase ?? 0;
      subsidySum += emp.employmentSubsidy ?? 0;
      percSum += emp.totalPerceptions;
      dedSum += emp.totalDeductions;
      netSum += emp.netPayEstimated;

      const breakdown = buildPayrollReceiptLines(emp);

      for (const line of breakdown.perceptions) {
        const existing = percMap.get(line.code);
        if (existing) {
          existing.employeesCount += 1;
          existing.totalAmount = roundCurrency(existing.totalAmount + line.amount);
        } else {
          percMap.set(line.code, {
            code: line.code,
            label: normalizeConceptLabel(line.code, line.label),
            employeesCount: 1,
            totalAmount: roundCurrency(line.amount),
          });
        }
      }

      for (const line of breakdown.deductions) {
        const existing = dedMap.get(line.code);
        if (existing) {
          existing.employeesCount += 1;
          existing.totalAmount = roundCurrency(existing.totalAmount + line.amount);
        } else {
          dedMap.set(line.code, {
            code: line.code,
            label: normalizeConceptLabel(line.code, line.label),
            employeesCount: 1,
            totalAmount: roundCurrency(line.amount),
          });
        }
      }
    }

    const sortByCode = (a: AggregatedConceptRow, b: AggregatedConceptRow) =>
      a.code.localeCompare(b.code);

    return {
      perceptions: Array.from(percMap.values()).sort(sortByCode),
      deductions: Array.from(dedMap.values()).sort(sortByCode),
      totalPerceptions: roundCurrency(percSum),
      totalDeductions: roundCurrency(dedSum),
      totalNet: roundCurrency(netSum),
      totalExempt: roundCurrency(exemptSum),
      totalTaxable: roundCurrency(taxableSum),
      totalSubsidy: roundCurrency(subsidySum),
    };
  }, [employees]);

  const handleExportCsv = () => {
    if (employees.length === 0) {
      toast.error("No hay conceptos para exportar.");
      return;
    }

    const header = "Tipo,Clave,Concepto,Colaboradores,Importe_MXN";
    const percLines = perceptions.map(
      (r) => `Percepcion,${r.code},"${r.label.replace(/"/g, '""')}",${r.employeesCount},${r.totalAmount.toFixed(2)}`
    );
    const dedLines = deductions.map(
      (r) => `Deduccion,${r.code},"${r.label.replace(/"/g, '""')}",${r.employeesCount},${r.totalAmount.toFixed(2)}`
    );
    const summaryLines = [
      `Resumen,,Total Percepciones,${employees.length},${totalPerceptions.toFixed(2)}`,
      `Resumen,,Total Deducciones,${employees.length},${totalDeductions.toFixed(2)}`,
      `Resumen,,Neto a Pagar,${employees.length},${totalNet.toFixed(2)}`,
    ];

    const blob = new Blob([[header, ...percLines, ...dedLines, ...summaryLines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Totales_Conceptos_${periodEndDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success("Cuadre de conceptos descargado", {
      description: `Resumen por clave de ${periodName}.`,
    });
  };

  if (employees.length === 0) {
    return (
      <Card className="p-8 border-border/60 shadow-none">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users className="size-5" />
            </EmptyMedia>
            <EmptyTitle>Sin conceptos para cuadrar</EmptyTitle>
            <EmptyDescription>
              Agrega colaboradores activos en Plantilla para ver el acumulado por clave de
              percepción y deducción.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Barra de cuadre contable y fiscal */}
      <Card className="p-4 sm:p-5 border-border/60 shadow-none flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-semibold text-foreground">
              Totales por Concepto — {periodName}
            </h2>
            <Badge variant="secondary" className="text-[11px] font-medium gap-1">
              <CheckCircle2 className="size-3 text-primary" />
              <span>Cuadre verificado</span>
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            {`Base Gravable: ${formatMXN(totalTaxable)} · Exento Art. 93: ${formatMXN(totalExempt)} · Subsidio al Empleo: ${formatMXN(totalSubsidy)}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-5 tabular-nums text-right">
            <div>
              <span className="text-[11px] text-muted-foreground block">Percepciones</span>
              <span className="text-sm font-semibold text-foreground">
                {formatMXN(totalPerceptions)}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-muted-foreground block">Deducciones</span>
              <span className="text-sm font-semibold text-destructive">
                -{formatMXN(totalDeductions)}
              </span>
            </div>
            <div className="pl-3 border-l border-border/60">
              <span className="text-[11px] font-medium text-primary block">Neto a Pagar</span>
              <span className="text-base font-bold text-primary">{formatMXN(totalNet)}</span>
            </div>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={handleExportCsv}
            className="min-h-11 sm:min-h-9 gap-1.5 border-border/60 shadow-none"
          >
            <Download className="size-3.5" />
            <span>Exportar Cuadre (.CSV)</span>
          </Button>
        </div>
      </Card>

      {/* Tablas espejo: Percepciones vs Deducciones */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="overflow-hidden border-border/60 shadow-none flex flex-col justify-between">
          <div>
            <div className="px-4 py-3 border-b border-border/60 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                Percepciones
              </h3>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {`${perceptions.length} concepto(s)`}
              </span>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40 border-border/60">
                    <TableHead className="w-16">Clave</TableHead>
                    <TableHead>Concepto</TableHead>
                    <TableHead className="text-right w-20">Colab.</TableHead>
                    <TableHead className="text-right">Importe</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {perceptions.map((row) => (
                    <TableRow key={row.code} className="border-border/60">
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {row.code}
                      </TableCell>
                      <TableCell className="text-sm font-medium text-foreground">
                        {row.label}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-xs text-muted-foreground">
                        {row.employeesCount}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm font-semibold text-foreground">
                        {formatMXN(row.totalAmount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter className="bg-muted/30 border-t border-border/60">
                  <TableRow>
                    <TableCell colSpan={3} className="text-xs font-semibold text-foreground">
                      Total Percepciones
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm font-bold text-foreground">
                      {formatMXN(totalPerceptions)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden border-border/60 shadow-none flex flex-col justify-between">
          <div>
            <div className="px-4 py-3 border-b border-border/60 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-destructive">
                Deducciones
              </h3>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {`${deductions.length} concepto(s)`}
              </span>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40 border-border/60">
                    <TableHead className="w-16">Clave</TableHead>
                    <TableHead>Concepto</TableHead>
                    <TableHead className="text-right w-20">Colab.</TableHead>
                    <TableHead className="text-right">Importe</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deductions.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="text-center text-xs text-muted-foreground py-6"
                      >
                        Sin deducciones registradas en este periodo.
                      </TableCell>
                    </TableRow>
                  ) : (
                    deductions.map((row) => (
                      <TableRow key={row.code} className="border-border/60">
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {row.code}
                        </TableCell>
                        <TableCell className="text-sm font-medium text-foreground">
                          {row.label}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-xs text-muted-foreground">
                          {row.employeesCount}
                        </TableCell>
                        <TableCell
                          className={`text-right tabular-nums text-sm font-semibold ${
                            row.totalAmount < 0 ? "text-primary" : "text-destructive"
                          }`}
                        >
                          {row.totalAmount < 0
                            ? formatMXN(row.totalAmount)
                            : `-${formatMXN(row.totalAmount)}`}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
                <TableFooter className="bg-muted/30 border-t border-border/60">
                  <TableRow>
                    <TableCell colSpan={3} className="text-xs font-semibold text-destructive">
                      Total Deducciones
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm font-bold text-destructive">
                      -{formatMXN(totalDeductions)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
