"use client";

import * as React from "react";
import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import {
  ArrowLeft,
  ChevronRight,
  Download,
  Loader2,
  Plane,
  Plus,
  Search,
  Settings,
  X,
} from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatMexicoDateShort } from "@/lib/formatters";
import type { VacationRequest } from "../../types/employee-dossier";
import type {
  LeaveApprovalActor,
  LeaveApprovalMode,
} from "../../strategies/leave-approval.strategy";
import type { CompanyEmployeeRosterItem } from "../../services/company-dossier";
import { cn } from "@/lib/utils";

type MobileLeavesTab = "por_resolver" | "aprobada" | "todas" | "rechazada";

export interface MobileLeavesViewProps {
  requests: VacationRequest[];
  employees: CompanyEmployeeRosterItem[];
  departments: string[];
  approvalMode: LeaveApprovalMode;
  isAreaLeader: boolean;
  employeesOnLeaveToday: number;
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  departmentFilter: string;
  setDepartmentFilter: (val: string) => void;
  processingId: string | null;
  onDecision: (
    id: string,
    decision: "aprobada" | "rechazada",
    actor: LeaveApprovalActor,
    rejectionReason?: string
  ) => Promise<void>;
  onDownloadCertificate: (requestId: string) => Promise<void>;
  onOpenNew: () => void;
  onExport: () => void;
}

export function MobileLeavesView({
  requests,
  employees,
  departments,
  approvalMode,
  isAreaLeader,
  employeesOnLeaveToday,
  searchQuery,
  setSearchQuery,
  departmentFilter,
  setDepartmentFilter,
  processingId,
  onDecision,
  onDownloadCertificate,
  onOpenNew,
  onExport,
}: MobileLeavesViewProps) {
  const [mobileTab, setMobileTab] =
    React.useState<MobileLeavesTab>("por_resolver");
  const [isFiltersOpen, setIsFiltersOpen] = React.useState(false);
  const [isActionsOpen, setIsActionsOpen] = React.useState(false);
  const [detailReq, setDetailReq] = React.useState<VacationRequest | null>(
    null
  );
  const [pendingDecision, setPendingDecision] = React.useState<{
    req: VacationRequest;
    decision: "aprobada" | "rechazada";
    actor: LeaveApprovalActor;
  } | null>(null);
  const [rejectionReason, setRejectionReason] = React.useState("");

  React.useEffect(() => {
    const handleOpenActions = () => setIsActionsOpen(true);
    window.addEventListener("open-leaves-actions-menu", handleOpenActions);
    return () => {
      window.removeEventListener("open-leaves-actions-menu", handleOpenActions);
    };
  }, []);

  const balanceByEmployeeId = React.useMemo(() => {
    const map = new Map<string, number>();
    const nowYear = new Date().getFullYear();
    for (const emp of employees) {
      if (!emp.hireDate) continue;
      const hireYear = Number(emp.hireDate.slice(0, 4));
      const years = Number.isFinite(hireYear) ? Math.max(1, nowYear - hireYear) : 1;
      // Art. 76 LFT: 12 días año 1, +2 por año hasta año 5 (20), luego +2 cada 5 años
      const entitled =
        years <= 5 ? 10 + years * 2 : 20 + Math.floor((years - 1) / 5) * 2;
      const taken = requests
        .filter(
          (r) =>
            r.employeeId === emp.id &&
            r.status === "aprobada" &&
            r.requestType === "vacaciones"
        )
        .reduce((sum, r) => sum + r.totalWorkingDays, 0);
      map.set(emp.id, Math.max(0, entitled - taken));
    }
    return map;
  }, [employees, requests]);

  const pendingCount = requests.filter(
    (r) => r.status === "pendiente" || r.status === "visto_bueno"
  ).length;
  const approvedCount = requests.filter((r) => r.status === "aprobada").length;
  const rejectedCount = requests.filter((r) => r.status === "rechazada").length;

  const visibleRequests = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      const matchesSearch =
        !q ||
        req.employeeName.toLowerCase().includes(q) ||
        req.department.toLowerCase().includes(q) ||
        req.typeLabel.toLowerCase().includes(q);
      const matchesTab =
        mobileTab === "todas"
          ? true
          : mobileTab === "por_resolver"
            ? req.status === "pendiente" || req.status === "visto_bueno"
            : req.status === mobileTab;
      const matchesDept =
        departmentFilter === "all" || req.department === departmentFilter;
      return matchesSearch && matchesTab && matchesDept;
    });
  }, [requests, searchQuery, mobileTab, departmentFilter]);

  const hasRequests = requests.length > 0;
  const hasDeptFilter = departmentFilter !== "all";

  const formatRange = (start: string, end: string) => {
    const s = formatMexicoDateShort(start).replace(/\s+\d{4}$/, "");
    const e = formatMexicoDateShort(end).replace(/\s+\d{4}$/, "");
    return `${s} al ${e}`;
  };

  const resolveActorFor = (req: VacationRequest): LeaveApprovalActor =>
    isAreaLeader || (approvalMode === "two_step" && req.status === "pendiente")
      ? "area_leader"
      : "hr";

  const canActOn = (req: VacationRequest): boolean => {
    const isOpen = req.status === "pendiente" || req.status === "visto_bueno";
    if (!isOpen) return false;
    if (isAreaLeader && req.status !== "pendiente") return false;
    return true;
  };

  const handleConfirmDecision = async () => {
    if (!pendingDecision) return;
    const { req, decision, actor } = pendingDecision;
    const cleanReason =
      decision === "rechazada" ? rejectionReason.trim() || undefined : undefined;
    setPendingDecision(null);
    setRejectionReason("");
    await onDecision(req.id, decision, actor, cleanReason);
    if (detailReq?.id === req.id) {
      setDetailReq(null);
    }
  };

  return (
    <div className="md:hidden flex flex-col gap-3 w-full pb-28">
      {/* Sin solicitudes: solo mensaje corto y botón flotante, sin pestañas ni filtros */}
      {!hasRequests ? (
        <div className="py-16 px-4 text-center flex flex-col items-center gap-2">
          <div className="size-10 rounded-full bg-muted text-muted-foreground flex items-center justify-center">
            <Plane aria-hidden="true" className="size-5" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">
            Sin solicitudes de ausencia
          </p>
        </div>
      ) : (
        <>
          {/* Métricas en una sola línea */}
          <p className="text-xs font-medium text-muted-foreground px-0.5 tabular-nums">
            {pendingCount} por resolver · {employeesOnLeaveToday}{" "}
            {employeesOnLeaveToday === 1 ? "ausente hoy" : "ausentes hoy"}
          </p>

          {/* Búsqueda + botón ⚙ para Área */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
              />
              <input
                id="mobile-leaves-search"
                type="text"
                aria-label="Buscar solicitudes"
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
              aria-label="Filtrar por área"
              className="relative size-11 shrink-0 rounded-xl border-input bg-background text-foreground active:bg-muted cursor-pointer"
            >
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              {hasDeptFilter && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 size-2 rounded-full bg-primary"
                />
              )}
            </Button>
          </div>

          {/* Pestañas: Por resolver primero */}
          <Tabs
            value={mobileTab}
            onValueChange={(val) => {
              if (
                val === "por_resolver" ||
                val === "aprobada" ||
                val === "todas" ||
                val === "rechazada"
              ) {
                setMobileTab(val);
              }
            }}
          >
            <TabsList
              variant="line"
              className="w-full justify-start border-b border-border rounded-none p-0 h-auto gap-5 flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {[
                { key: "por_resolver", label: "Por resolver", count: pendingCount },
                { key: "aprobada", label: "Aprobadas", count: approvedCount },
                { key: "todas", label: "Todas", count: requests.length },
                { key: "rechazada", label: "Rechazadas", count: rejectedCount },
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
          {visibleRequests.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {mobileTab === "por_resolver"
                ? "Todo al día · Sin solicitudes por resolver"
                : "Sin solicitudes en esta vista"}
            </p>
          ) : (
            <div className="space-y-2.5">
              {visibleRequests.map((req) => {
                const isOpen = canActOn(req);
                const balance = balanceByEmployeeId.get(req.employeeId);
                const stepBadge =
                  approvalMode === "two_step" &&
                  (req.status === "pendiente" || req.status === "visto_bueno")
                    ? req.status === "pendiente"
                      ? "1 de 2"
                      : "2 de 2"
                    : null;
                const statusBadge =
                  req.status === "aprobada"
                    ? { label: "Aprobada", className: "bg-success text-success-foreground" }
                    : req.status === "rechazada"
                      ? {
                          label: "Rechazada",
                          className:
                            "bg-[#fcebe9] text-[#a6302a] dark:bg-[#3e2220] dark:text-[#f29b94]",
                        }
                      : null;

                return (
                  <div
                    key={req.id}
                    className="rounded-2xl border border-border bg-card overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setDetailReq(req)}
                      className="w-full text-left px-4 py-3 active:bg-muted transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground truncate">
                          {req.employeeName}
                        </span>
                        {stepBadge ? (
                          <span className="inline-flex shrink-0 items-center rounded-lg bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                            {stepBadge}
                          </span>
                        ) : statusBadge ? (
                          <span
                            className={cn(
                              "inline-flex shrink-0 items-center rounded-lg px-2.5 py-0.5 text-xs font-medium",
                              statusBadge.className
                            )}
                          >
                            {statusBadge.label}
                          </span>
                        ) : (
                          <ChevronRight
                            aria-hidden="true"
                            className="size-4 text-muted-foreground shrink-0"
                          />
                        )}
                      </div>

                      <p className="mt-1 text-xs text-foreground/90 truncate">
                        {req.typeLabel} · {req.totalWorkingDays}{" "}
                        {req.totalWorkingDays === 1 ? "día" : "días"}
                      </p>

                      <p className="mt-0.5 text-xs text-muted-foreground truncate tabular-nums">
                        {formatRange(req.startDate, req.endDate)}
                        {balance !== undefined ? ` · Saldo: ${balance}d` : ""}
                      </p>
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-3 pt-1 grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={processingId === req.id}
                          onClick={() => {
                            setRejectionReason("");
                            setPendingDecision({
                              req,
                              decision: "rechazada",
                              actor: resolveActorFor(req),
                            });
                          }}
                          className="min-h-11 rounded-xl text-xs font-semibold text-destructive border-destructive/30 cursor-pointer"
                        >
                          Rechazar
                        </Button>
                        <Button
                          type="button"
                          disabled={processingId === req.id}
                          onClick={() =>
                            setPendingDecision({
                              req,
                              decision: "aprobada",
                              actor: resolveActorFor(req),
                            })
                          }
                          className="min-h-11 rounded-xl text-xs font-semibold cursor-pointer"
                        >
                          {processingId === req.id ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            "Aprobar"
                          )}
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Botón flotante + Ausencia sobre la barra inferior */}
      <button
        type="button"
        onClick={onOpenNew}
        aria-label="Registrar ausencia"
        className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] z-40 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg active:scale-[0.98] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <Plus aria-hidden="true" className="size-5 shrink-0" />
        <span>Ausencia</span>
      </button>

      {/* Detalle a pantalla completa (oculta barra inferior) */}
      {detailReq && (
        <div className="fixed inset-0 z-[60] bg-background flex flex-col">
          <header className="shrink-0 flex min-h-14 items-center gap-1 px-4 pt-[env(safe-area-inset-top,0px)] bg-background">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setDetailReq(null)}
              aria-label="Regresar a ausencias"
              className="-ml-2 size-12 shrink-0 rounded-full text-foreground active:bg-muted cursor-pointer"
            >
              <ArrowLeft aria-hidden="true" className="size-5" />
            </Button>
            <h2 className="text-base font-semibold text-foreground truncate flex-1">
              {detailReq.employeeName}
            </h2>
          </header>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-2 pb-6 space-y-4">
            <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
              <div className="px-4 py-3 flex justify-between text-sm">
                <span className="text-muted-foreground">Tipo</span>
                <span className="font-medium text-foreground">
                  {detailReq.typeLabel}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between text-sm">
                <span className="text-muted-foreground">Fechas</span>
                <span className="font-medium text-foreground tabular-nums">
                  {formatRange(detailReq.startDate, detailReq.endDate)}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between text-sm">
                <span className="text-muted-foreground">Duración</span>
                <span className="font-medium text-foreground tabular-nums">
                  {detailReq.totalWorkingDays}{" "}
                  {detailReq.totalWorkingDays === 1 ? "día hábil" : "días hábiles"}
                </span>
              </div>
              {balanceByEmployeeId.get(detailReq.employeeId) !== undefined && (
                <div className="px-4 py-3 flex justify-between text-sm">
                  <span className="text-muted-foreground">Saldo disponible</span>
                  <span className="font-medium text-foreground tabular-nums">
                    {balanceByEmployeeId.get(detailReq.employeeId)} días
                  </span>
                </div>
              )}
            </div>

            {detailReq.reason && (
              <div className="rounded-2xl border border-border bg-card p-4 space-y-1">
                <span className="text-xs font-medium text-muted-foreground block">
                  Motivo
                </span>
                <p className="text-sm text-foreground leading-relaxed">
                  {detailReq.reason}
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-border bg-card p-4 space-y-1">
              <span className="text-xs font-medium text-muted-foreground block">
                Historial de aprobación
              </span>
              <p className="text-sm text-foreground">
                {detailReq.reviewedBy
                  ? `${detailReq.reviewedBy}${detailReq.reviewedAt ? ` · ${detailReq.reviewedAt}` : ""}`
                  : approvalMode === "two_step"
                    ? "Pendiente (Paso 1 de 2 · Vo.Bo. Líder)"
                    : "Pendiente de revisión por RH"}
              </p>
            </div>

            {detailReq.status === "aprobada" && (
              <Button
                type="button"
                variant="outline"
                disabled={processingId === detailReq.id}
                onClick={() => onDownloadCertificate(detailReq.id)}
                className="min-h-12 w-full rounded-xl text-sm font-semibold gap-2 cursor-pointer"
              >
                <Download aria-hidden="true" className="size-4" />
                <span>Descargar constancia PDF</span>
              </Button>
            )}
          </div>

          {canActOn(detailReq) && (
            <div className="shrink-0 border-t border-border bg-background px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={processingId === detailReq.id}
                onClick={() => {
                  setRejectionReason("");
                  setPendingDecision({
                    req: detailReq,
                    decision: "rechazada",
                    actor: resolveActorFor(detailReq),
                  });
                }}
                className="min-h-12 rounded-xl text-sm font-semibold text-destructive border-destructive/30 cursor-pointer"
              >
                Rechazar
              </Button>
              <Button
                type="button"
                disabled={processingId === detailReq.id}
                onClick={() =>
                  setPendingDecision({
                    req: detailReq,
                    decision: "aprobada",
                    actor: resolveActorFor(detailReq),
                  })
                }
                className="min-h-12 rounded-xl text-sm font-semibold cursor-pointer"
              >
                Aprobar
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Confirmación antes de Aprobar o Rechazar (con motivo al rechazar) */}
      <AlertDialog
        open={pendingDecision !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDecision(null);
            setRejectionReason("");
          }
        }}
      >
        <AlertDialogContent className="z-[70] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingDecision?.decision === "aprobada"
                ? "¿Aprobar esta solicitud?"
                : "¿Rechazar esta solicitud?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDecision
                ? `${pendingDecision.req.employeeName} · ${pendingDecision.req.typeLabel} (${pendingDecision.req.totalWorkingDays} días).`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {pendingDecision?.decision === "rechazada" && (
            <div className="space-y-1.5">
              <label
                htmlFor="leave-rejection-reason"
                className="text-xs font-medium text-muted-foreground"
              >
                Motivo del rechazo
              </label>
              <Textarea
                id="leave-rejection-reason"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explica brevemente el motivo al colaborador..."
                className="min-h-[80px] rounded-xl text-sm"
              />
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 rounded-xl">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={
                pendingDecision?.decision === "rechazada" &&
                rejectionReason.trim().length < 3
              }
              onClick={handleConfirmDecision}
              className={cn(
                "min-h-11 rounded-xl",
                pendingDecision?.decision === "rechazada" &&
                  "bg-destructive text-destructive-foreground hover:bg-destructive/90"
              )}
            >
              {pendingDecision?.decision === "aprobada"
                ? "Confirmar aprobación"
                : "Confirmar rechazo"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Sheet de filtro Área (⚙) */}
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
              htmlFor="mobile-leaves-dept"
              className="text-xs font-medium text-muted-foreground"
            >
              Área
            </label>
            <Select
              value={departmentFilter}
              onValueChange={(val) => setDepartmentFilter(val || "all")}
            >
              <SelectTrigger
                id="mobile-leaves-dept"
                className="h-11 data-[size=default]:h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
              >
                <SelectValue>
                  {departmentFilter === "all"
                    ? "Todas las áreas"
                    : departmentFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las áreas</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <SheetFooter className="px-5 pt-5 pb-2 flex-row gap-2">
            {hasDeptFilter && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setDepartmentFilter("all")}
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

      {/* Menú ⋯: Exportar CSV y Reglas de aprobación */}
      <Sheet open={isActionsOpen} onOpenChange={setIsActionsOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-2xl pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]"
        >
          <SheetHeader className="px-5 pt-5 pb-2">
            <SheetTitle>Opciones</SheetTitle>
          </SheetHeader>
          <div className="px-4">
            <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
              <button
                type="button"
                disabled={!hasRequests}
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

              {!isAreaLeader && (
                <Link
                  href="/dashboard/company/rules"
                  onClick={() => setIsActionsOpen(false)}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 active:bg-muted"
                >
                  <span className="flex items-center gap-3">
                    <Settings
                      aria-hidden="true"
                      className="size-5 text-muted-foreground shrink-0"
                    />
                    <span className="text-sm font-medium text-foreground">
                      Reglas de aprobación
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 text-muted-foreground shrink-0"
                  />
                </Link>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
