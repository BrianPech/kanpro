"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plane,
  Calendar,
  CalendarDays,
  Clock,
  CheckCircle2,
  XCircle,
  Plus,
  RotateCw,
  Building2,
  Briefcase,
  AlertCircle,
  Sparkles,
  Info,
  ChevronRight,
  ShieldCheck,
  Palmtree,
  Filter,
  Download,
} from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatMexicoDateShort } from "@/lib/formatters";
import { CandidateLeavesData } from "../../services/candidate-leaves";
import { CandidateLeaveRequestModal } from "./candidate-leave-request-modal";
import { generateCandidateLeaveCertificateAction } from "../../actions/leaves";

interface CandidateLeavesViewProps {
  initialData: CandidateLeavesData;
}

export function CandidateLeavesView({ initialData }: CandidateLeavesViewProps) {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownloadCertificate = async (requestId: string) => {
    try {
      setDownloadingId(requestId);
      const res = await generateCandidateLeaveCertificateAction(requestId);
      if (!res.success) {
        toast.error("No se pudo descargar la constancia", {
          description: res.error,
        });
        return;
      }
      const link = document.createElement("a");
      link.href = `data:application/pdf;base64,${res.data.base64}`;
      link.download = res.data.fileName;
      link.click();
      toast.success("Constancia oficial de disfrute descargada");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  // If no active employment
  if (!initialData.hasActiveEmployment) {
    return (
      <div className="flex-grow min-h-full px-6 sm:px-10 lg:px-14 pt-6 pb-28 md:pb-8 max-w-5xl mx-auto w-full space-y-6 animate-in fade-in duration-300">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-2.5">
            <Plane className="size-7 text-primary" />
            <span>Mis Vacaciones & Permisos</span>
          </h1>
        </div>

        <div className="py-20 px-6 flex flex-col items-center justify-center text-center space-y-4 bg-card border border-border/80 rounded-4xl p-8">
          <div className="size-20 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            <Palmtree className="size-10 stroke-[1.75]" />
          </div>

          <h3 className="text-xl font-extrabold text-foreground max-w-md">
            Sin relación laboral activa registrada
          </h3>
          <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
            Para consultar tu saldo legal de vacaciones (Art. 76 LFT) y enviar solicitudes de descanso o permisos a Recursos Humanos, es necesario contar con un contrato vigente formalizado en la plataforma.
          </p>

          <div className="flex items-center gap-3 pt-2 flex-wrap justify-center">
            <Button
              onClick={() => router.push("/dashboard/candidate/applications")}
              variant="outline"
              className="rounded-4xl text-xs font-semibold h-9 px-4 cursor-pointer"
            >
              Ver Mis Postulaciones
            </Button>
            <Button
              onClick={() => router.push("/dashboard/candidate/discovery")}
              className="rounded-4xl text-xs font-semibold h-9 px-4 bg-primary text-primary-foreground shadow-2xs cursor-pointer"
            >
              Explorar Vacantes
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const { balance, companyName, requests } = initialData;

  const pendingDaysCount = requests
    .filter((r) => r.status === "pendiente" || r.status === "visto_bueno")
    .reduce((acc, r) => acc + (Number(r.totalWorkingDays) || 0), 0);

  const pendingReqCount = requests.filter(
    (r) => r.status === "pendiente" || r.status === "visto_bueno"
  ).length;
  const resolvedReqCount = requests.filter(
    (r) => r.status === "aprobada" || r.status === "rechazada"
  ).length;

  const filteredRequests = requests.filter((req) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "in_progress") {
      return req.status === "pendiente" || req.status === "visto_bueno";
    }
    if (statusFilter === "resolved") {
      return req.status === "aprobada" || req.status === "rechazada";
    }
    return req.status === statusFilter;
  });

  const totalEntitled = balance?.totalDaysAccruedLFT ?? 12;
  const daysTaken = balance?.daysTaken ?? 0;
  const usedPercent =
    totalEntitled > 0 ? Math.min(100, Math.round((daysTaken / totalEntitled) * 100)) : 0;

  return (
    <div className="flex-grow min-h-full max-w-4xl mx-auto w-full space-y-5 pb-28 md:pb-8">
      {/* 1. Header M3 ligero (en móvil sin duplicar título de la Top App Bar) */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h1 className="hidden md:block text-2xl font-bold tracking-tight text-foreground">
            Vacaciones y Permisos
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Consulta tu saldo LFT y solicita días de descanso o permisos.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleRefresh}
            disabled={isRefreshing}
            aria-label="Actualizar solicitudes"
            className="size-12 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
          >
            <RotateCw className={cn("size-5", isRefreshing && "animate-spin")} />
          </Button>

          <Button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="hidden md:inline-flex rounded-full text-sm font-semibold min-h-12 px-5 gap-2 bg-primary text-primary-foreground cursor-pointer"
          >
            <Plus className="size-4" />
            <span>Solicitar Permiso</span>
          </Button>
        </div>
      </div>

      {/* 2. Tarjeta Única de Saldo Vacacional M3 + Detalle LFT integrado */}
      <Card className="p-4 sm:p-5 rounded-2xl bg-card border-border space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Saldo Vacacional LFT
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-foreground tabular-nums">
                {balance?.daysAvailable ?? 0}
              </span>
              <span className="text-sm font-medium text-muted-foreground">
                días disponibles
              </span>
            </div>
          </div>
          <div className="size-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Palmtree className="size-5" aria-hidden="true" />
          </div>
        </div>

        {/* Barra de progreso tonal */}
        <div className="space-y-2">
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${usedPercent}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
            <div>
              <span className="text-muted-foreground block">Derecho LFT</span>
              <span className="font-semibold text-foreground">{totalEntitled} días/año</span>
            </div>
            <div>
              <span className="text-muted-foreground block">Gozados</span>
              <span className="font-semibold text-foreground">{daysTaken} días</span>
            </div>
            <div>
              <span className="text-muted-foreground block">En trámite</span>
              <span className="font-semibold text-foreground">{pendingDaysCount} días</span>
            </div>
          </div>
        </div>

        {balance && (
          <details className="pt-3 border-t border-border">
            <summary className="min-h-12 -my-2 flex items-center justify-between gap-2 text-xs font-semibold text-primary cursor-pointer select-none list-none">
              <span className="flex items-center gap-1.5">
                <Info className="size-4 shrink-0" aria-hidden="true" />
                <span>Ver prima vacacional y vigencia LFT</span>
              </span>
              <span className="text-muted-foreground">Detalle</span>
            </summary>
            <div className="pt-3 space-y-2 text-xs text-muted-foreground">
              <p>
                <strong className="text-foreground">Prima Vacacional (Art. 80 LFT):</strong>{" "}
                {Math.round((balance.vacationPremiumRate ?? 0.25) * 100)}% mínimo legal
                {balance.vacationPremiumEstimatedAmount > 0 && (
                  <span className="text-primary font-semibold">
                    {" "}· Est. $
                    {balance.vacationPremiumEstimatedAmount.toLocaleString("es-MX", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{" "}
                    MXN
                  </span>
                )}
              </p>
              <p>
                <strong className="text-foreground">Ventana 6 meses:</strong>{" "}
                {formatMexicoDateShort(balance.enjoymentWindowEndDate)} ·{" "}
                <strong className="text-foreground">Prescripción:</strong>{" "}
                {formatMexicoDateShort(balance.prescriptionEndDate)}
              </p>
            </div>
          </details>
        )}
      </Card>

      {/* 3. M3 Segmented Button (3 pestañas sin scrollbar horizontal) */}
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Filtrar solicitudes de permisos"
          className="grid grid-cols-3 gap-1 p-1 rounded-full bg-muted/50 border border-border"
        >
          {(
            [
              { id: "all", label: "Todas", count: requests.length },
              { id: "in_progress", label: "En trámite", count: pendingReqCount },
              { id: "resolved", label: "Resueltas", count: resolvedReqCount },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.id)}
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

        {/* 4. Lista de Solicitudes o Estado Vacío sobre el fondo */}
        {filteredRequests.length === 0 ? (
          <div className="py-10 px-4 flex flex-col items-center justify-center text-center space-y-3">
            <div className="size-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
              <Calendar className="size-7 stroke-[1.75]" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-foreground">
              {statusFilter === "all"
                ? "Aún no tienes solicitudes"
                : "Sin solicitudes en esta categoría"}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-sm leading-relaxed">
              Programa tus vacaciones o permisos con anticipación para coordinar con tu equipo.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRequests.map((req) => (
              <article
                key={req.id}
                className="p-4 sm:p-5 rounded-2xl bg-card border border-border space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <h3 className="font-bold text-sm sm:text-base text-foreground leading-snug">
                      {req.typeLabel}
                    </h3>
                    <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
                        {req.startDate} al {req.endDate}
                      </span>
                      <span>·</span>
                      <span className="font-semibold text-foreground">
                        {req.totalWorkingDays} día{req.totalWorkingDays !== 1 ? "s" : ""} hábiles
                      </span>
                    </p>
                  </div>

                  {req.status === "aprobada" ? (
                    <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-xs font-semibold gap-1 px-2.5 py-1 rounded-full shrink-0">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      <span>Aprobada</span>
                    </Badge>
                  ) : req.status === "visto_bueno" ? (
                    <Badge variant="outline" className="bg-blue-500/10 text-blue-600 dark:text-blue-300 border-blue-500/30 text-xs font-semibold gap-1 px-2.5 py-1 rounded-full shrink-0">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      <span>Vo.Bo. Líder</span>
                    </Badge>
                  ) : req.status === "rechazada" ? (
                    <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 text-xs font-semibold gap-1 px-2.5 py-1 rounded-full shrink-0">
                      <XCircle className="size-3.5" aria-hidden="true" />
                      <span>Rechazada</span>
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-muted text-foreground border-border text-xs font-semibold gap-1 px-2.5 py-1 rounded-full shrink-0">
                      <Clock className="size-3.5" aria-hidden="true" />
                      <span>En revisión</span>
                    </Badge>
                  )}
                </div>

                {req.reason && (
                  <p className="text-xs text-muted-foreground bg-muted/40 px-3 py-2 rounded-xl">
                    <span className="font-semibold text-foreground mr-1">Motivo:</span>
                    {req.reason}
                  </p>
                )}

                {req.status === "rechazada" && req.rejectionReason && (
                  <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive space-y-1">
                    <span className="font-semibold block">Motivo de resolución:</span>
                    <p className="leading-relaxed">&ldquo;{req.rejectionReason}&rdquo;</p>
                  </div>
                )}

                {req.status === "aprobada" && req.requestType === "vacaciones" && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={downloadingId === req.id}
                    onClick={() => handleDownloadCertificate(req.id)}
                    className="w-full sm:w-auto rounded-full min-h-12 px-5 text-sm font-semibold gap-2 cursor-pointer"
                  >
                    <Download className="size-4" aria-hidden="true" />
                    <span>
                      {downloadingId === req.id
                        ? "Generando PDF..."
                        : "Descargar Constancia PDF"}
                    </span>
                  </Button>
                )}

                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2 border-t border-border">
                  <span>Solicitada el {req.requestedAt}</span>
                  {req.reviewedAt && (
                    <span>
                      Revisada {req.reviewedAt}
                      {req.reviewedBy ? ` · ${req.reviewedBy}` : ""}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* M3 Extended FAB al alcance del pulgar en móvil (encima de la cápsula inferior) */}
      <div className="md:hidden fixed bottom-[96px] right-5 z-40">
        <Button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="min-h-[56px] px-5 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm shadow-lg flex items-center gap-2 cursor-pointer active:scale-95 transition-transform"
        >
          <Plus className="size-5" aria-hidden="true" />
          <span>Solicitar</span>
        </Button>
      </div>

      {/* Leave Request Modal */}
      {balance && (
        <CandidateLeaveRequestModal
          isOpen={isModalOpen}
          onOpenChange={setIsModalOpen}
          companyId={initialData.companyId || ""}
          companyName={companyName || "Empresa"}
          employeeId={initialData.employeeId}
          daysAvailable={balance.daysAvailable}
          onSuccess={() => {
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
