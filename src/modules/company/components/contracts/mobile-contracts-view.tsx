"use client";

import * as React from "react";
import { SlidersHorizontal } from "lucide-react";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  FileCheck2,
  FileSignature,
  FileText,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  UserX,
  X,
} from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  calculateDailySalary,
  formatMexicoDateShort,
  getMexicoDateISO,
} from "@/lib/formatters";
import type {
  ContractTemplateType,
  EmploymentContract,
} from "../../types/contracts";
import type {
  ActiveEmployeeOption,
  CompanyLegalInfo,
  ContractRecord,
  TerminationRecord,
} from "../contracts-view";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const MODALITY_LABELS: Record<string, string> = {
  all: "Todas las modalidades",
  indeterminado: "Indeterminado",
  determinado: "Determinado",
  prueba: "Periodo de prueba",
  capacitacion: "Capacitación inicial",
  obra_determinada: "Obra determinada",
};

export interface MobileContractsViewProps {
  contracts: ContractRecord[];
  terminations: TerminationRecord[];
  activeEmployees: ActiveEmployeeOption[];
  companyInfo?: CompanyLegalInfo;
  contractSearch: string;
  setContractSearch: (val: string) => void;
  contractStatusFilter: string;
  setContractStatusFilter: (val: string) => void;
  contractTypeFilter: string;
  setContractTypeFilter: (val: string) => void;
  metrics: {
    totalActive: number;
    imminent: number;
    upcoming: number;
    indefinite: number;
    totalBajas: number;
  };
  onOpenPreview: (record: ContractRecord) => void;
  onOpenRenew: (record: ContractRecord) => void;
  onOpenTerminate: (record: ContractRecord) => void;
  onContractCreated: (contract: EmploymentContract) => void;
}

export function MobileContractsView({
  contracts,
  terminations,
  activeEmployees,
  companyInfo,
  contractSearch,
  setContractSearch,
  contractStatusFilter,
  setContractStatusFilter,
  contractTypeFilter,
  setContractTypeFilter,
  metrics,
  onOpenPreview,
  onOpenRenew,
  onOpenTerminate,
  onContractCreated,
}: MobileContractsViewProps) {
  const [isFiltersOpen, setIsFiltersOpen] = React.useState(false);
  const [isActionsOpen, setIsActionsOpen] = React.useState(false);
  const [isTerminationsOpen, setIsTerminationsOpen] = React.useState(false);
  const [detailRecord, setDetailRecord] = React.useState<ContractRecord | null>(
    null
  );
  const [isDetailActionsOpen, setIsDetailActionsOpen] = React.useState(false);

  // 4-step mobile contract wizard (no bottom nav)
  const [wizardStep, setWizardStep] = React.useState<0 | 1 | 2 | 3 | 4>(0);
  const [selectedEmpId, setSelectedEmpId] = React.useState("manual");
  const [empName, setEmpName] = React.useState("");
  const [jobTitle, setJobTitle] = React.useState("");
  const [department, setDepartment] = React.useState("Operaciones");
  const [templateType, setTemplateType] =
    React.useState<ContractTemplateType>("indeterminado");
  const [startDate, setStartDate] = React.useState(() => getMexicoDateISO());
  const [endDate, setEndDate] = React.useState("");
  const [salary, setSalary] = React.useState("10000");
  const [frequency, setFrequency] = React.useState<
    "quincenal" | "semanal" | "mensual"
  >("quincenal");

  React.useEffect(() => {
    const handleOpenActions = () => setIsActionsOpen(true);
    window.addEventListener("open-contracts-actions-menu", handleOpenActions);
    return () => {
      window.removeEventListener(
        "open-contracts-actions-menu",
        handleOpenActions
      );
    };
  }, []);

  const openWizard = () => {
    setSelectedEmpId(activeEmployees[0]?.id || "manual");
    if (activeEmployees[0]) {
      setEmpName(activeEmployees[0].name);
      setJobTitle(activeEmployees[0].jobTitle || "");
      setDepartment(activeEmployees[0].department || "Operaciones");
      setSalary(
        activeEmployees[0].baseSalary ? String(activeEmployees[0].baseSalary) : "10000"
      );
    } else {
      setEmpName("");
      setJobTitle("");
      setDepartment("Operaciones");
      setSalary("10000");
    }
    setTemplateType("indeterminado");
    setStartDate(getMexicoDateISO());
    setEndDate("");
    setFrequency("quincenal");
    setWizardStep(1);
  };

  const handleSelectEmployee = (val: string | null) => {
    const next = val || "manual";
    setSelectedEmpId(next);
    const match = activeEmployees.find((e) => e.id === next);
    if (match) {
      setEmpName(match.name);
      setJobTitle(match.jobTitle || "");
      setDepartment(match.department || "Operaciones");
      if (match.baseSalary) setSalary(String(match.baseSalary));
    }
  };

  const handleCreateContract = () => {
    const numericSalary = Number(salary) || 0;
    if (!empName.trim() || !jobTitle.trim()) {
      toast.error("Completa nombre y puesto del empleado");
      setWizardStep(1);
      return;
    }
    if (templateType !== "indeterminado" && !endDate) {
      toast.error("Selecciona la fecha de término del contrato");
      setWizardStep(2);
      return;
    }
    if (numericSalary <= 0) {
      toast.error("Ingresa un sueldo válido");
      setWizardStep(3);
      return;
    }

    const dailyBase = calculateDailySalary(numericSalary, frequency);
    const dailyIntegrated = Math.round(dailyBase * 1.0493 * 100) / 100;
    const matchedEmp = activeEmployees.find((e) => e.id === selectedEmpId);

    const newContract: EmploymentContract = {
      id: `ctr-${Date.now()}`,
      folio: `CTR-${String(Date.now()).slice(-6)}`,
      employeeId: matchedEmp?.id || `manual-${Date.now()}`,
      employeeName: empName.trim(),
      employeeRfc: matchedEmp?.rfc || "",
      employeeCurp: matchedEmp?.curp || "",
      employeeAddress: "Domicilio registrado en expediente laboral",
      avatarUrl: matchedEmp?.avatarUrl || null,
      jobTitle: jobTitle.trim(),
      department: department.trim() || "Operaciones",
      companyName: companyInfo?.name || "Empresa Contratante",
      companyRfc: companyInfo?.rfc || "XAXX010101000",
      companyAddress:
        companyInfo?.address || "Domicilio fiscal registrado en México",
      legalRepName: companyInfo?.legalRepName || "Representante Legal",
      templateType,
      templateName: MODALITY_LABELS[templateType] || "Contrato Laboral",
      startDate,
      endDate: templateType === "indeterminado" ? null : endDate,
      baseSalaryMonthly: numericSalary,
      dailyIntegratedSalary: dailyIntegrated,
      paymentFrequency: frequency,
      workSchedule: "Lunes a Viernes 08:00 - 17:00",
      status: "en_firma",
      companySignature: null,
      employeeSignature: null,
      createdAt: new Date().toISOString(),
      addendums: [],
    };

    onContractCreated(newContract);
    setWizardStep(0);
  };

  const filteredContracts = React.useMemo(() => {
    const q = contractSearch.trim().toLowerCase();
    return contracts.filter((c) => {
      const matchesSearch =
        !q ||
        c.employeeName.toLowerCase().includes(q) ||
        c.jobTitle.toLowerCase().includes(q) ||
        c.contractType.toLowerCase().includes(q);
      const matchesStatus =
        contractStatusFilter === "all"
          ? true
          : contractStatusFilter === "upcoming"
            ? c.status === "proximo_a_vencer"
            : c.status === contractStatusFilter;
      const matchesType =
        contractTypeFilter === "all" || c.templateType === contractTypeFilter;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [contracts, contractSearch, contractStatusFilter, contractTypeFilter]);

  const hasContracts = contracts.length > 0;
  const hasModalityFilter = contractTypeFilter !== "all";

  const getStatusPill = (status: ContractRecord["status"]) => {
    if (status === "imminent") {
      return {
        label: "Crítico",
        className:
          "bg-[#fcebe9] text-[#a6302a] dark:bg-[#3e2220] dark:text-[#f29b94]",
      };
    }
    if (status === "proximo_a_vencer") {
      return {
        label: "Por vencer",
        className: "bg-warning text-warning-foreground",
      };
    }
    if (status === "en_firma") {
      return {
        label: "En firma",
        className:
          "bg-[#e8f2fb] text-[#184c78] dark:bg-[#213748] dark:text-[#abd6f5]",
      };
    }
    return {
      label: "Vigente",
      className: "bg-success text-success-foreground",
    };
  };

  const formatContractFooter = (c: ContractRecord): string => {
    if (c.templateType === "indeterminado" || c.endDate === "Indeterminado") {
      return `Inicio: ${formatMexicoDateShort(c.startDate)}`;
    }
    if (c.daysRemaining <= 0) return "Vence hoy";
    return `Vence en ${c.daysRemaining} ${c.daysRemaining === 1 ? "día" : "días"}`;
  };

  return (
    <div className="md:hidden flex flex-col gap-3 w-full pb-28">
      {/* Sin contratos: solo mensaje y botón "Nuevo contrato", sin pestañas, filtros ni FAB */}
      {!hasContracts ? (
        <div className="py-16 px-4 text-center flex flex-col items-center gap-3">
          <div className="size-10 rounded-full bg-muted text-muted-foreground flex items-center justify-center">
            <FileCheck2 aria-hidden="true" className="size-5" />
          </div>
          <div className="space-y-1 max-w-[260px]">
            <p className="text-base font-semibold text-foreground">
              Sin contratos registrados
            </p>
            <p className="text-xs text-muted-foreground">
              Genera contratos con plantillas basadas en la LFT y firma digital.
            </p>
          </div>
          <Button
            type="button"
            onClick={openWizard}
            className="mt-1 min-h-11 px-5 rounded-xl text-sm font-semibold gap-2 cursor-pointer"
          >
            <Plus aria-hidden="true" className="size-4" />
            <span>Nuevo contrato</span>
          </Button>
        </div>
      ) : (
        <>
          {/* Aviso de críticos solo cuando haya alguno */}
          {metrics.imminent > 0 && (
            <button
              type="button"
              onClick={() => setContractStatusFilter("imminent")}
              className="w-full min-h-11 rounded-xl bg-warning/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:opacity-80 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-warning-foreground">
                <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
                <span>
                  {metrics.imminent}{" "}
                  {metrics.imminent === 1
                    ? "vence en 7 días o menos"
                    : "vencen en 7 días o menos"}
                </span>
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-warning-foreground shrink-0"
              />
            </button>
          )}

          {/* Búsqueda + ⚙ Modalidad */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
              />
              <input
                id="mobile-contracts-search"
                type="text"
                aria-label="Buscar contratos"
                placeholder="Buscar"
                value={contractSearch}
                onChange={(e) => setContractSearch(e.target.value)}
                className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-9 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {contractSearch && (
                <button
                  type="button"
                  onClick={() => setContractSearch("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setIsFiltersOpen(true)}
              aria-label="Filtrar por modalidad"
              className="relative size-11 shrink-0 rounded-xl border-input bg-background text-foreground active:bg-muted cursor-pointer"
            >
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              {hasModalityFilter && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 size-2 rounded-full bg-primary"
                />
              )}
            </Button>
          </div>

          {/* Pestañas deslizables */}
          <Tabs
            value={contractStatusFilter}
            onValueChange={(val) => {
              if (typeof val === "string") setContractStatusFilter(val);
            }}
          >
            <TabsList
              variant="line"
              className="w-full justify-start border-b border-border rounded-none p-0 h-auto gap-5 flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {[
                { key: "all", label: "Todos", count: contracts.length },
                { key: "imminent", label: "Críticos", count: metrics.imminent },
                { key: "upcoming", label: "Por vencer", count: metrics.upcoming },
                { key: "vigente", label: "Vigentes", count: metrics.indefinite },
              ].map((tab) => (
                <TabsTrigger
                  key={tab.key}
                  value={tab.key}
                  className="flex-none whitespace-nowrap rounded-none px-1 pb-2.5 pt-1 text-sm gap-2 cursor-pointer"
                >
                  <span>{tab.label}</span>
                  <span className="inline-flex items-center justify-center rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                    {tab.count}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          {/* Tarjetas */}
          {filteredContracts.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm text-muted-foreground">
                Sin contratos con estos filtros
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setContractSearch("");
                  setContractTypeFilter("all");
                  setContractStatusFilter("all");
                }}
                className="h-10 rounded-xl text-xs text-primary cursor-pointer"
              >
                Limpiar filtros
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredContracts.map((c) => {
                const pill = getStatusPill(c.status);
                const modalityLabel =
                  MODALITY_LABELS[c.templateType] || c.contractType;

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDetailRecord(c)}
                    className="w-full text-left rounded-2xl border border-border bg-card px-4 py-3 active:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground truncate">
                        {c.employeeName}
                      </span>
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center rounded-lg px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
                          pill.className
                        )}
                      >
                        {pill.label}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-muted-foreground truncate">
                      {c.jobTitle} · {modalityLabel}
                    </p>

                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                      <span
                        className={cn(
                          "tabular-nums",
                          c.status === "imminent"
                            ? "font-medium text-destructive"
                            : "text-muted-foreground"
                        )}
                      >
                        {formatContractFooter(c)}
                      </span>
                      <ChevronRight
                        aria-hidden="true"
                        className="size-4 text-muted-foreground shrink-0"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Botón flotante + Contrato (solo cuando ya hay contratos) */}
          <button
            type="button"
            onClick={openWizard}
            aria-label="Nuevo contrato"
            className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] z-40 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg active:scale-[0.98] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Plus aria-hidden="true" className="size-5 shrink-0" />
            <span>Contrato</span>
          </button>
        </>
      )}

      {/* Detalle del contrato a pantalla completa (oculta barra inferior) */}
      {detailRecord && (
        <div className="fixed inset-0 z-[60] bg-background flex flex-col">
          <header className="shrink-0 flex min-h-14 items-center justify-between gap-1 px-4 pt-[env(safe-area-inset-top,0px)] bg-background">
            <div className="flex items-center gap-1 min-w-0">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setDetailRecord(null)}
                aria-label="Regresar a contratos"
                className="-ml-2 size-12 shrink-0 rounded-full text-foreground active:bg-muted cursor-pointer"
              >
                <ArrowLeft aria-hidden="true" className="size-5" />
              </Button>
              <h2 className="text-base font-semibold text-foreground truncate">
                {detailRecord.employeeName}
              </h2>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setIsDetailActionsOpen(true)}
              aria-label="Opciones del contrato"
              className="-mr-2 size-12 shrink-0 rounded-full text-foreground active:bg-muted cursor-pointer"
            >
              <MoreHorizontal aria-hidden="true" className="size-5" />
            </Button>
          </header>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-2 pb-6 space-y-4">
            <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
              <div className="px-4 py-3 flex justify-between text-sm">
                <span className="text-muted-foreground">Puesto</span>
                <span className="font-medium text-foreground">
                  {detailRecord.jobTitle}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between text-sm">
                <span className="text-muted-foreground">Modalidad</span>
                <span className="font-medium text-foreground">
                  {MODALITY_LABELS[detailRecord.templateType] ||
                    detailRecord.contractType}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between text-sm">
                <span className="text-muted-foreground">Vigencia</span>
                <span className="font-medium text-foreground tabular-nums">
                  {formatContractFooter(detailRecord)}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between text-sm">
                <span className="text-muted-foreground">Sueldo</span>
                <span className="font-medium text-foreground tabular-nums">
                  ${detailRecord.salary.toLocaleString("es-MX")} MXN
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const target = detailRecord;
                setDetailRecord(null);
                onOpenPreview(target);
              }}
              className="w-full min-h-[54px] rounded-2xl border border-border bg-card px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <FileText
                  aria-hidden="true"
                  className="size-5 text-primary shrink-0"
                />
                <span className="text-sm font-medium text-foreground">
                  Ver contrato PDF
                </span>
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
            </button>
          </div>

          {/* Acción principal fija abajo según estado (Firmar o Renovar) */}
          {(detailRecord.status === "en_firma" ||
            !detailRecord.companySigned ||
            detailRecord.templateType !== "indeterminado") && (
            <div className="shrink-0 border-t border-border bg-background px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
              {detailRecord.status === "en_firma" ||
              !detailRecord.companySigned ? (
                <Button
                  type="button"
                  onClick={() => {
                    const target = detailRecord;
                    setDetailRecord(null);
                    onOpenPreview(target);
                  }}
                  className="min-h-12 w-full rounded-xl text-sm font-semibold gap-2 cursor-pointer"
                >
                  <FileSignature aria-hidden="true" className="size-4" />
                  <span>Firmar contrato</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={() => {
                    const target = detailRecord;
                    setDetailRecord(null);
                    onOpenRenew(target);
                  }}
                  className="min-h-12 w-full rounded-xl text-sm font-semibold gap-2 cursor-pointer"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  <span>Renovar contrato</span>
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Wizard de Nuevo Contrato en 4 pasos (pantalla completa, sin barra inferior) */}
      {wizardStep > 0 && (
        <div className="fixed inset-0 z-[60] bg-background flex flex-col">
          <header className="shrink-0 flex min-h-14 items-center justify-between gap-2 px-4 pt-[env(safe-area-inset-top,0px)] bg-background">
            <div className="flex items-center gap-1 min-w-0">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() =>
                  setWizardStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : 0))
                }
                aria-label="Regresar"
                className="-ml-2 size-12 shrink-0 rounded-full text-foreground active:bg-muted cursor-pointer"
              >
                <ArrowLeft aria-hidden="true" className="size-5" />
              </Button>
              <span className="text-sm font-semibold text-foreground">
                Paso {wizardStep} de 4
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setWizardStep(0)}
              aria-label="Cerrar"
              className="-mr-2 size-12 rounded-full text-muted-foreground"
            >
              <X aria-hidden="true" className="size-5" />
            </Button>
          </header>

          {/* Barra de progreso */}
          <div className="px-4 pb-3">
            <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-200"
                style={{ width: `${(wizardStep / 4) * 100}%` }}
              />
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-6 space-y-4">
            {wizardStep === 1 && (
              <>
                <h2 className="text-xl font-semibold text-foreground">
                  Empleado
                </h2>
                {activeEmployees.length > 0 && (
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Seleccionar de plantilla
                    </Label>
                    <Select
                      value={selectedEmpId}
                      onValueChange={handleSelectEmployee}
                    >
                      <SelectTrigger className="h-11 data-[size=default]:h-11 w-full rounded-xl">
                        <SelectValue>
                          {selectedEmpId === "manual"
                            ? "Capturar manualmente"
                            : activeEmployees.find((e) => e.id === selectedEmpId)
                                ?.name || "Seleccionar"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="manual">
                          Capturar manualmente
                        </SelectItem>
                        {activeEmployees.map((emp) => (
                          <SelectItem key={emp.id} value={emp.id}>
                            {emp.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="m-ctr-name" className="text-xs text-muted-foreground">
                    Nombre completo
                  </Label>
                  <Input
                    id="m-ctr-name"
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    placeholder="Ej. Ana López"
                    className="h-11 rounded-xl text-base"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="m-ctr-job" className="text-xs text-muted-foreground">
                    Puesto
                  </Label>
                  <Input
                    id="m-ctr-job"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="Ej. Recepcionista"
                    className="h-11 rounded-xl text-base"
                  />
                </div>
              </>
            )}

            {wizardStep === 2 && (
              <>
                <h2 className="text-xl font-semibold text-foreground">
                  Modalidad y fechas
                </h2>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Modalidad
                  </Label>
                  <Select
                    value={templateType}
                    onValueChange={(val) =>
                      val && setTemplateType(val as ContractTemplateType)
                    }
                  >
                    <SelectTrigger className="h-11 data-[size=default]:h-11 w-full rounded-xl">
                      <SelectValue>
                        {MODALITY_LABELS[templateType] || templateType}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="indeterminado">Indeterminado</SelectItem>
                      <SelectItem value="determinado">Determinado</SelectItem>
                      <SelectItem value="prueba">Periodo de prueba</SelectItem>
                      <SelectItem value="capacitacion">
                        Capacitación inicial
                      </SelectItem>
                      <SelectItem value="obra_determinada">
                        Obra determinada
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="m-ctr-start" className="text-xs text-muted-foreground">
                    Fecha de inicio
                  </Label>
                  <Input
                    id="m-ctr-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-11 rounded-xl text-base"
                  />
                </div>

                {templateType !== "indeterminado" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="m-ctr-end" className="text-xs text-muted-foreground">
                      Fecha de término
                    </Label>
                    <Input
                      id="m-ctr-end"
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="h-11 rounded-xl text-base"
                    />
                  </div>
                )}

                <p className="text-xs text-muted-foreground">
                  Plantilla basada en la LFT. Recomendamos validarla con un
                  abogado laboral.
                </p>
              </>
            )}

            {wizardStep === 3 && (
              <>
                <h2 className="text-xl font-semibold text-foreground">
                  Sueldo
                </h2>
                <div className="space-y-1.5">
                  <Label htmlFor="m-ctr-salary" className="text-xs text-muted-foreground">
                    Sueldo mensual bruto (MXN)
                  </Label>
                  <Input
                    id="m-ctr-salary"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    className="h-11 rounded-xl text-base tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Frecuencia de pago
                  </Label>
                  <Select
                    value={frequency}
                    onValueChange={(val) => {
                      if (
                        val === "quincenal" ||
                        val === "semanal" ||
                        val === "mensual"
                      ) {
                        setFrequency(val);
                      }
                    }}
                  >
                    <SelectTrigger className="h-11 data-[size=default]:h-11 w-full rounded-xl">
                      <SelectValue>
                        {frequency === "semanal"
                          ? "Semanal"
                          : frequency === "mensual"
                            ? "Mensual"
                            : "Quincenal"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="semanal">Semanal</SelectItem>
                      <SelectItem value="quincenal">Quincenal</SelectItem>
                      <SelectItem value="mensual">Mensual</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {wizardStep === 4 && (
              <>
                <h2 className="text-xl font-semibold text-foreground">
                  Revisión
                </h2>
                <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                  <div className="px-4 py-3 flex justify-between text-sm">
                    <span className="text-muted-foreground">Empleado</span>
                    <span className="font-medium text-foreground truncate">
                      {empName}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between text-sm">
                    <span className="text-muted-foreground">Puesto</span>
                    <span className="font-medium text-foreground truncate">
                      {jobTitle}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between text-sm">
                    <span className="text-muted-foreground">Modalidad</span>
                    <span className="font-medium text-foreground">
                      {MODALITY_LABELS[templateType]}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between text-sm">
                    <span className="text-muted-foreground">Inicio</span>
                    <span className="font-medium text-foreground tabular-nums">
                      {formatMexicoDateShort(startDate)}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between text-sm">
                    <span className="text-muted-foreground">Sueldo</span>
                    <span className="font-medium text-foreground tabular-nums">
                      ${Number(salary || 0).toLocaleString("es-MX")} MXN
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="shrink-0 border-t border-border bg-background px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
            {wizardStep < 4 ? (
              <Button
                type="button"
                disabled={
                  (wizardStep === 1 && (!empName.trim() || !jobTitle.trim())) ||
                  (wizardStep === 2 &&
                    templateType !== "indeterminado" &&
                    !endDate) ||
                  (wizardStep === 3 && Number(salary) <= 0)
                }
                onClick={() =>
                  setWizardStep((s) => (s + 1) as 2 | 3 | 4)
                }
                className="min-h-12 w-full rounded-xl text-sm font-semibold cursor-pointer"
              >
                Continuar
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleCreateContract}
                className="min-h-12 w-full rounded-xl text-sm font-semibold cursor-pointer"
              >
                Crear contrato
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Historial aparte: Bajas y finiquitos (abierto desde ⋯) */}
      {isTerminationsOpen && (
        <div className="fixed inset-0 z-[60] bg-background flex flex-col">
          <header className="shrink-0 flex min-h-14 items-center gap-1 px-4 pt-[env(safe-area-inset-top,0px)] bg-background">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setIsTerminationsOpen(false)}
              aria-label="Regresar a contratos"
              className="-ml-2 size-12 shrink-0 rounded-full text-foreground active:bg-muted cursor-pointer"
            >
              <ArrowLeft aria-hidden="true" className="size-5" />
            </Button>
            <h2 className="text-lg font-semibold text-foreground truncate">
              Bajas y finiquitos
            </h2>
          </header>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-2 pb-8">
            {terminations.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-foreground">
                Sin bajas ni finiquitos registrados
              </p>
            ) : (
              <div className="space-y-2.5">
                {terminations.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl border border-border bg-card px-4 py-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground truncate">
                        {t.employeeName}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                        {formatMexicoDateShort(t.terminationDate)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {t.jobTitle} · {t.reason}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sheet de filtro Modalidad (⚙) */}
      <Sheet open={isFiltersOpen} onOpenChange={setIsFiltersOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-2xl pb-[calc(1rem+env(safe-area-inset-bottom,0px))]"
        >
          <SheetHeader className="px-5 pt-5 pb-3">
            <SheetTitle>Filtros</SheetTitle>
          </SheetHeader>
          <div className="px-5 space-y-2">
            <label
              htmlFor="mobile-contracts-modality"
              className="text-xs font-medium text-muted-foreground"
            >
              Modalidad
            </label>
            <Select
              value={contractTypeFilter}
              onValueChange={(val) => setContractTypeFilter(val || "all")}
            >
              <SelectTrigger
                id="mobile-contracts-modality"
                className="h-11 data-[size=default]:h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
              >
                <SelectValue>
                  {MODALITY_LABELS[contractTypeFilter] || contractTypeFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Object.entries(MODALITY_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key} className="text-sm">
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <SheetFooter className="px-5 pt-5 pb-2 flex-row gap-2">
            {hasModalityFilter && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setContractTypeFilter("all")}
                className="h-12 flex-1 rounded-xl"
              >
                Limpiar
              </Button>
            )}
            <Button
              type="button"
              onClick={() => setIsFiltersOpen(false)}
              className="h-12 flex-1 rounded-xl"
            >
              Aplicar
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Menú ⋯ de Contratos: Bajas y finiquitos */}
      <Sheet open={isActionsOpen} onOpenChange={setIsActionsOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-2xl pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]"
        >
          <SheetHeader className="px-5 pt-5 pb-2">
            <SheetTitle>Opciones</SheetTitle>
          </SheetHeader>
          <div className="px-4">
            <div className="rounded-2xl border border-border bg-card overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  setIsActionsOpen(false);
                  setIsTerminationsOpen(true);
                }}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <UserX
                    aria-hidden="true"
                    className="size-5 text-muted-foreground shrink-0"
                  />
                  <span className="text-sm font-medium text-foreground">
                    Bajas y finiquitos
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                  <span>{metrics.totalBajas}</span>
                  <ChevronRight aria-hidden="true" className="size-4" />
                </span>
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Menú ⋯ dentro del detalle: Dar de baja */}
      <Sheet open={isDetailActionsOpen} onOpenChange={setIsDetailActionsOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-2xl pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]"
        >
          <SheetHeader className="px-5 pt-5 pb-2">
            <SheetTitle>Acciones del contrato</SheetTitle>
          </SheetHeader>
          <div className="px-4">
            <div className="rounded-2xl border border-border bg-card overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  const target = detailRecord;
                  setIsDetailActionsOpen(false);
                  setDetailRecord(null);
                  if (target) onOpenTerminate(target);
                }}
                className="w-full min-h-[52px] px-4 py-3 flex items-center gap-3 text-left text-destructive active:bg-muted cursor-pointer"
              >
                <UserX aria-hidden="true" className="size-5 shrink-0" />
                <span className="text-sm font-medium">Dar de baja</span>
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
