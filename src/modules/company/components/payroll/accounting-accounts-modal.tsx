"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Settings } from "@/components/ui/icons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  getCompanyAccountingAccountsAction,
  saveCompanyAccountingAccountsAction,
} from "../../actions/payroll";
import {
  DEFAULT_ACCOUNTING_ACCOUNTS,
  type AccountingAccountsConfig,
} from "../../utils/payroll-accounting-exporter";

interface AccountingAccountsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (accounts: AccountingAccountsConfig) => void;
}

const FIELDS: Array<{ key: keyof AccountingAccountsConfig; label: string }> = [
  { key: "sueldosAccount", label: "Sueldos y Salarios (Cargo)" },
  { key: "overtimeAccount", label: "Tiempo Extraordinario (Cargo)" },
  { key: "bonusesAccount", label: "Bonos, Premios y Prima Vacacional (Cargo)" },
  { key: "isrPayableAccount", label: "ISR Retenido por Pagar (Abono)" },
  { key: "imssPayableAccount", label: "IMSS Obrero por Pagar (Abono)" },
  { key: "infonavitPayableAccount", label: "INFONAVIT por Pagar (Abono)" },
  { key: "otherDeductionsAccount", label: "FONACOT y Otros Descuentos (Abono)" },
  { key: "bankPayableAccount", label: "Bancos / Nómina por Pagar (Abono)" },
];

export function AccountingAccountsModal({
  open,
  onOpenChange,
  onSaved,
}: AccountingAccountsModalProps) {
  const [form, setForm] = useState<AccountingAccountsConfig>(DEFAULT_ACCOUNTING_ACCOUNTS);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    getCompanyAccountingAccountsAction().then((res) => {
      if (!active || !res.success || !res.data) return;
      setForm(res.data);
    });
    return () => {
      active = false;
    };
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await saveCompanyAccountingAccountsAction(form);
      if (!res.success || !res.data) {
        toast.error("No se pudo guardar el catálogo contable", { description: res.error });
        return;
      }
      onSaved(res.data);
      onOpenChange(false);
      toast.success("Cuentas contables guardadas", {
        description: "Tus pólizas CONTPAQi y Aspel COI usarán esta numeración.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Settings className="size-4 text-primary" />
            <span>Catálogo de Cuentas Contables (CONTPAQi / COI)</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Personaliza los números de cuenta que usa tu despacho contable. Si no se modifican, se
            aplica el catálogo estándar SAT.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {FIELDS.map(({ key, label }) => (
              <div key={key} className="space-y-1">
                <Label htmlFor={`acc-${key}`} className="text-xs">
                  {label}
                </Label>
                <Input
                  id={`acc-${key}`}
                  value={form[key]}
                  onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
                  required
                  className="h-9 text-xs font-mono"
                />
              </div>
            ))}
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setForm(DEFAULT_ACCOUNTING_ACCOUNTS)}
            >
              Restaurar SAT
            </Button>
            <Button type="submit" size="sm" disabled={isSaving} className="gap-1.5">
              {isSaving && <Loader2 className="size-3.5 animate-spin" />}
              <span>Guardar cuentas</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
