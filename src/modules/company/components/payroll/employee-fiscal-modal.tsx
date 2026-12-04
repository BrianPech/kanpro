"use client";

import React, { useState } from "react";
import { Loader2, ShieldCheck } from "@/components/ui/icons";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { updateCompanyEmployeeAction } from "../../actions/employees";
import { employeeFiscalMinimalSchema } from "../../schemas/payroll.schema";
import {
  SAT_CONTRACT_TYPES,
  SAT_REGIME_TYPES,
  SAT_RISK_CLASSES,
  SAT_STATES,
  SAT_WORKDAY_TYPES,
} from "../../utils/sat-payroll-catalogs";
import { EmployeeDeductionsModal } from "./employee-deductions-modal";

export interface EmployeeFiscalTarget {
  employeeId: string;
  employeeName: string;
  rfc?: string | null;
  curp?: string | null;
  nss?: string | null;
  fiscalZip?: string | null;
  satStateCode?: string | null;
  satContractType?: string | null;
  satRegimeType?: string | null;
  satWorkdayType?: string | null;
  satRiskClass?: string | null;
}

interface EmployeeFiscalModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  employee: EmployeeFiscalTarget | null;
  onSaved?: () => void;
}

function EmployeeFiscalForm({
  employee,
  onOpenChange,
  onSaved,
}: {
  employee: EmployeeFiscalTarget;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}) {
  const [rfc, setRfc] = useState(employee.rfc ?? "");
  const [curp, setCurp] = useState(employee.curp ?? "");
  const [fiscalZip, setFiscalZip] = useState(employee.fiscalZip ?? "");
  const [satStateCode, setSatStateCode] = useState(employee.satStateCode ?? "");
  const [nss, setNss] = useState(employee.nss ?? "");
  const [satContractType, setSatContractType] = useState(employee.satContractType || "01");
  const [satRegimeType, setSatRegimeType] = useState(employee.satRegimeType || "02");
  const [satWorkdayType, setSatWorkdayType] = useState(employee.satWorkdayType || "01");
  const [satRiskClass, setSatRiskClass] = useState(employee.satRiskClass || "1");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = employeeFiscalMinimalSchema.safeParse({
      rfc,
      curp,
      fiscal_zip: fiscalZip,
      sat_state_code: satStateCode,
    });

    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message || "Verifica los datos fiscales obligatorios.");
      return;
    }

    const cleanNss = nss.trim();
    if (cleanNss && !/^\d{11}$/.test(cleanNss)) {
      setErrorMsg("El NSS debe contener exactamente 11 dígitos numéricos.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await updateCompanyEmployeeAction(employee.employeeId, {
        rfc: parsed.data.rfc,
        curp: parsed.data.curp,
        fiscal_zip: parsed.data.fiscal_zip,
        sat_state_code: parsed.data.sat_state_code,
        nss: cleanNss || null,
        sat_contract_type: satContractType,
        sat_regime_type: satRegimeType,
        sat_workday_type: satWorkdayType,
        sat_risk_class: satRiskClass,
      });

      if (!res.success) {
        setErrorMsg(res.error || "No se pudieron guardar los datos fiscales.");
        return;
      }

      toast.success("Datos fiscales SAT guardados", {
        description: `${employee.employeeName} ya cuenta con perfil fiscal listo para timbrar CFDI 4.0.`,
      });
      onOpenChange(false);
      onSaved?.();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Error inesperado al guardar.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
          {errorMsg && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="fiscal_rfc" className="text-xs font-semibold">
                RFC (13 caracteres) *
              </Label>
              <Input
                id="fiscal_rfc"
                value={rfc}
                onChange={(e) => setRfc(e.target.value.toUpperCase().replace(/[^A-ZÑ&0-9]/g, "").slice(0, 13))}
                placeholder="LOGA900714A23"
                maxLength={13}
                required
                disabled={isSaving}
                className="font-mono uppercase"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fiscal_curp" className="text-xs font-semibold">
                CURP (18 caracteres) *
              </Label>
              <Input
                id="fiscal_curp"
                value={curp}
                onChange={(e) => setCurp(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 18))}
                placeholder="LOGA900714HQRX0101"
                maxLength={18}
                required
                disabled={isSaving}
                className="font-mono uppercase"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fiscal_zip" className="text-xs font-semibold">
                Código postal fiscal (CSF) *
              </Label>
              <Input
                id="fiscal_zip"
                value={fiscalZip}
                onChange={(e) => setFiscalZip(e.target.value.replace(/\D/g, "").slice(0, 5))}
                placeholder="77500"
                maxLength={5}
                inputMode="numeric"
                required
                disabled={isSaving}
                className="font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fiscal_state" className="text-xs font-semibold">
                Entidad federativa SAT *
              </Label>
              <Select
                value={satStateCode}
                onValueChange={(val) => val && setSatStateCode(val)}
                disabled={isSaving}
              >
                <SelectTrigger id="fiscal_state" className="w-full">
                  <SelectValue placeholder="Selecciona estado (ej. ROO)" />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {SAT_STATES.map((st) => (
                    <SelectItem key={st.code} value={st.code}>
                      {st.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border/50">
            <div className="space-y-1.5">
              <Label htmlFor="fiscal_nss" className="text-xs font-medium text-muted-foreground">
                NSS (11 dígitos, IMSS)
              </Label>
              <Input
                id="fiscal_nss"
                value={nss}
                onChange={(e) => setNss(e.target.value.replace(/\D/g, "").slice(0, 11))}
                placeholder="72826484110"
                maxLength={11}
                inputMode="numeric"
                disabled={isSaving}
                className="font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fiscal_contract" className="text-xs font-medium text-muted-foreground">
                Tipo de contrato SAT
              </Label>
              <Select
                value={satContractType}
                onValueChange={(val) => val && setSatContractType(val)}
                disabled={isSaving}
              >
                <SelectTrigger id="fiscal_contract" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SAT_CONTRACT_TYPES.map((opt) => (
                    <SelectItem key={opt.code} value={opt.code}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fiscal_regime" className="text-xs font-medium text-muted-foreground">
                Régimen de contratación SAT
              </Label>
              <Select
                value={satRegimeType}
                onValueChange={(val) => val && setSatRegimeType(val)}
                disabled={isSaving}
              >
                <SelectTrigger id="fiscal_regime" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SAT_REGIME_TYPES.map((opt) => (
                    <SelectItem key={opt.code} value={opt.code}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fiscal_workday" className="text-xs font-medium text-muted-foreground">
                Jornada y riesgo IMSS
              </Label>
              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={satWorkdayType}
                  onValueChange={(val) => val && setSatWorkdayType(val)}
                  disabled={isSaving}
                >
                  <SelectTrigger id="fiscal_workday" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SAT_WORKDAY_TYPES.map((opt) => (
                      <SelectItem key={opt.code} value={opt.code}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={satRiskClass}
                  onValueChange={(val) => val && setSatRiskClass(val)}
                  disabled={isSaving}
                >
                  <SelectTrigger aria-label="Clase de riesgo IMSS" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SAT_RISK_CLASSES.map((opt) => (
                      <SelectItem key={opt.code} value={opt.code}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
              <span>Guardar datos fiscales</span>
            </Button>
          </DialogFooter>
        </form>
  );
}

export function EmployeeFiscalModal({
  isOpen,
  onOpenChange,
  employee,
  onSaved,
}: EmployeeFiscalModalProps) {
  const [deductionsOpen, setDeductionsOpen] = useState(false);

  if (!employee) return null;

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-xl rounded-2xl border-border bg-card">
          <DialogHeader>
            <div className="flex items-start justify-between gap-3 pr-6">
              <div>
                <DialogTitle className="flex items-center gap-2 text-base font-semibold text-foreground">
                  <ShieldCheck className="size-4 text-primary" />
                  <span>Datos fiscales SAT — {employee.employeeName}</span>
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-1">
                  Campos obligatorios de la Constancia de Situación Fiscal (CSF) para emitir CFDI 4.0 de Nómina 1.2 con Facturapi.
                </DialogDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeductionsOpen(true)}
                className="shrink-0 h-8 text-xs"
              >
                FONACOT / Préstamos
              </Button>
            </div>
          </DialogHeader>

          <EmployeeFiscalForm
            key={`${employee.employeeId}:${isOpen ? "open" : "closed"}`}
            employee={employee}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        </DialogContent>
      </Dialog>

      <EmployeeDeductionsModal
        open={deductionsOpen}
        onOpenChange={setDeductionsOpen}
        employeeId={employee.employeeId}
        employeeName={employee.employeeName}
        onChanged={onSaved}
      />
    </>
  );
}
