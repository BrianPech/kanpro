"use client";

import React, { useEffect, useState } from "react";
import { DollarSign } from "@/components/ui/icons";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PayrollEmployeeItem } from "../../types/payroll";

interface AdjustPayrollItemModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  employee: PayrollEmployeeItem | null;
  onAdjust: (
    employeeId: string,
    bonusPunctuality: number,
    bonusAttendance: number,
    bonusPerformance: number
  ) => void;
}

export function AdjustPayrollItemModal({
  isOpen,
  onOpenChange,
  employee,
  onAdjust,
}: AdjustPayrollItemModalProps) {
  const [punctuality, setPunctuality] = useState(employee?.punctualityBonus || 0);
  const [attendance, setAttendance] = useState(employee?.attendanceBonus || 0);
  const [performance, setPerformance] = useState(employee?.performanceBonus || 0);

  useEffect(() => {
    setPunctuality(employee?.punctualityBonus || 0);
    setAttendance(employee?.attendanceBonus || 0);
    setPerformance(employee?.performanceBonus || 0);
  }, [employee]);

  if (!employee) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onAdjust(employee.employeeId, punctuality, attendance, performance);
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px] rounded-2xl p-6 bg-card border-border">
        <form onSubmit={handleSave} className="space-y-4">
          <DialogHeader className="space-y-1.5 text-left">
            <div className="flex items-center gap-1.5 text-primary font-semibold text-xs uppercase tracking-wider">
              <DollarSign className="size-3.5" />
              <span>Ajuste de Pre-Nómina</span>
            </div>
            <DialogTitle className="text-lg font-bold text-foreground">
              Bonos & Incentivos · {employee.employeeName}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Ajusta las compensaciones extraordinarias para este periodo.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">
                Bono de Puntualidad (MXN)
              </Label>
              <Input
                type="number"
                min="0"
                step="50"
                value={punctuality}
                onChange={(e) => setPunctuality(parseFloat(e.target.value) || 0)}
                className="tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">
                Bono de Asistencia (MXN)
              </Label>
              <Input
                type="number"
                min="0"
                step="50"
                value={attendance}
                onChange={(e) => setAttendance(parseFloat(e.target.value) || 0)}
                className="tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">
                Comisiones / Bono de Desempeño (MXN)
              </Label>
              <Input
                type="number"
                min="0"
                step="100"
                value={performance}
                onChange={(e) => setPerformance(parseFloat(e.target.value) || 0)}
                className="tabular-nums"
              />
            </div>
          </div>

          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit">Aplicar a Pre-Nómina</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
