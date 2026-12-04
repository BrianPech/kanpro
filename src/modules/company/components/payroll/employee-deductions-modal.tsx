"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "@/components/ui/icons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  createRecurringDeductionAction,
  deleteRecurringDeductionAction,
  listEmployeeRecurringDeductionsAction,
  toggleRecurringDeductionAction,
} from "../../actions/recurring-deductions";
import type {
  RecurringCalculationMode,
  RecurringDeductionType,
} from "../../schemas/recurring-deductions.schema";
import type { RecurringDeductionRecord } from "../../utils/recurring-deductions-calculator";
import { formatMXN } from "../../utils/payroll-calculator";

interface EmployeeDeductionsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
  employeeName: string;
  onChanged?: () => void;
}

const TYPE_LABELS: Record<RecurringDeductionType, string> = {
  fonacot: "Crédito FONACOT (SAT 011)",
  prestamo_empresa: "Préstamo empresa (SAT 004)",
  pension_alimenticia: "Pensión alimenticia (SAT 007)",
  otro: "Otro descuento recurrente (SAT 004)",
};

export function EmployeeDeductionsModal({
  open,
  onOpenChange,
  employeeId,
  employeeName,
  onChanged,
}: EmployeeDeductionsModalProps) {
  const [items, setItems] = useState<RecurringDeductionRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [deductionType, setDeductionType] = useState<RecurringDeductionType>("fonacot");
  const [calculationMode, setCalculationMode] = useState<RecurringCalculationMode>("fixed_amount");
  const [description, setDescription] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [amountOrRate, setAmountOrRate] = useState("");
  const [totalAmount, setTotalAmount] = useState("");

  const loadItems = useCallback(async () => {
    if (!employeeId) return;
    const res = await listEmployeeRecurringDeductionsAction({ employeeId });
    if (res.success) {
      setItems(res.data);
    }
    setLoading(false);
  }, [employeeId]);

  useEffect(() => {
    if (!open || !employeeId) return;
    let active = true;
    listEmployeeRecurringDeductionsAction({ employeeId }).then((res) => {
      if (!active) return;
      if (res.success) {
        setItems(res.data);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [open, employeeId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountOrRate);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error("Ingresa un monto o porcentaje válido mayor a 0.");
      return;
    }

    const numericTotal = totalAmount.trim() ? Number(totalAmount) : null;
    setSaving(true);
    try {
      const res = await createRecurringDeductionAction({
        employeeId,
        deductionType,
        calculationMode,
        description: description.trim() || TYPE_LABELS[deductionType],
        referenceNumber: referenceNumber.trim() || null,
        amountOrRate: numericAmount,
        totalAmount: numericTotal && numericTotal > 0 ? numericTotal : null,
      });

      if (!res.success) {
        toast.error("No se pudo registrar el descuento", { description: res.error });
        return;
      }

      toast.success("Descuento recurrente guardado");
      setDescription("");
      setReferenceNumber("");
      setAmountOrRate("");
      setTotalAmount("");
      await loadItems();
      onChanged?.();
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: RecurringDeductionRecord) => {
    const res = await toggleRecurringDeductionAction({
      deductionId: item.id,
      isActive: !item.isActive,
    });
    if (!res.success) {
      toast.error(res.error);
      return;
    }
    await loadItems();
    onChanged?.();
  };

  const handleDelete = async (deductionId: string) => {
    const res = await deleteRecurringDeductionAction({ deductionId });
    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success("Descuento eliminado");
    await loadItems();
    onChanged?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px] rounded-2xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>FONACOT y Descuentos Recurrentes</DialogTitle>
          <DialogDescription>
            Configura créditos FONACOT, préstamos o pensiones para {employeeName}. Se descontarán
            automáticamente en cada periodo respetando el saldo restante.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleCreate} className="space-y-3 rounded-xl border border-border p-4 bg-muted/20">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ded-type" className="text-xs">Tipo de descuento</Label>
              <Select
                value={deductionType}
                onValueChange={(v) => setDeductionType(v as RecurringDeductionType)}
              >
                <SelectTrigger id="ded-type" className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fonacot">FONACOT (SAT 011)</SelectItem>
                  <SelectItem value="prestamo_empresa">Préstamo interno (SAT 004)</SelectItem>
                  <SelectItem value="pension_alimenticia">Pensión alimenticia (SAT 007)</SelectItem>
                  <SelectItem value="otro">Otro descuento (SAT 004)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ded-mode" className="text-xs">Modalidad</Label>
              <Select
                value={calculationMode}
                onValueChange={(v) => setCalculationMode(v as RecurringCalculationMode)}
              >
                <SelectTrigger id="ded-mode" className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed_amount">Cuota fija por periodo ($)</SelectItem>
                  <SelectItem value="percentage_gross">% sobre bruto</SelectItem>
                  <SelectItem value="percentage_net">% sobre neto</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ded-desc" className="text-xs">Descripción</Label>
              <Input
                id="ded-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej. Crédito FONACOT #4812"
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ded-ref" className="text-xs">Núm. crédito / oficio (opcional)</Label>
              <Input
                id="ded-ref"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="Ej. 0012345678"
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ded-amount" className="text-xs">
                {calculationMode === "fixed_amount" ? "Descuento por periodo (MXN)" : "Porcentaje (%)"}
              </Label>
              <Input
                id="ded-amount"
                type="number"
                step="0.01"
                min="0"
                required
                value={amountOrRate}
                onChange={(e) => setAmountOrRate(e.target.value)}
                placeholder={calculationMode === "fixed_amount" ? "500.00" : "15"}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ded-total" className="text-xs">Saldo total a amortizar (opcional)</Label>
              <Input
                id="ded-total"
                type="number"
                step="0.01"
                min="0"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                placeholder="Ej. 6000.00 (vacío = indefinido)"
                className="h-9 text-xs"
              />
            </div>
          </div>

          <Button type="submit" size="sm" disabled={saving} className="w-full gap-1.5">
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
            <span>Agregar descuento recurrente</span>
          </Button>
        </form>

        <Separator />

        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            Descuentos registrados ({items.length})
          </h4>
          {loading ? (
            <div className="py-6 flex items-center justify-center text-xs text-muted-foreground gap-2">
              <Loader2 className="size-4 animate-spin" />
              <span>Cargando...</span>
            </div>
          ) : items.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">
              Sin créditos FONACOT ni préstamos registrados para este colaborador.
            </p>
          ) : (
            <div className="space-y-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-border flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-foreground truncate">
                        {item.description}
                      </span>
                      <Badge variant="outline" className="text-[10px] font-mono">
                        SAT {item.satDeductionCode}
                      </Badge>
                      <Badge variant={item.isActive ? "default" : "secondary"} className="text-[10px]">
                        {item.isActive ? "Activo" : "Pausado"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {item.calculationMode === "fixed_amount"
                        ? `${formatMXN(item.amountOrRate)} / periodo`
                        : `${item.amountOrRate}%`}
                      {item.remainingBalance !== null && (
                        <> · Saldo restante: {formatMXN(item.remainingBalance)}</>
                      )}
                      {item.referenceNumber && <> · Ref: {item.referenceNumber}</>}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggle(item)}
                      className="h-8 text-xs px-2.5"
                    >
                      {item.isActive ? "Pausar" : "Activar"}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="Eliminar descuento"
                      onClick={() => handleDelete(item.id)}
                      className="size-8 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
