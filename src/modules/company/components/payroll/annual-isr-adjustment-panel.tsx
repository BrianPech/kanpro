"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Sparkles } from "@/components/ui/icons";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  calculateAnnualIsrAdjustmentAction,
  createAnnualIsrPayrollRunAction,
} from "../../actions/payroll";
import type { AnnualIsrAdjustmentSummary } from "../../utils/annual-isr-adjustment";
import { formatMXN } from "../../utils/payroll-calculator";

const EXCLUSION_LABELS: Record<string, string> = {
  ingresos_mayores_400k: "Ingresos > $400,000 (declara por su cuenta)",
  ingreso_posterior_enero: "Ingreso posterior al 1 de enero",
  baja_antes_diciembre: "Baja anterior al 1 de diciembre",
  aviso_declaracion_propia: "Aviso escrito de declaración propia",
};

export function AnnualIsrAdjustmentPanel({ defaultYear }: { defaultYear: number }) {
  const router = useRouter();
  const [fiscalYear, setFiscalYear] = useState(defaultYear);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreatingRun, setIsCreatingRun] = useState(false);
  const [summary, setSummary] = useState<AnnualIsrAdjustmentSummary | null>(null);

  const actionableCount =
    summary?.rows.filter(
      (r) => r.eligibleForEmployerCalculation && (r.outcome === "a_cargo" || r.outcome === "a_favor")
    ).length ?? 0;

  const handleCreateExtraordinaryRun = async () => {
    setIsCreatingRun(true);
    try {
      const res = await createAnnualIsrPayrollRunAction({ fiscalYear });
      if (!res.success || !res.data) {
        toast.error("No se pudo crear la corrida de Ajuste Anual", { description: res.error });
        return;
      }
      toast.success("Corrida extraordinaria de Ajuste Anual creada", {
        description: `${res.data.itemsCount} colaborador(es) listos para timbrar (CFDI tipo E).`,
      });
      router.push(`/dashboard/company/payroll?periodId=${encodeURIComponent(res.data.payrollId)}`);
    } finally {
      setIsCreatingRun(false);
    }
  };

  const handleCalculate = async () => {
    setIsLoading(true);
    try {
      const res = await calculateAnnualIsrAdjustmentAction({ fiscalYear });
      if (!res.success || !res.data) {
        toast.error("No se pudo calcular el ajuste anual", { description: res.error });
        return;
      }
      setSummary(res.data);
      if (res.data.totalEmployees === 0) {
        toast.info(`Sin nóminas dispersadas o timbradas en ${fiscalYear}`);
      } else {
        toast.success(`Ajuste Anual ISR ${fiscalYear} calculado`, {
          description: `${res.data.eligibleCount} obligados · ${res.data.excludedCount} excluidos Art. 97 LISR.`,
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (!summary || summary.rows.length === 0) return;
    const header =
      "Colaborador,RFC,Periodos,Ingreso_Bruto_Anual,Gravado_Anual,ISR_Retenido,ISR_Anual_Neto,Diferencia,Resultado,Clave_SAT,Exclusion";
    const lines = summary.rows.map((r) =>
      [
        `"${r.employeeName.replace(/"/g, '""')}"`,
        `"${r.rfc ?? ""}"`,
        r.periodsCount,
        r.annualGrossIncome.toFixed(2),
        r.annualTaxableIncome.toFixed(2),
        r.annualIsrWithheld.toFixed(2),
        r.annualIsrNet.toFixed(2),
        r.difference.toFixed(2),
        r.outcome,
        r.satConceptCode ?? "",
        `"${r.exclusionReason ? (EXCLUSION_LABELS[r.exclusionReason] ?? r.exclusionReason) : ""}"`,
      ].join(",")
    );
    const blob = new Blob([[header, ...lines].join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Ajuste_Anual_ISR_${summary.fiscalYear}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Ajuste Anual de ISR (Art. 97 y Art. 152 LISR)
          </h3>
          <p className="text-xs text-muted-foreground">
            Acumula percepciones gravadas, ISR retenido y subsidio del ejercicio para determinar
            saldos a cargo (SAT 002) o a favor (SAT 004).
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Ejercicio fiscal"
            value={fiscalYear}
            onChange={(e) => setFiscalYear(Number(e.target.value))}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
          >
            {[defaultYear, defaultYear - 1, defaultYear - 2].map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
          <Button size="sm" onClick={handleCalculate} disabled={isLoading} className="gap-1.5">
            {isLoading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Sparkles className="size-3.5" />
            )}
            <span>Calcular ajuste anual</span>
          </Button>
          {summary && summary.rows.length > 0 && (
            <>
              <Button size="sm" variant="outline" onClick={handleExportCsv} className="gap-1.5">
                <Download className="size-3.5" />
                <span>CSV</span>
              </Button>
              {actionableCount > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={isCreatingRun}
                  onClick={handleCreateExtraordinaryRun}
                  className="gap-1.5"
                >
                  {isCreatingRun ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="size-3.5" />
                  )}
                  <span>Generar corrida timbrable</span>
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {summary && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg border border-border p-3 bg-muted/20">
              <p className="text-muted-foreground">Obligados Art. 97</p>
              <p className="text-base font-semibold text-foreground">{summary.eligibleCount}</p>
            </div>
            <div className="rounded-lg border border-border p-3 bg-muted/20">
              <p className="text-muted-foreground">Excluidos</p>
              <p className="text-base font-semibold text-foreground">{summary.excludedCount}</p>
            </div>
            <div className="rounded-lg border border-border p-3 bg-muted/20">
              <p className="text-muted-foreground">Total a cargo (SAT 002)</p>
              <p className="text-base font-semibold text-foreground">
                {formatMXN(summary.totalToWithhold)}
              </p>
            </div>
            <div className="rounded-lg border border-border p-3 bg-muted/20">
              <p className="text-muted-foreground">Total a favor (SAT 004)</p>
              <p className="text-base font-semibold text-foreground">
                {formatMXN(summary.totalInFavor)}
              </p>
            </div>
          </div>

          {summary.rows.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead>Colaborador</TableHead>
                    <TableHead className="text-right">Gravado Anual</TableHead>
                    <TableHead className="text-right">ISR Retenido</TableHead>
                    <TableHead className="text-right">ISR Anual</TableHead>
                    <TableHead className="text-right">Diferencia</TableHead>
                    <TableHead>Estatus Art. 97</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.rows.map((r) => (
                    <TableRow key={r.employeeId}>
                      <TableCell>
                        <div className="font-medium text-foreground text-xs">{r.employeeName}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {r.rfc || "Sin RFC"} · {r.periodsCount} periodo(s)
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-xs font-mono">
                        {formatMXN(r.annualTaxableIncome)}
                      </TableCell>
                      <TableCell className="text-right text-xs font-mono">
                        {formatMXN(r.annualIsrWithheld)}
                      </TableCell>
                      <TableCell className="text-right text-xs font-mono">
                        {r.eligibleForEmployerCalculation ? formatMXN(r.annualIsrNet) : "—"}
                      </TableCell>
                      <TableCell className="text-right text-xs font-mono font-semibold">
                        {r.eligibleForEmployerCalculation ? formatMXN(r.difference) : "—"}
                      </TableCell>
                      <TableCell>
                        {r.outcome === "excluido" ? (
                          <Badge variant="secondary" className="text-[10px]">
                            {r.exclusionReason ? EXCLUSION_LABELS[r.exclusionReason] : "Excluido"}
                          </Badge>
                        ) : r.outcome === "a_cargo" ? (
                          <Badge variant="destructive" className="text-[10px]">
                            A cargo · SAT 002
                          </Badge>
                        ) : r.outcome === "a_favor" ? (
                          <Badge variant="default" className="text-[10px]">
                            A favor · SAT 004
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">
                            En cero
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
