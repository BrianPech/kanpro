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
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { PayrollEmployeeItem } from "../../types/payroll";
import type { InfonavitDiscountType } from "../../utils/payroll-calculator";

const INFONAVIT_TYPE_LABELS: Record<InfonavitDiscountType, string> = {
  porcentaje: "Porcentaje sobre SBC (%)",
  cuota_fija: "Cuota fija mensual (MXN)",
  vsm_uma: "Factor mensual en UMA / VSM",
};

const INFONAVIT_UNIT: Record<InfonavitDiscountType, string> = {
  porcentaje: "% SBC",
  cuota_fija: "MXN/mes",
  vsm_uma: "UMA/mes",
};

const CONTROL_CLASS =
  "h-10 rounded-lg border-border bg-background text-sm font-normal shadow-none";

export interface InfonavitAdjustmentPayload {
  enabled: boolean;
  creditNumber: string;
  discountType: InfonavitDiscountType;
  discountValue: number;
}

interface AdjustPayrollItemModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  employee: PayrollEmployeeItem | null;
  onAdjust: (
    employeeId: string,
    bonusPunctuality: number,
    bonusAttendance: number,
    bonusPerformance: number,
    infonavit?: InfonavitAdjustmentPayload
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

  const [infonavitEnabled, setInfonavitEnabled] = useState(Boolean(employee?.infonavitCredit));
  const [creditNumber, setCreditNumber] = useState(employee?.infonavitCredit?.creditNumber || "");
  const [discountType, setDiscountType] = useState<InfonavitDiscountType>(
    employee?.infonavitCredit?.discountType || "cuota_fija"
  );
  const [discountValue, setDiscountValue] = useState<number>(
    employee?.infonavitCredit?.discountValue || 0
  );

  useEffect(() => {
    setPunctuality(employee?.punctualityBonus || 0);
    setAttendance(employee?.attendanceBonus || 0);
    setPerformance(employee?.performanceBonus || 0);
    setInfonavitEnabled(Boolean(employee?.infonavitCredit));
    setCreditNumber(employee?.infonavitCredit?.creditNumber || "");
    setDiscountType(employee?.infonavitCredit?.discountType || "cuota_fija");
    setDiscountValue(employee?.infonavitCredit?.discountValue || 0);
  }, [employee]);

  if (!employee) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onAdjust(employee.employeeId, punctuality, attendance, performance, {
      enabled: infonavitEnabled,
      creditNumber: creditNumber.trim(),
      discountType,
      discountValue,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px] rounded-2xl p-6 bg-card border-border max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSave} className="space-y-4">
          <DialogHeader className="space-y-1.5 text-left">
            <div className="flex items-center gap-1.5 text-primary font-semibold text-xs uppercase tracking-wider">
              <DollarSign className="size-3.5" />
              <span>Ajuste de Pre-Nómina</span>
            </div>
            <DialogTitle className="text-lg font-bold text-foreground">
              Bonos & INFONAVIT · {employee.employeeName}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Ajusta bonos del periodo o configura la retención de crédito INFONAVIT del colaborador.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field className="gap-1.5">
              <FieldLabel className="text-xs font-medium">Puntualidad</FieldLabel>
              <InputGroup className={CONTROL_CLASS}>
                <InputGroupInput
                  type="number"
                  min="0"
                  step="50"
                  value={punctuality}
                  onChange={(e) => setPunctuality(parseFloat(e.target.value) || 0)}
                  className="tabular-nums"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupText className="text-[11px]">MXN</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
            </Field>

            <Field className="gap-1.5">
              <FieldLabel className="text-xs font-medium">Asistencia</FieldLabel>
              <InputGroup className={CONTROL_CLASS}>
                <InputGroupInput
                  type="number"
                  min="0"
                  step="50"
                  value={attendance}
                  onChange={(e) => setAttendance(parseFloat(e.target.value) || 0)}
                  className="tabular-nums"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupText className="text-[11px]">MXN</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
            </Field>

            <Field className="gap-1.5">
              <FieldLabel className="text-xs font-medium">Desempeño</FieldLabel>
              <InputGroup className={CONTROL_CLASS}>
                <InputGroupInput
                  type="number"
                  min="0"
                  step="100"
                  value={performance}
                  onChange={(e) => setPerformance(parseFloat(e.target.value) || 0)}
                  className="tabular-nums"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupText className="text-[11px]">MXN</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
            </Field>
          </div>

          <Separator />

          {/* Sección Crédito INFONAVIT */}
          <div className="space-y-3">
            <Field
              orientation="horizontal"
              className="justify-between rounded-xl border border-border bg-muted/20 p-3"
            >
              <FieldContent>
                <FieldLabel className="text-xs font-semibold">Crédito INFONAVIT activo</FieldLabel>
                <FieldDescription className="text-[11px]">
                  Retención según Aviso de Retención de Descuentos (Art. 110 LFT).
                </FieldDescription>
              </FieldContent>
              <Switch checked={infonavitEnabled} onCheckedChange={setInfonavitEnabled} />
            </Field>

            {infonavitEnabled && (
              <div className="space-y-3 pt-1">
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs font-medium">Modalidad de descuento</FieldLabel>
                  <Select
                    value={discountType}
                    onValueChange={(val) => val && setDiscountType(val as InfonavitDiscountType)}
                  >
                    <SelectTrigger className={`w-full ${CONTROL_CLASS}`}>
                      <SelectValue>{INFONAVIT_TYPE_LABELS[discountType]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cuota_fija">{INFONAVIT_TYPE_LABELS.cuota_fija}</SelectItem>
                      <SelectItem value="porcentaje">{INFONAVIT_TYPE_LABELS.porcentaje}</SelectItem>
                      <SelectItem value="vsm_uma">{INFONAVIT_TYPE_LABELS.vsm_uma}</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field className="gap-1.5">
                    <FieldLabel className="text-xs font-medium">Valor / Factor</FieldLabel>
                    <InputGroup className={CONTROL_CLASS}>
                      <InputGroupInput
                        type="number"
                        min="0"
                        step={discountType === "cuota_fija" ? "50" : "0.01"}
                        value={discountValue}
                        onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
                        className="tabular-nums"
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupText className="text-[11px]">
                          {INFONAVIT_UNIT[discountType]}
                        </InputGroupText>
                      </InputGroupAddon>
                    </InputGroup>
                  </Field>

                  <Field className="gap-1.5">
                    <FieldLabel className="text-xs font-medium">
                      No. de crédito (opcional, 10 dígitos)
                    </FieldLabel>
                    <Input
                      type="text"
                      maxLength={10}
                      placeholder="1234567890"
                      value={creditNumber}
                      onChange={(e) => setCreditNumber(e.target.value.replace(/\D/g, ""))}
                      className={`${CONTROL_CLASS} font-mono`}
                    />
                  </Field>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">Aplicar a Pre-Nómina</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
