"use client";

import * as React from "react";
import { SlidersHorizontal } from "lucide-react";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronRight,
  Download,
  Paperclip,
  Plus,
  Search,
  X,
} from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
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
import { formatMexicoDateShort } from "@/lib/formatters";
import type { LaborIncident } from "../../types/incidents";
import { cn } from "@/lib/utils";

const CATEGORY_LABELS: Record<string, string> = {
  all: "Todas las categorías",
  falta_injustificada: "Falta injustificada",
  retardo: "Retardo",
  accidente: "Accidente de trabajo",
  incapacidad: "Incapacidad médica",
  queja: "Queja / Conducta",
  permiso: "Permiso especial",
  suspension: "Suspensión",
  incumplimiento: "Acta administrativa",
  reconocimiento: "Reconocimiento",
  otro: "Otra incidencia",
};

export interface MobileIncidentsViewProps {
  incidents: LaborIncident[];
  filteredIncidents: LaborIncident[];
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  statusFilter: string;
  setStatusFilter: (val: string) => void;
  categoryFilter: string;
  setCategoryFilter: (val: string) => void;
  pendingCount: number;
  approvedCount: number;
  resolvedCount: number;
  rejectedCount: number;
  criticalCount: number;
  recognitionCount: number;
  isAreaLeader: boolean;
  onOpenNew: () => void;
  onOpenEvidenceModal: (inc: LaborIncident) => void;
  onResolve: (
    id: string,
    newStatus: "aprobado" | "rechazado" | "resuelto"
  ) => Promise<void>;
  onExport: () => void;
}

export function MobileIncidentsView({
  incidents,
  filteredIncidents,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  categoryFilter,
  setCategoryFilter,
  pendingCount,
  approvedCount,
  resolvedCount,
  rejectedCount,
  criticalCount,
  recognitionCount,
  isAreaLeader,
  onOpenNew,
  onOpenEvidenceModal,
  onResolve,
  onExport,
}: MobileIncidentsViewProps) {
  const [onlyHighSeverity, setOnlyHighSeverity] = React.useState(false);
  const [isFiltersOpen, setIsFiltersOpen] = React.useState(false);
  const [isActionsOpen, setIsActionsOpen] = React.useState(false);
  const [detailIncident, setDetailIncident] =
    React.useState<LaborIncident | null>(null);
  const [isResolving, setIsResolving] = React.useState(false);

  React.useEffect(() => {
    const handleOpenActions = () => setIsActionsOpen(true);
    window.addEventListener("open-incidents-actions-menu", handleOpenActions);
    return () => {
      window.removeEventListener(
        "open-incidents-actions-menu",
        handleOpenActions
      );
    };
  }, []);

  const visibleList = React.useMemo(() => {
    if (!onlyHighSeverity) return filteredIncidents;
    return filteredIncidents.filter(
      (i) =>
        i.severity === "alta" ||
        i.severity === "critica" ||
        i.category === "falta_injustificada" ||
        i.category === "incumplimiento"
    );
  }, [filteredIncidents, onlyHighSeverity]);

  const hasIncidents = incidents.length > 0;
  const hasCategoryFilter = categoryFilter !== "all";

  const getStatusPill = (status: LaborIncident["status"]) => {
    if (status === "aprobado") {
      return { label: "Aprobada", className: "bg-success text-success-foreground" };
    }
    if (status === "resuelto") {
      return { label: "Resuelta", className: "bg-success text-success-foreground" };
    }
    if (status === "pendiente") {
      return { label: "Pendiente", className: "bg-warning text-warning-foreground" };
    }
    if (status === "por_aclarar") {
      return {
        label: "Por aclarar",
        className:
          "bg-[#e8f2fb] text-[#184c78] dark:bg-[#213748] dark:text-[#abd6f5]",
      };
    }
    return {
      label: "Rechazada",
      className:
        "bg-[#fcebe9] text-[#a6302a] dark:bg-[#3e2220] dark:text-[#f29b94]",
    };
  };

  const handleDetailResolve = async (status: "aprobado" | "rechazado") => {
    if (!detailIncident) return;
    setIsResolving(true);
    try {
      await onResolve(detailIncident.id, status);
      setDetailIncident(null);
    } finally {
      setIsResolving(false);
    }
  };

  return (
    <div className="md:hidden flex flex-col gap-3 w-full pb-28">
      {/* Sin registros: solo mensaje corto y el botón flotante, sin pestañas ni filtros */}
      {!hasIncidents ? (
        <div className="py-16 px-4 text-center flex flex-col items-center gap-2">
          <div className="size-10 rounded-full bg-muted text-muted-foreground flex items-center justify-center">
            <CheckCircle2 aria-hidden="true" className="size-5" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">
            Sin incidencias registradas
          </p>
        </div>
      ) : (
        <>
          {/* Métricas compactas tocables en una fila (al tocar filtran la lista) */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setOnlyHighSeverity(false);
                setCategoryFilter("all");
                setStatusFilter(
                  statusFilter === "pendiente" ? "all" : "pendiente"
                );
              }}
              className={cn(
                "rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer active:bg-muted",
                statusFilter === "pendiente"
                  ? "border-primary bg-primary/5"
                  : "border-border bg-card"
              )}
            >
              <span className="text-base font-bold leading-5 text-foreground tabular-nums block">
                {pendingCount}
              </span>
              <span className="text-[11px] text-muted-foreground truncate block">
                Por resolver
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter("all");
                setCategoryFilter("all");
                setOnlyHighSeverity((prev) => !prev);
              }}
              className={cn(
                "rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer active:bg-muted",
                onlyHighSeverity
                  ? "border-primary bg-primary/5"
                  : "border-border bg-card"
              )}
            >
              <span className="text-base font-bold leading-5 text-foreground tabular-nums block">
                {criticalCount}
              </span>
              <span className="text-[11px] text-muted-foreground truncate block">
                Altas
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOnlyHighSeverity(false);
                setStatusFilter("all");
                setCategoryFilter(
                  categoryFilter === "reconocimiento" ? "all" : "reconocimiento"
                );
              }}
              className={cn(
                "rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer active:bg-muted",
                categoryFilter === "reconocimiento"
                  ? "border-primary bg-primary/5"
                  : "border-border bg-card"
              )}
            >
              <span className="text-base font-bold leading-5 text-foreground tabular-nums block">
                {recognitionCount}
              </span>
              <span className="text-[11px] text-muted-foreground truncate block">
                Méritos
              </span>
            </button>
          </div>

          {/* Búsqueda + botón ⚙ para categoría */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
              />
              <input
                id="mobile-incidents-search"
                type="text"
                aria-label="Buscar incidencias"
                placeholder="Buscar"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-9 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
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
              aria-label="Filtrar por categoría"
              className="relative size-11 shrink-0 rounded-xl border-input bg-background text-foreground active:bg-muted cursor-pointer"
            >
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              {hasCategoryFilter && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 size-2 rounded-full bg-primary"
                />
              )}
            </Button>
          </div>

          {/* Pestañas deslizables */}
          <Tabs
            value={statusFilter === "impacto" ? "all" : statusFilter}
            onValueChange={(val) => {
              if (typeof val === "string") setStatusFilter(val);
            }}
          >
            <TabsList
              variant="line"
              className="w-full justify-start border-b border-border rounded-none p-0 h-auto gap-5 flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {[
                { key: "all", label: "Todas", count: incidents.length },
                { key: "pendiente", label: "Pendientes", count: pendingCount },
                { key: "aprobado", label: "Aprobadas", count: approvedCount },
                { key: "resuelto", label: "Resueltas", count: resolvedCount },
                { key: "rechazado", label: "Rechazadas", count: rejectedCount },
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

          {/* Lista de tarjetas */}
          {visibleList.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm text-muted-foreground">
                Sin coincidencias con estos filtros
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setCategoryFilter("all");
                  setStatusFilter("all");
                  setOnlyHighSeverity(false);
                }}
                className="h-10 rounded-xl text-xs text-primary cursor-pointer"
              >
                Limpiar filtros
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleList.map((inc) => {
                const pill = getStatusPill(inc.status);
                const isRecognition = inc.category === "reconocimiento";
                const isHighSeverity =
                  inc.severity === "alta" || inc.severity === "critica";
                const shortDate = formatMexicoDateShort(
                  inc.incidentDate
                ).replace(/\s+\d{4}$/, "");

                return (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => setDetailIncident(inc)}
                    className="w-full text-left rounded-2xl border border-border bg-card px-4 py-3 active:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        {isRecognition && (
                          <Award
                            aria-hidden="true"
                            className="size-4 text-primary shrink-0"
                          />
                        )}
                        <span className="text-sm font-semibold text-foreground truncate">
                          {inc.employeeName}
                        </span>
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

                    <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">
                        {inc.categoryLabel} · {shortDate}
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        {inc.evidenceFileName && (
                          <Paperclip
                            aria-label="Con evidencia"
                            className="size-3.5 text-muted-foreground"
                          />
                        )}
                        <ChevronRight aria-hidden="true" className="size-4" />
                      </span>
                    </div>

                    {isHighSeverity && (
                      <p className="mt-1.5 text-xs font-medium text-destructive">
                        Severidad alta
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Botón flotante + Incidencia sobre la barra inferior */}
      <button
        type="button"
        onClick={onOpenNew}
        aria-label="Registrar incidencia"
        className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] z-40 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg active:scale-[0.98] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <Plus aria-hidden="true" className="size-5 shrink-0" />
        <span>Incidencia</span>
      </button>

      {/* Detalle a pantalla completa (oculta barra inferior; Aprobar/Rechazar fijos abajo) */}
      {detailIncident && (
        <div className="fixed inset-0 z-[60] bg-background flex flex-col">
          <header className="shrink-0 flex min-h-14 items-center gap-1 px-4 pt-[env(safe-area-inset-top,0px)] bg-background">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setDetailIncident(null)}
              aria-label="Regresar a incidencias"
              className="-ml-2 size-12 shrink-0 rounded-full text-foreground active:bg-muted cursor-pointer"
            >
              <ArrowLeft aria-hidden="true" className="size-5" />
            </Button>
            <h2 className="text-base font-semibold text-foreground truncate flex-1">
              {detailIncident.employeeName}
            </h2>
          </header>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-2 pb-6 space-y-4">
            <div className="rounded-2xl border border-border bg-card p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {detailIncident.title}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {detailIncident.categoryLabel} ·{" "}
                    {formatMexicoDateShort(detailIncident.incidentDate)}
                  </p>
                </div>
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center rounded-lg px-2.5 py-0.5 text-xs font-medium",
                    getStatusPill(detailIncident.status).className
                  )}
                >
                  {getStatusPill(detailIncident.status).label}
                </span>
              </div>

              {detailIncident.description && (
                <p className="text-sm text-foreground/90 leading-relaxed pt-1 border-t border-border/60">
                  {detailIncident.description}
                </p>
              )}

              <p className="text-xs text-muted-foreground">
                Responsable: {detailIncident.responsibleSupervisor}
              </p>
            </div>

            {detailIncident.evidenceFileName && (
              <button
                type="button"
                onClick={() => {
                  const target = detailIncident;
                  setDetailIncident(null);
                  onOpenEvidenceModal(target);
                }}
                className="w-full min-h-[56px] rounded-2xl border border-border bg-card px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Paperclip
                    aria-hidden="true"
                    className="size-5 text-primary shrink-0"
                  />
                  <span className="text-sm font-medium text-foreground truncate">
                    {detailIncident.evidenceFileName}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 text-muted-foreground shrink-0"
                />
              </button>
            )}
          </div>

          {!isAreaLeader && detailIncident.status === "pendiente" && (
            <div className="shrink-0 border-t border-border bg-background px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={isResolving}
                onClick={() => handleDetailResolve("rechazado")}
                className="min-h-12 rounded-xl text-sm font-semibold text-destructive border-destructive/30 cursor-pointer"
              >
                Rechazar
              </Button>
              <Button
                type="button"
                disabled={isResolving}
                onClick={() => handleDetailResolve("aprobado")}
                className="min-h-12 rounded-xl text-sm font-semibold cursor-pointer"
              >
                Aprobar
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Panel inferior de filtro Categoría */}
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
              htmlFor="mobile-incidents-category"
              className="text-xs font-medium text-muted-foreground"
            >
              Categoría
            </label>
            <Select
              value={categoryFilter}
              onValueChange={(val) => setCategoryFilter(val || "all")}
            >
              <SelectTrigger
                id="mobile-incidents-category"
                aria-label="Filtrar por categoría"
                className="h-11 data-[size=default]:h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
              >
                <SelectValue>
                  {CATEGORY_LABELS[categoryFilter] || categoryFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                  <SelectItem
                    key={key}
                    value={key}
                    className="text-sm cursor-pointer"
                  >
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <SheetFooter className="px-5 pt-5 pb-2 flex-row gap-2">
            {hasCategoryFilter && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setCategoryFilter("all")}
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

      {/* Menú ⋯: Exportar CSV */}
      <Sheet open={isActionsOpen} onOpenChange={setIsActionsOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-2xl pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]"
        >
          <SheetHeader className="px-5 pt-5 pb-2">
            <SheetTitle>Acciones</SheetTitle>
          </SheetHeader>
          <div className="px-4">
            <div className="rounded-2xl border border-border bg-card overflow-hidden">
              <button
                type="button"
                disabled={!hasIncidents}
                onClick={() => {
                  setIsActionsOpen(false);
                  onExport();
                }}
                className="w-full min-h-[52px] px-4 py-3 flex items-center gap-3 text-left active:bg-muted disabled:opacity-45 cursor-pointer"
              >
                <Download
                  aria-hidden="true"
                  className="size-5 text-muted-foreground shrink-0"
                />
                <span className="text-sm font-medium text-foreground">
                  Exportar CSV
                </span>
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
