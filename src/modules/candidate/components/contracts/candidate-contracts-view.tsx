"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  FileCheck2,
  FileText,
  Briefcase,
  Calendar,
  DollarSign,
  PenTool,
  CheckCircle2,
  Clock,
  RotateCw,
  Building2,
  ArrowRight,
  ShieldAlert,
  Sparkles,
} from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { CandidateContractItem } from "@/modules/candidate/services/candidate-contracts";
import { CandidateContractModal } from "./candidate-contract-modal";

interface CandidateContractsViewProps {
  initialContracts: CandidateContractItem[];
  candidateName: string;
  candidateRfc?: string | null;
  candidateCurp?: string | null;
}

export function CandidateContractsView({
  initialContracts,
  candidateName,
  candidateRfc,
  candidateCurp,
}: CandidateContractsViewProps) {
  const router = useRouter();
  const [contracts, setContracts] = useState<CandidateContractItem[]>(initialContracts);
  const [selectedFilter, setSelectedFilter] = useState<"todos" | "pendientes" | "vigentes">("todos");
  const [selectedContract, setSelectedContract] = useState<CandidateContractItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  React.useEffect(() => {
    setContracts(initialContracts);
  }, [initialContracts]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    setTimeout(() => {
      setIsRefreshing(false);
    }, 600);
  };

  const pendingCount = useMemo(
    () => contracts.filter((c) => !c.employeeSigned && c.status !== "cancelado").length,
    [contracts]
  );
  const activeCount = useMemo(
    () => contracts.filter((c) => c.employeeSigned && c.status === "vigente").length,
    [contracts]
  );

  const filteredContracts = useMemo(() => {
    if (selectedFilter === "pendientes") {
      return contracts.filter((c) => !c.employeeSigned && c.status !== "cancelado");
    }
    if (selectedFilter === "vigentes") {
      return contracts.filter((c) => c.employeeSigned && c.status === "vigente");
    }
    return contracts;
  }, [contracts, selectedFilter]);

  const handleOpenContract = (contract: CandidateContractItem) => {
    setSelectedContract(contract);
    setIsModalOpen(true);
  };

  return (
    <div className="flex-grow min-h-full space-y-5 max-w-4xl mx-auto w-full">
      {/* 1. Header M3: en móvil evita duplicar el título de la Top App Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h1 className="hidden md:block text-2xl font-bold tracking-tight text-foreground">
            Mis Contratos Laborales
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Revisa, firma electrónicamente y descarga el PDF oficial de tus contratos LFT.
          </p>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={handleRefresh}
          disabled={isRefreshing}
          aria-label="Actualizar contratos"
          className="size-12 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted shrink-0 cursor-pointer"
        >
          <RotateCw className={cn("size-5", isRefreshing && "animate-spin")} />
        </Button>
      </div>

      {/* 2. M3 Segmented Button (unifica contadores + filtro sin scrollbar ni KPIs duplicados) */}
      <div
        role="tablist"
        aria-label="Filtrar contratos por estado"
        className="grid grid-cols-3 gap-1 p-1 rounded-full bg-muted/50 border border-border"
      >
        {(
          [
            { id: "todos", label: "Todos", count: contracts.length },
            { id: "pendientes", label: "Por firmar", count: pendingCount },
            { id: "vigentes", label: "Vigentes", count: activeCount },
          ] as const
        ).map((tab) => {
          const active = selectedFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedFilter(tab.id)}
              className={cn(
                "min-h-12 px-2 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap",
                active
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "text-[11px] font-bold px-1.5 py-0.5 rounded-full leading-none",
                  active
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-background text-muted-foreground"
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. Lista de Contratos o Estado Vacío M3 */}
      {filteredContracts.length === 0 ? (
        <div className="py-12 px-4 flex flex-col items-center justify-center text-center space-y-4">
          <div className="size-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
            <FileCheck2 className="size-7 stroke-[1.75]" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-sm">
            <h2 className="text-base font-bold text-foreground">
              {selectedFilter === "pendientes"
                ? "Sin contratos pendientes de firma"
                : selectedFilter === "vigentes"
                  ? "Sin contratos vigentes aún"
                  : "Aún no tienes contratos digitalizados"}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Cuando Recursos Humanos emita tu contrato laboral o adenda, podrás revisarlo, firmarlo y descargar el PDF aquí.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="min-h-12 px-6 rounded-full text-sm font-semibold gap-2 cursor-pointer"
          >
            <RotateCw className={cn("size-4", isRefreshing && "animate-spin")} />
            <span>Comprobar nuevos contratos</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredContracts.map((contract) => {
            const isSigned = contract.employeeSigned;
            const isCancelled = contract.status === "cancelado";
            const salaryFmt = Number(contract.salary || 0).toLocaleString("es-MX", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            });

            return (
              <article
                key={contract.id}
                className="p-4 sm:p-5 rounded-2xl border border-border bg-card space-y-4"
              >
                {/* Fila superior: Puesto, empresa y estatus */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 overflow-hidden">
                      {contract.companyLogo ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={contract.companyLogo}
                          alt={contract.companyName}
                          className="size-full object-cover"
                        />
                      ) : (
                        <Building2 className="size-5" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-foreground truncate">
                        {contract.jobTitle}
                      </h2>
                      <p className="text-xs text-muted-foreground truncate">
                        {contract.companyName} · <span className="font-mono">{contract.folio}</span>
                      </p>
                    </div>
                  </div>

                  <Badge
                    variant="outline"
                    className={cn(
                      "text-xs font-semibold px-2.5 py-1 rounded-full shrink-0",
                      isCancelled
                        ? "bg-destructive/10 text-destructive border-destructive/20"
                        : isSigned
                          ? "bg-primary/10 text-primary border-primary/20"
                          : "bg-muted text-foreground border-border"
                    )}
                  >
                    {isCancelled ? (
                      "Cancelado"
                    ) : isSigned ? (
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        Vigente
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <Clock className="size-3.5" aria-hidden="true" />
                        Por firmar
                      </span>
                    )}
                  </Badge>
                </div>

                {/* Detalles clave en retícula 2x2 */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-3 border-t border-border">
                  <div>
                    <span className="text-muted-foreground block">Sueldo ({contract.paymentFrequency})</span>
                    <span className="font-mono font-semibold text-foreground">${salaryFmt} MXN</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">Tipo</span>
                    <span className="font-semibold text-foreground capitalize">{contract.contractType}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">Inicio</span>
                    <span className="font-semibold text-foreground">{contract.startDate}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">Firmas</span>
                    <span className="font-semibold text-foreground">
                      {contract.companySigned && isSigned
                        ? "2 de 2"
                        : contract.companySigned || isSigned
                          ? "1 de 2"
                          : "0 de 2"}
                    </span>
                  </div>
                </div>

                {/* Acción única de la tarjeta */}
                <Button
                  variant={!isSigned && !isCancelled ? "default" : "outline"}
                  onClick={() => handleOpenContract(contract)}
                  className="w-full sm:w-auto min-h-12 px-5 rounded-full text-sm font-semibold gap-2 cursor-pointer"
                >
                  {!isSigned && !isCancelled ? (
                    <>
                      <PenTool className="size-4" aria-hidden="true" />
                      <span>Revisar y Firmar Contrato</span>
                    </>
                  ) : (
                    <>
                      <FileText className="size-4" aria-hidden="true" />
                      <span>Ver Contrato y PDF</span>
                    </>
                  )}
                </Button>
              </article>
            );
          })}
        </div>
      )}

      {/* Contract Detail & Signature Modal */}
      <CandidateContractModal
        isOpen={isModalOpen}
        onOpenChange={setIsModalOpen}
        contract={selectedContract}
        candidateName={candidateName}
        candidateRfc={candidateRfc}
        candidateCurp={candidateCurp}
        onSigned={() => {
          if (selectedContract) {
            setContracts((prev) =>
              prev.map((c) =>
                c.id === selectedContract.id
                  ? { ...c, employeeSigned: true, status: "vigente" }
                  : c
              )
            );
          }
        }}
      />
    </div>
  );
}
