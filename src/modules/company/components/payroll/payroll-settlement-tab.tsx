"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Receipt, FileText, Users, ChevronsUpDown, Loader2, ShieldCheck } from "@/components/ui/icons";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { toast } from "sonner";
import type { CompanyPayrollFiscalInfo, PayrollEmployeeItem } from "../../types/payroll";
import {
  calculateSettlementEstimate,
  formatMXN,
  type SettlementEstimateInput,
} from "../../utils/payroll-calculator";
import { openPrintableSettlementLetter } from "../../utils/payroll-receipt-exporter";
import { createSettlementPayrollRunAction } from "../../actions/payroll";

interface PayrollSettlementTabProps {
  employees: PayrollEmployeeItem[];
  salarioMinimoGeneral: number;
  umaDiaria?: number;
  defaultDate: string;
  companyName?: string;
  companyFiscal?: CompanyPayrollFiscalInfo;
}

const REASON_LABELS: Record<SettlementEstimateInput["reason"], string> = {
  renuncia: "Finiquito — Renuncia voluntaria",
  mutuo_acuerdo: "Finiquito — Mutuo acuerdo",
  despido_injustificado: "Liquidación — Despido injustificado",
};

export function PayrollSettlementTab({
  employees,
  salarioMinimoGeneral,
  umaDiaria = 117.31,
  defaultDate,
  companyName = "Mi Empresa",
  companyFiscal,
}: PayrollSettlementTabProps) {
  const router = useRouter();
  const [selectedEmpId, setSelectedEmpId] = useState<string>(employees[0]?.employeeId ?? "");
  const [employeePickerOpen, setEmployeePickerOpen] = useState(false);
  const [reason, setReason] = useState<SettlementEstimateInput["reason"]>("renuncia");
  const [terminationDate, setTerminationDate] = useState<string>(defaultDate);
  const [pendingWorkedDays, setPendingWorkedDays] = useState<number>(0);
  const [customVacationDays, setCustomVacationDays] = useState<string>("");
  const [isCreatingRun, setIsCreatingRun] = useState(false);

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.employeeId === selectedEmpId) ?? employees[0] ?? null,
    [employees, selectedEmpId]
  );

  const estimate = useMemo(() => {
    if (!selectedEmployee) return null;
    const monthlySalary = selectedEmployee.monthlySalary ?? selectedEmployee.baseSalaryPeriod * 2;
    const hireDate = selectedEmployee.hireDate || `${defaultDate.slice(0, 4)}-01-01`;
    const parsedVac =
      customVacationDays.trim() !== "" ? Math.max(0, Number(customVacationDays) || 0) : undefined;

    return calculateSettlementEstimate({
      monthlySalary,
      hireDate,
      terminationDate,
      reason,
      pendingWorkedDays,
      pendingVacationDays: parsedVac,
      salarioMinimoGeneral,
    });
  }, [
    selectedEmployee,
    defaultDate,
    terminationDate,
    reason,
    pendingWorkedDays,
    customVacationDays,
    salarioMinimoGeneral,
  ]);

  if (employees.length === 0) {
    return (
      <Card className="p-8">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users className="size-5" />
            </EmptyMedia>
            <EmptyTitle>Sin colaboradores disponibles</EmptyTitle>
            <EmptyDescription>
              Agrega colaboradores activos en Plantilla para calcular finiquitos o liquidaciones
              conforme a la LFT.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </Card>
    );
  }

  const isLiquidacion = reason === "despido_injustificado";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Columna izquierda: Entradas */}
      <Card className="p-5 lg:col-span-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-foreground">Datos de la Baja</h3>
            <p className="text-xs text-muted-foreground">
              Precarga sueldo mensual y fecha de ingreso del colaborador.
            </p>
          </div>
          <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Receipt className="size-4" />
          </div>
        </div>

        <Separator />

        <div className="space-y-3.5">
          <div>
            <Label htmlFor="settlement-employee-trigger" className="mb-1.5 block text-xs font-medium">
              Colaborador
            </Label>
            <div>
              <Popover open={employeePickerOpen} onOpenChange={setEmployeePickerOpen}>
                <PopoverTrigger
                  render={
                    <Button
                      id="settlement-employee-trigger"
                      type="button"
                      variant="outline"
                      role="combobox"
                      aria-expanded={employeePickerOpen}
                      className="w-full min-h-11 sm:min-h-10 justify-between rounded-lg border-border/60 bg-background px-3 text-sm font-normal shadow-none"
                    >
                      <span className="truncate">
                        {selectedEmployee
                          ? `${selectedEmployee.employeeName} — ${selectedEmployee.jobTitle}`
                          : "Seleccionar colaborador"}
                      </span>
                      <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground ml-2" />
                    </Button>
                  }
                />
                <PopoverContent
                  align="start"
                  className="w-[var(--anchor-width)] min-w-[260px] p-0 rounded-xl border border-border/60"
                >
                  <Command className="rounded-xl">
                    <CommandInput placeholder="Buscar por nombre, puesto o área..." />
                    <CommandList>
                      <CommandEmpty>No se encontraron colaboradores.</CommandEmpty>
                      <CommandGroup>
                        {employees.map((emp) => {
                          const isSelected = emp.employeeId === selectedEmployee?.employeeId;
                          return (
                            <CommandItem
                              key={emp.employeeId}
                              data-checked={isSelected}
                              value={`${emp.employeeName} ${emp.jobTitle} ${emp.department}`}
                              onSelect={() => {
                                setSelectedEmpId(emp.employeeId);
                                setEmployeePickerOpen(false);
                              }}
                              className="cursor-pointer"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-medium text-foreground truncate">
                                  {emp.employeeName}
                                </div>
                                <div className="text-xs text-muted-foreground truncate">
                                  {emp.jobTitle} · {emp.department}
                                </div>
                              </div>
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Tipo de separación</Label>
            <Select
              value={reason}
              onValueChange={(val) =>
                val && setReason(val as SettlementEstimateInput["reason"])
              }
            >
              <SelectTrigger className="w-full h-10 rounded-lg border-border bg-background">
                <SelectValue>{REASON_LABELS[reason]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="renuncia">{REASON_LABELS.renuncia}</SelectItem>
                <SelectItem value="mutuo_acuerdo">{REASON_LABELS.mutuo_acuerdo}</SelectItem>
                <SelectItem value="despido_injustificado">
                  {REASON_LABELS.despido_injustificado}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Fecha de baja</Label>
              <DatePicker
                value={terminationDate}
                placeholder="Selecciona fecha de baja"
                className="h-10 rounded-lg border-border bg-background"
                onChange={(val) => val && setTerminationDate(val)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Días trabajados pendientes</Label>
              <Input
                type="number"
                min={0}
                max={31}
                value={pendingWorkedDays}
                onChange={(e) => setPendingWorkedDays(Math.max(0, Number(e.target.value) || 0))}
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium">
              Días de vacaciones pendientes (vacío = proporcional automático)
            </Label>
            <Input
              type="number"
              min={0}
              step="0.5"
              placeholder="Cálculo proporcional LFT"
              value={customVacationDays}
              onChange={(e) => setCustomVacationDays(e.target.value)}
              className="tabular-nums"
            />
          </div>

          {selectedEmployee && (
            <div className="p-3 rounded-lg bg-muted/40 border border-border text-xs grid grid-cols-2 gap-2 tabular-nums">
              <div>
                <span className="text-muted-foreground block">Fecha de ingreso</span>
                <span className="font-medium text-foreground">
                  {selectedEmployee.hireDate || "No registrada (año en curso)"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">Salario diario</span>
                <span className="font-medium text-foreground">
                  {formatMXN(estimate?.dailySalary ?? 0)}
                </span>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Columna derecha: Desglose LFT en vivo */}
      <Card className="p-5 lg:col-span-7 flex flex-col justify-between space-y-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {isLiquidacion ? "Cálculo de Liquidación LFT" : "Cálculo de Finiquito LFT"}
              </h3>
              <p className="text-xs text-muted-foreground">
                Antigüedad: {estimate?.yearsOfService ?? 0} año(s) · Días laborados en el año:{" "}
                {estimate?.daysWorkedInYear ?? 0}
              </p>
            </div>
            <Badge variant={isLiquidacion ? "destructive" : "secondary"} className="text-xs">
              {isLiquidacion ? "Despido Injustificado" : "Finiquito Ordinario"}
            </Badge>
          </div>

          <Separator />

          {estimate && (
            <div className="space-y-2.5 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Salarios pendientes por pagar</span>
                <span className="font-medium text-foreground">
                  {formatMXN(estimate.pendingSalaryPay)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Aguinaldo proporcional (15 días mín.)</span>
                <span className="font-medium text-foreground">
                  {formatMXN(estimate.proportionalAguinaldo)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Vacaciones proporcionales / pendientes</span>
                <span className="font-medium text-foreground">
                  {formatMXN(estimate.vacationPay)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Prima vacacional (25% Art. 80)</span>
                <span className="font-medium text-foreground">
                  {formatMXN(estimate.vacationPremiumPay)}
                </span>
              </div>

              {(isLiquidacion || estimate.seniorityPremium > 0) && (
                <>
                  <Separator className="my-2" />
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Indemnización constitucional (3 meses · Art. 48)
                    </span>
                    <span className="font-medium text-foreground">
                      {formatMXN(estimate.constitutionalIndemnity)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      20 días por año de servicio (Art. 50)
                    </span>
                    <span className="font-medium text-foreground">
                      {formatMXN(estimate.twentyDaysPerYear)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Prima de antigüedad (12d/año, tope 2 SMG · Art. 162)
                    </span>
                    <span className="font-medium text-foreground">
                      {formatMXN(estimate.seniorityPremium)}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="space-y-3 pt-2">
          <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Total Bruto Estimado
              </span>
              <span className="text-2xl font-bold text-primary tabular-nums">
                {formatMXN(estimate?.totalGross ?? 0)} MXN
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={!selectedEmployee || !estimate || isCreatingRun}
                onClick={() => {
                  if (!selectedEmployee || !estimate) return;
                  try {
                    openPrintableSettlementLetter({
                      employee: selectedEmployee,
                      companyFiscal: companyFiscal ?? { legalName: companyName },
                      reason,
                      terminationDate,
                      estimate,
                    });
                  } catch (err: unknown) {
                    toast.error("No se pudo generar la carta finiquito", {
                      description: err instanceof Error ? err.message : "Intenta nuevamente.",
                    });
                  }
                }}
                className="min-h-11 sm:min-h-9 gap-1.5"
              >
                <FileText className="size-3.5" />
                <span>Carta Finiquito PDF</span>
              </Button>
              <Button
                size="sm"
                variant="default"
                disabled={!selectedEmployee || !estimate || estimate.totalGross <= 0 || isCreatingRun}
                onClick={async () => {
                  if (!selectedEmployee || !estimate) return;
                  setIsCreatingRun(true);
                  try {
                    const lastMonthlySalary =
                      selectedEmployee.monthlySalary ?? selectedEmployee.baseSalaryPeriod * 2;
                    const res = await createSettlementPayrollRunAction({
                      employeeId: selectedEmployee.employeeId,
                      employeeName: selectedEmployee.employeeName,
                      jobTitle: selectedEmployee.jobTitle,
                      department: selectedEmployee.department,
                      reason,
                      terminationDate,
                      workedYears: estimate.yearsOfService,
                      lastMonthlySalary: Math.max(1, lastMonthlySalary),
                      pendingSalary: estimate.pendingSalaryPay,
                      proportionalAguinaldo: estimate.proportionalAguinaldo,
                      pendingVacations: estimate.vacationPay,
                      vacationPremium: estimate.vacationPremiumPay,
                      constitutionalIndemnity: estimate.constitutionalIndemnity,
                      twentyDaysPerYear: estimate.twentyDaysPerYear,
                      seniorityPremium: estimate.seniorityPremium,
                      totalGross: estimate.totalGross,
                      umaDiaria,
                      bankName: selectedEmployee.bankAccount?.bankName ?? null,
                      clabe: selectedEmployee.bankAccount?.clabe ?? null,
                    });
                    if (!res.success || !res.data) {
                      toast.error("No se pudo crear la corrida de finiquito", {
                        description: res.error,
                      });
                      return;
                    }
                    toast.success("Corrida extraordinaria creada", {
                      description: `${res.data.periodName} lista para timbrar CFDI 4.0 (Nómina Extraordinaria).`,
                    });
                    router.push(`/dashboard/company/payroll?periodId=${res.data.payrollId}`);
                    router.refresh();
                  } catch (err: unknown) {
                    toast.error("Error al crear corrida de finiquito", {
                      description: err instanceof Error ? err.message : "Intenta nuevamente.",
                    });
                  } finally {
                    setIsCreatingRun(false);
                  }
                }}
                className="min-h-11 sm:min-h-9 gap-1.5"
              >
                {isCreatingRun ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="size-3.5" />
                )}
                <span>Generar corrida timbrable</span>
              </Button>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Estimación bruta previa a retención de ISR por separación (Art. 95 LISR). El tope de
            prima de antigüedad usa el salario mínimo vigente ({formatMXN(salarioMinimoGeneral)} ×
            2).
          </p>
        </div>
      </Card>
    </div>
  );
}
