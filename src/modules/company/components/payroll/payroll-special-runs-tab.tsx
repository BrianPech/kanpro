"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Loader2, Sparkles, Users } from "@/components/ui/icons";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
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
import { toast } from "sonner";
import { createSpecialPayrollRunAction } from "../../actions/payroll";
import { AnnualIsrAdjustmentPanel } from "./annual-isr-adjustment-panel";
import {
  Table,
  TableBody,
  TableCell,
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
import { cn } from "@/lib/utils";
import { PayrollEmployeeItem } from "../../types/payroll";
import { formatMXN, LFT_MIN_AGUINALDO_DAYS, roundCurrency } from "../../utils/payroll-calculator";
import {
  calculateLFTVacationDays,
  LFT_VACATION_PREMIUM_RATE,
} from "../../utils/vacation-calculator";

type SpecialRunType = "aguinaldo" | "ptu" | "prima_vacacional";

interface PayrollSpecialRunsTabProps {
  employees: PayrollEmployeeItem[];
  umaDiaria: number;
  periodEndDate: string;
}

export function PayrollSpecialRunsTab({
  employees,
  umaDiaria,
  periodEndDate,
}: PayrollSpecialRunsTabProps) {
  const router = useRouter();
  const [runType, setRunType] = useState<SpecialRunType>("aguinaldo");
  const [aguinaldoDays, setAguinaldoDays] = useState<number>(LFT_MIN_AGUINALDO_DAYS);
  const [ptuPool, setPtuPool] = useState<number>(100000);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const rows = useMemo(() => {
    const safeAguinaldoDays = Math.max(LFT_MIN_AGUINALDO_DAYS, aguinaldoDays);
    const totalSalaryWeight = employees.reduce(
      (acc, emp) => acc + Math.max(0, emp.monthlySalary ?? emp.baseSalaryPeriod * 2),
      0
    );

    return employees.map((emp) => {
      const monthly = Math.max(0, emp.monthlySalary ?? emp.baseSalaryPeriod * 2);
      const daily = monthly / 30;
      const seniority = emp.hireDate
        ? calculateLFTVacationDays(emp.hireDate, periodEndDate)
        : null;
      const vacDays = seniority?.currentYearEntitlement || 12;

      if (runType === "aguinaldo") {
        const gross = roundCurrency(daily * safeAguinaldoDays);
        const exempt = roundCurrency(Math.min(gross, umaDiaria * 30));
        return {
          emp,
          detail: `${safeAguinaldoDays} días (Art. 87 LFT)`,
          gross,
          exempt,
          taxable: roundCurrency(Math.max(0, gross - exempt)),
        };
      }

      if (runType === "prima_vacacional") {
        const gross = roundCurrency(daily * vacDays * LFT_VACATION_PREMIUM_RATE);
        const exempt = roundCurrency(Math.min(gross, umaDiaria * 15));
        return {
          emp,
          detail: `25% sobre ${vacDays} días (Art. 80 LFT)`,
          gross,
          exempt,
          taxable: roundCurrency(Math.max(0, gross - exempt)),
        };
      }

      // PTU: 50% días (igualitario estimado) + 50% proporcional a salario (Art. 123 LFT)
      const count = Math.max(1, employees.length);
      const daysPart = (ptuPool * 0.5) / count;
      const salaryPart =
        totalSalaryWeight > 0 ? (ptuPool * 0.5 * monthly) / totalSalaryWeight : 0;
      const rawPtu = daysPart + salaryPart;
      const threeMonthCap = monthly * 3;
      const gross = roundCurrency(threeMonthCap > 0 ? Math.min(rawPtu, threeMonthCap) : rawPtu);
      const exempt = roundCurrency(Math.min(gross, umaDiaria * 15));
      return {
        emp,
        detail: "50% días / 50% salario (tope 3 meses)",
        gross,
        exempt,
        taxable: roundCurrency(Math.max(0, gross - exempt)),
      };
    });
  }, [employees, runType, aguinaldoDays, ptuPool, umaDiaria, periodEndDate]);

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, r) => ({
          gross: roundCurrency(acc.gross + r.gross),
          exempt: roundCurrency(acc.exempt + r.exempt),
          taxable: roundCurrency(acc.taxable + r.taxable),
        }),
        { gross: 0, exempt: 0, taxable: 0 }
      ),
    [rows]
  );

  const runOptions: Array<{
    key: SpecialRunType;
    title: string;
    subtitle: string;
    deadline: string;
  }> = [
    {
      key: "aguinaldo",
      title: "Aguinaldo",
      subtitle: "Mínimo 15 días de salario · exento 30 UMA",
      deadline: "Límite 20 Dic",
    },
    {
      key: "ptu",
      title: "Reparto de PTU",
      subtitle: "50% días + 50% salarios · tope 3 meses",
      deadline: "Límite 30 May",
    },
    {
      key: "prima_vacacional",
      title: "Prima Vacacional",
      subtitle: "25% sobre días Art. 76 · exento 15 UMA",
      deadline: "Por aniversario",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Selector de corrida especial */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {runOptions.map((opt) => {
          const active = runType === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => setRunType(opt.key)}
              className={cn(
                "text-left p-4 rounded-xl border transition-all bg-card hover:border-primary/50 cursor-pointer",
                active ? "border-primary ring-1 ring-primary/30 bg-primary/5" : "border-border"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-foreground">{opt.title}</span>
                <Badge variant={active ? "default" : "secondary"} className="text-[11px]">
                  {opt.deadline}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-1">{opt.subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* Parámetros + resumen */}
      <Card className="p-4 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          {runType === "aguinaldo" && (
            <div className="space-y-1.5 w-48">
              <Label className="text-xs font-medium text-foreground">
                Días de aguinaldo (mín. 15)
              </Label>
              <Input
                type="number"
                min={LFT_MIN_AGUINALDO_DAYS}
                max={90}
                value={aguinaldoDays}
                onChange={(e) =>
                  setAguinaldoDays(Math.max(LFT_MIN_AGUINALDO_DAYS, Number(e.target.value) || 15))
                }
                className="tabular-nums"
              />
            </div>
          )}

          {runType === "ptu" && (
            <div className="space-y-1.5 w-56">
              <Label className="text-xs font-medium text-foreground">
                Utilidad a repartir (MXN)
              </Label>
              <Input
                type="number"
                min={0}
                step={1000}
                value={ptuPool}
                onChange={(e) => setPtuPool(Math.max(0, Number(e.target.value) || 0))}
                className="tabular-nums"
              />
            </div>
          )}

          {runType === "prima_vacacional" && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Calendar className="size-4 text-primary shrink-0" />
              <span>
                Calculada con los días de vacaciones vigentes por antigüedad (Art. 76 LFT) al 25%.
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-5 flex-wrap text-right tabular-nums">
          <div>
            <span className="text-[11px] text-muted-foreground block">Total Bruto</span>
            <span className="text-base font-bold text-foreground">{formatMXN(totals.gross)}</span>
          </div>
          <div>
            <span className="text-[11px] text-muted-foreground block">Exento Art. 93</span>
            <span className="text-base font-semibold text-primary">{formatMXN(totals.exempt)}</span>
          </div>
          <div>
            <span className="text-[11px] text-muted-foreground block">Base Gravable</span>
            <span className="text-base font-semibold text-foreground">
              {formatMXN(totals.taxable)}
            </span>
          </div>
          <Button
            size="sm"
            variant="default"
            disabled={employees.length === 0 || isCreating}
            onClick={() => setConfirmOpen(true)}
            className="min-h-11 sm:min-h-9 gap-1.5"
          >
            {isCreating ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Creando...</span>
              </>
            ) : (
              <>
                <Sparkles className="size-3.5" />
                <span>Crear Corrida Especial</span>
              </>
            )}
          </Button>
        </div>
      </Card>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => !isCreating && setConfirmOpen(open)}
      >
        <AlertDialogContent className="sm:max-w-md rounded-2xl p-6 border border-border/60">
          <AlertDialogHeader className="text-left space-y-1.5">
            <AlertDialogTitle className="text-lg font-semibold tracking-tight">
              Crear corrida especial en borrador
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs sm:text-sm text-muted-foreground">
              Se generará un periodo extraordinario listo para revisar, dispersar y timbrar ante el
              SAT.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 space-y-2 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Tipo de proceso</span>
              <span className="font-semibold text-foreground">
                {runOptions.find((o) => o.key === runType)?.title}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Colaboradores</span>
              <span className="font-medium text-foreground">{rows.length}</span>
            </div>
            <Separator className="bg-border/60" />
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Exento Art. 93</span>
              <span className="font-medium text-primary">{formatMXN(totals.exempt)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Base Gravable</span>
              <span className="font-medium text-foreground">{formatMXN(totals.taxable)}</span>
            </div>
            <Separator className="bg-border/60" />
            <div className="flex items-center justify-between text-sm pt-0.5">
              <span className="font-semibold text-foreground">Total Bruto</span>
              <span className="font-bold text-primary">{formatMXN(totals.gross)} MXN</span>
            </div>
          </div>

          <AlertDialogFooter className="gap-2 pt-1">
            <AlertDialogCancel disabled={isCreating} className="min-h-11 sm:min-h-9">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isCreating}
              onClick={async (e) => {
                e.preventDefault();
                setIsCreating(true);
                try {
                  const res = await createSpecialPayrollRunAction({
                    runType,
                    periodEndDate,
                    aguinaldoDays: runType === "aguinaldo" ? aguinaldoDays : undefined,
                    ptuPool: runType === "ptu" ? ptuPool : undefined,
                    items: rows.map((r) => ({
                      employeeId: r.emp.employeeId,
                      employeeName: r.emp.employeeName,
                      jobTitle: r.emp.jobTitle,
                      department: r.emp.department,
                      grossAmount: r.gross,
                      exemptAmount: r.exempt,
                      taxableAmount: r.taxable,
                      bankName: r.emp.bankAccount?.bankName || null,
                      clabe: r.emp.bankAccount?.clabe || null,
                    })),
                  });

                  if (!res.success || !res.data) {
                    toast.error("No se pudo crear la corrida especial", {
                      description: res.error,
                    });
                    return;
                  }

                  setConfirmOpen(false);
                  toast.success("Corrida especial creada", {
                    description: `${res.data.periodName} por ${formatMXN(res.data.totalGross)} MXN.`,
                  });
                  router.push(
                    `/dashboard/company/payroll?periodId=${encodeURIComponent(res.data.payrollId)}`
                  );
                } catch (err: unknown) {
                  toast.error("Error al crear corrida especial", {
                    description: err instanceof Error ? err.message : "Intenta nuevamente.",
                  });
                } finally {
                  setIsCreating(false);
                }
              }}
              className="min-h-11 sm:min-h-9 gap-1.5"
            >
              {isCreating ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Creando...</span>
                </>
              ) : (
                <>
                  <Sparkles className="size-4" />
                  <span>Confirmar y Crear</span>
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Tabla de simulación */}
      <Card className="overflow-hidden">
        {employees.length === 0 ? (
          <div className="p-8">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users className="size-5" />
                </EmptyMedia>
                <EmptyTitle>Sin colaboradores para simular corrida</EmptyTitle>
                <EmptyDescription>
                  Agrega colaboradores activos en Plantilla para estimar aguinaldo, PTU o prima
                  vacacional.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Colaborador</TableHead>
                  <TableHead>Criterio LFT</TableHead>
                  <TableHead className="text-right">Monto Bruto</TableHead>
                  <TableHead className="text-right">Exento Art. 93</TableHead>
                  <TableHead className="text-right">Gravado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(({ emp, detail, gross, exempt, taxable }) => (
                  <TableRow key={emp.id}>
                    <TableCell>
                      <div className="font-medium text-foreground">{emp.employeeName}</div>
                      <div className="text-xs text-muted-foreground">
                        {emp.jobTitle} · {emp.department}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{detail}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatMXN(gross)}
                    </TableCell>
                    <TableCell className="text-right text-primary font-medium tabular-nums">
                      {formatMXN(exempt)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatMXN(taxable)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      <AnnualIsrAdjustmentPanel
        defaultYear={Number(periodEndDate.slice(0, 4)) || new Date().getFullYear()}
      />
    </div>
  );
}
