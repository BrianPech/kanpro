"use client";

import React, { useEffect, useState } from "react";
import { DollarSign, Info, Loader2 } from "@/components/ui/icons";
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
  "min-h-11 sm:min-h-10 rounded-lg border-border/60 bg-background text-sm font-normal shadow-none";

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
  ) => Promise<boolean> | void;
}

function toInputString(val: number | undefined): string {
  if (val === undefined || !Number.isFinite(val) || val <= 0) return "";
  return String(val);
}

function sanitizeDecimalInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, "");
  const parts = cleaned.split(".");
  if (parts.length <= 2) return cleaned;
  return `${parts[0]}.${parts.slice(1).join("")}`;
}

function parseNonNegative(raw: string): number {
  if (!raw.trim()) return 0;
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return parsed;
}

export function AdjustPayrollItemModal({
  isOpen,
  onOpenChange,
  employee,
  onAdjust,
}: AdjustPayrollItemModalProps) {
  const [punctuality, setPunctuality] = useState(toInputString(employee?.punctualityBonus));
  const [attendance, setAttendance] = useState(toInputString(employee?.attendanceBonus));
  const [performance, setPerformance] = useState(toInputString(employee?.performanceBonus));

  const [infonavitEnabled, setInfonavitEnabled] = useState(Boolean(employee?.infonavitCredit));
  const [creditNumber, setCreditNumber] = useState(employee?.infonavitCredit?.creditNumber || "");
  const [discountType, setDiscountType] = useState<InfonavitDiscountType>(
    employee?.infonavitCredit?.discountType || "cuota_fija"
  );
  const [discountValue, setDiscountValue] = useState(
    toInputString(employee?.infonavitCredit?.discountValue)
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const syncKey = `${employee?.employeeId ?? ""}:${isOpen}`;
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);
  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    setPunctuality(toInputString(employee?.punctualityBonus));
    setAttendance(toInputString(employee?.attendanceBonus));
    setPerformance(toInputString(employee?.performanceBonus));
    setInfonavitEnabled(Boolean(employee?.infonavitCredit));
    setCreditNumber(employee?.infonavitCredit?.creditNumber || "");
    setDiscountType(employee?.infonavitCredit?.discountType || "cuota_fija");
    setDiscountValue(toInputString(employee?.infonavitCredit?.discountValue));
    setValidationError(null);
    setIsSaving(false);
  }

  if (!employee) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const parsedPunctuality = parseNonNegative(punctuality);
    const parsedAttendance = parseNonNegative(attendance);
    const parsedPerformance = parseNonNegative(performance);
    const parsedDiscountValue = parseNonNegative(discountValue);

    if (infonavitEnabled && parsedDiscountValue <= 0) {
      setValidationError("Ingresa un valor de descuento INFONAVIT mayor a 0.");
      return;
    }

    if (infonavitEnabled && discountType === "porcentaje" && parsedDiscountValue > 100) {
      setValidationError("El porcentaje de retención INFONAVIT no puede superar 100%.");
      return;
    }

    setIsSaving(true);
    try {
      const result = await onAdjust(
        employee.employeeId,
        parsedPunctuality,
        parsedAttendance,
        parsedPerformance,
        {
          enabled: infonavitEnabled,
          creditNumber: creditNumber.trim(),
          discountType,
          discountValue: parsedDiscountValue,
        }
      );
      if (result !== false) {
        onOpenChange(false);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isSaving && onOpenChange(open)}>
      <DialogContent className="sm:max-w-[480px] rounded-2xl p-6 bg-card border-border/60 max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSave} className="space-y-4">
          <DialogHeader className="space-y-1.5 text-left">
            <div className="flex items-center gap-1.5 text-primary font-semibold text-xs uppercase tracking-wider">
              <DollarSign className="size-3.5" />
              <span>Ajuste de Pre-Nómina</span>
            </div>
            <DialogTitle className="text-lg font-semibold tracking-tight text-foreground">
              Bonos & INFONAVIT · {employee.employeeName}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Ajusta bonos del periodo o configura la retención de crédito INFONAVIT del colaborador.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field className="gap-1.5">
              <FieldLabel htmlFor="bonus-punctuality" className="text-xs font-medium">
                Puntualidad
              </FieldLabel>
              <InputGroup className={CONTROL_CLASS}>
                <InputGroupInput
                  id="bonus-punctuality"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={punctuality}
                  onChange={(e) => setPunctuality(sanitizeDecimalInput(e.target.value))}
                  className="tabular-nums text-right"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupText className="text-[11px]">MXN</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
            </Field>

            <Field className="gap-1.5">
              <FieldLabel htmlFor="bonus-attendance" className="text-xs font-medium">
                Asistencia
              </FieldLabel>
              <InputGroup className={CONTROL_CLASS}>
                <InputGroupInput
                  id="bonus-attendance"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={attendance}
                  onChange={(e) => setAttendance(sanitizeDecimalInput(e.target.value))}
                  className="tabular-nums text-right"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupText className="text-[11px]">MXN</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
            </Field>

            <Field className="gap-1.5">
              <FieldLabel htmlFor="bonus-performance" className="text-xs font-medium">
                Desempeño
              </FieldLabel>
              <InputGroup className={CONTROL_CLASS}>
                <InputGroupInput
                  id="bonus-performance"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={performance}
                  onChange={(e) => setPerformance(sanitizeDecimalInput(e.target.value))}
                  className="tabular-nums text-right"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupText className="text-[11px]">MXN</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
            </Field>
          </div>

          <Separator className="bg-border/60" />

          {/* Sección Crédito INFONAVIT */}
          <div className="space-y-3">
            <Field
              orientation="horizontal"
              className="justify-between rounded-xl border border-border/60 bg-muted/20 p-3"
            >
              <FieldContent>
                <FieldLabel htmlFor="infonavit-enabled" className="text-xs font-semibold">
                  Crédito INFONAVIT activo
                </FieldLabel>
                <FieldDescription className="text-[11px]">
                  Retención según Aviso de Retención de Descuentos (Art. 110 LFT).
                </FieldDescription>
              </FieldContent>
              <Switch
                id="infonavit-enabled"
                aria-label="Crédito INFONAVIT activo"
                checked={infonavitEnabled}
                onCheckedChange={(checked) => {
                  setInfonavitEnabled(checked);
                  setValidationError(null);
                }}
              />
            </Field>

            {infonavitEnabled && (
              <div className="space-y-3 pt-1">
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="infonavit-type" className="text-xs font-medium">
                    Modalidad de descuento
                  </FieldLabel>
                  <Select
                    value={discountType}
                    onValueChange={(val) => {
                      if (val) {
                        setDiscountType(val as InfonavitDiscountType);
                        setValidationError(null);
                      }
                    }}
                  >
                    <SelectTrigger id="infonavit-type" className={`w-full ${CONTROL_CLASS}`}>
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
                    <FieldLabel htmlFor="infonavit-value" className="text-xs font-medium">
                      Valor / Factor
                    </FieldLabel>
                    <InputGroup className={CONTROL_CLASS}>
                      <InputGroupInput
                        id="infonavit-value"
                        type="text"
                        inputMode="decimal"
                        placeholder={discountType === "porcentaje" ? "0 – 100" : "0.00"}
                        value={discountValue}
                        onChange={(e) => {
                          setDiscountValue(sanitizeDecimalInput(e.target.value));
                          setValidationError(null);
                        }}
                        className="tabular-nums text-right"
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupText className="text-[11px]">
                          {INFONAVIT_UNIT[discountType]}
                        </InputGroupText>
                      </InputGroupAddon>
                    </InputGroup>
                  </Field>

                  <Field className="gap-1.5">
                    <FieldLabel htmlFor="infonavit-credit-number" className="text-xs font-medium">
                      No. de crédito (opcional, 10 dígitos)
                    </FieldLabel>
                    <Input
                      id="infonavit-credit-number"
                      type="text"
                      inputMode="numeric"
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

          {validationError && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {validationError}
            </p>
          )}

          {/* Nota explícita de recálculo fiscal en servidor */}
          <div className="flex items-start gap-2 rounded-xl bg-muted/30 border border-border/60 p-3 text-[11px] text-muted-foreground leading-relaxed">
            <Info className="size-3.5 shrink-0 mt-0.5 text-primary" />
            <span>
              ISR, subsidio al empleo, IMSS e INFONAVIT se recalcularán automáticamente en el
              servidor al guardar estos ajustes.
            </span>
          </div>

          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-3 border-t border-border/60">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
              className="min-h-11 sm:min-h-9"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSaving} className="min-h-11 sm:min-h-9 gap-1.5">
              {isSaving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Recalculando...</span>
                </>
              ) : (
                <span>Aplicar a Pre-Nómina</span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
