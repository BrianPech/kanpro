"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Plane,
  CheckCircle2,
  Plus,
  Search,
  Sparkles,
  Download,
  Loader2,
  AlertTriangle,
  Clock,
  X,
  RotateCcw,
  Check,
} from "@/components/ui/icons";
import { SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { downloadSafeCsv } from "../../utils/csv-sanitizer";
import { cn } from "@/lib/utils";
import { getMexicoDateISO } from "@/lib/formatters";
import { VacationRequest } from "../../types/employee-dossier";
import { VacationRequestModal } from "./vacation-request-modal";
import { MobileLeavesView } from "./mobile-leaves-view";
import {
  respondToCompanyLeaveAction,
  updateCompanyLeaveApprovalModeAction,
  generateCompanyLeaveCertificateAction,
} from "../../actions/leaves";
import { CompanyEmployeeRosterItem } from "../../services/company-dossier";
import { CompanyStatusBadge } from "../shared/company-status-badge";
import type {
  LeaveApprovalMode,
  LeaveApprovalActor,
} from "../../strategies/leave-approval.strategy";
import type { CompanyMemberRole } from "../../schemas/tenant.schema";

interface CompanyLeavesViewProps {
  initialRequests: VacationRequest[];
  companyName: string;
  initialApprovalMode?: LeaveApprovalMode;
  employees?: CompanyEmployeeRosterItem[];
  userRole?: CompanyMemberRole;
  managedDepartments?: string[];
  stats: {
    pendingCount: number;
    approvedThisMonth: number;
    employeesOnLeaveToday: number;
    averageVacationBalance: number;
  };
}

export interface DepartmentOverlapGroup {
  department: string;
  requests: VacationRequest[];
  hasConflict: boolean;
}

export function computeDepartmentOverlaps(
  requests: VacationRequest[]
): DepartmentOverlapGroup[] {
  const active = requests.filter(
    (r) =>
      r.status === "pendiente" ||
      r.status === "visto_bueno" ||
      r.status === "aprobada"
  );
  const byDept = new Map<string, VacationRequest[]>();
  for (const req of active) {
    const dept = req.department || "Operaciones";
    const list = byDept.get(dept) || [];
    list.push(req);
    byDept.set(dept, list);
  }

  return Array.from(byDept.entries()).map(([department, deptReqs]) => {
    let hasConflict = false;
    for (let i = 0; i < deptReqs.length; i++) {
      for (let j = i + 1; j < deptReqs.length; j++) {
        const a = deptReqs[i];
        const b = deptReqs[j];
        if (a.startDate <= b.endDate && a.endDate >= b.startDate) {
          hasConflict = true;
          break;
        }
      }
      if (hasConflict) break;
    }
    return { department, requests: deptReqs, hasConflict };
  });
}

type LeavesTab = "todas" | "por_resolver" | "aprobada" | "rechazada" | "solapamientos";

export function CompanyLeavesView({
  initialRequests,
  initialApprovalMode = "single_step",
  employees = [],
  userRole,
  managedDepartments = [],
  stats: initialStats,
}: CompanyLeavesViewProps) {
  const isAreaLeader = userRole === "area_leader";
  const [requests, setRequests] = useState<VacationRequest[]>(initialRequests);
  const [approvalMode, setApprovalMode] =
    useState<LeaveApprovalMode>(initialApprovalMode);
  const [activeTab, setActiveTab] = useState<LeavesTab>("todas");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const departments = Array.from(
    new Set(requests.map((r) => r.department || "Operaciones"))
  );

  const pendingCount = requests.filter(
    (r) => r.status === "pendiente" || r.status === "visto_bueno"
  ).length;
  const approvedCount = requests.filter((r) => r.status === "aprobada").length;
  const rejectedCount = requests.filter((r) => r.status === "rechazada").length;

  const filteredRequests = requests.filter((req) => {
    const query = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !query ||
      req.employeeName.toLowerCase().includes(query) ||
      req.department.toLowerCase().includes(query) ||
      req.typeLabel.toLowerCase().includes(query);

    const matchesTab =
      activeTab === "todas" || activeTab === "solapamientos"
        ? true
        : activeTab === "por_resolver"
          ? req.status === "pendiente" || req.status === "visto_bueno"
          : req.status === activeTab;

    const matchesDept =
      departmentFilter === "all" || req.department === departmentFilter;

    return matchesSearch && matchesTab && matchesDept;
  });

  const overlapGroups = computeDepartmentOverlaps(
    departmentFilter === "all"
      ? requests
      : requests.filter((r) => r.department === departmentFilter)
  );
  const conflictDeptsCount = overlapGroups.filter((g) => g.hasConflict).length;

  const isFiltered =
    searchQuery.trim().length > 0 || departmentFilter !== "all";

  const tabTotal =
    activeTab === "por_resolver"
      ? pendingCount
      : activeTab === "aprobada"
        ? approvedCount
        : activeTab === "rechazada"
          ? rejectedCount
          : activeTab === "solapamientos"
            ? overlapGroups.length
            : requests.length;

  const handleClearFilters = () => {
    setSearchQuery("");
    setDepartmentFilter("all");
  };

  const handleModeChange = async (nextMode: LeaveApprovalMode) => {
    if (nextMode === approvalMode) return;
    const prev = approvalMode;
    setApprovalMode(nextMode);
    const res = await updateCompanyLeaveApprovalModeAction(nextMode);
    if (!res.success) {
      setApprovalMode(prev);
      toast.error("No se pudo cambiar el flujo de aprobación", {
        description: res.error,
      });
      return;
    }
    toast.success(
      nextMode === "two_step"
        ? "Aprobación en 2 pasos activada (Vo.Bo. Líder → RH)"
        : "Aprobación directa de RH activada (1 paso)"
    );
  };

  const handleDecision = async (
    id: string,
    decision: "aprobada" | "rechazada",
    actor: LeaveApprovalActor = "hr",
    rejectionReason?: string
  ) => {
    try {
      setProcessingId(id);
      const res = await respondToCompanyLeaveAction({
        requestId: id,
        decision,
        actor,
        rejectionReason,
      });

      if (!res.success || !res.data) {
        toast.error("No se pudo procesar la solicitud", {
          description: res.error,
        });
        return;
      }

      const nextStatus = res.data.status as VacationRequest["status"];
      setRequests((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status: nextStatus,
                reviewedAt: "Hoy",
                reviewedBy:
                  actor === "area_leader"
                    ? "Líder de Área (Vo.Bo.)"
                    : "Recursos Humanos",
              }
            : r
        )
      );

      if (nextStatus === "visto_bueno") {
        toast.success("Vo.Bo. de Líder de Área registrado", {
          description: res.message,
        });
      } else if (nextStatus === "aprobada") {
        toast.success("Solicitud aprobada con éxito", {
          description:
            res.message ||
            "Los días han sido descontados del saldo de vacaciones del empleado.",
        });
      } else {
        toast.error("Solicitud rechazada", {
          description:
            res.message || "Se ha notificado al empleado sobre la resolución.",
        });
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Error al procesar la resolución de la solicitud.";
      toast.error(msg);
    } finally {
      setProcessingId(null);
    }
  };

  const handleDownloadCertificate = async (requestId: string) => {
    try {
      setProcessingId(requestId);
      const res = await generateCompanyLeaveCertificateAction(requestId);
      if (!res.success || !res.data) {
        toast.error("No se pudo generar la constancia", {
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
      setProcessingId(null);
    }
  };

  const handleRequestCreated = (newReq: VacationRequest) => {
    setRequests((prev) => [newReq, ...prev]);
  };

  const handleExport = () => {
    setIsExporting(true);
    try {
      const headers = [
        "Empleado",
        "Departamento",
        "Tipo",
        "Inicio",
        "Fin",
        "Dias Habiles",
        "Estatus",
      ];
      const rows = requests.map((r) => [
        r.employeeName,
        r.department,
        r.typeLabel,
        r.startDate,
        r.endDate,
        r.totalWorkingDays,
        r.status,
      ]);
      downloadSafeCsv(`vacaciones_permisos_${getMexicoDateISO()}.csv`, headers, rows);
      toast.success("Reporte de Vacaciones y Permisos descargado");
    } finally {
      setIsExporting(false);
    }
  };

  const kpiCards = [
    {
      label: "Por resolver",
      value: pendingCount,
      subtitle:
        approvalMode === "two_step"
          ? "Pendientes de Vo.Bo. o RH"
          : "En espera de aprobación",
      icon: Clock,
    },
    {
      label: "Aprobadas",
      value: approvedCount,
      subtitle: "Constancia LFT disponible",
      icon: CheckCircle2,
    },
    {
      label: "Ausentes hoy",
      value: initialStats.employeesOnLeaveToday,
      subtitle: "Ausencia justificada",
      icon: Plane,
    },
    {
      label: "Saldo LFT promedio",
      value: `${initialStats.averageVacationBalance} días`,
      subtitle: "Prima vacacional 25% LFT",
      icon: Sparkles,
    },
  ];

  return (
    <div className="w-full font-sans">
      <MobileLeavesView
        requests={requests}
        employees={employees}
        departments={departments}
        approvalMode={approvalMode}
        isAreaLeader={isAreaLeader}
        employeesOnLeaveToday={initialStats.employeesOnLeaveToday}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        departmentFilter={departmentFilter}
        setDepartmentFilter={setDepartmentFilter}
        processingId={processingId}
        onDecision={handleDecision}
        onDownloadCertificate={handleDownloadCertificate}
        onOpenNew={() => setIsModalOpen(true)}
        onExport={handleExport}
      />

      <div className="hidden md:flex flex-col gap-6 w-full pb-12">
      {/* 1. Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] font-semibold leading-[40px] tracking-tight text-foreground">
            Permisos y vacaciones
          </h1>
          <p className="text-[14px] font-normal leading-[20px] text-muted-foreground">
            Revisa, aprueba o rechaza solicitudes de vacaciones y permisos conforme a la LFT.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {isAreaLeader && (
            <span className="inline-flex items-center rounded-lg border border-primary/30 bg-primary/5 text-primary text-xs font-medium px-2.5 py-1.5">
              {managedDepartments.length > 0
                ? `Jefe de Área · ${managedDepartments.join(", ")}`
                : "Vista de Jefe de Área"}
            </span>
          )}

          {!isAreaLeader && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    className="rounded-lg text-muted-foreground hover:text-foreground"
                  >
                    <SlidersHorizontal aria-hidden="true" className="size-4" />
                    <span>
                      {approvalMode === "two_step" ? "Flujo: 2 pasos" : "Flujo: 1 paso"}
                    </span>
                  </Button>
                }
              />
              <DropdownMenuContent
                align="end"
                sideOffset={4}
                className="w-64 rounded-lg p-1"
              >
                <DropdownMenuItem
                  onClick={() => handleModeChange("single_step")}
                  className="gap-2 p-2 rounded-md text-sm cursor-pointer"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-medium leading-tight text-foreground">
                      Flujo 1 paso
                    </p>
                    <p className="text-xs text-muted-foreground">
                      RH aprueba directamente
                    </p>
                  </div>
                  {approvalMode === "single_step" && (
                    <Check aria-hidden="true" className="size-4 text-foreground shrink-0" />
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => handleModeChange("two_step")}
                  className="gap-2 p-2 rounded-md text-sm cursor-pointer"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-medium leading-tight text-foreground">
                      Flujo 2 pasos
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Vo.Bo. de líder y aprobación final RH
                    </p>
                  </div>
                  {approvalMode === "two_step" && (
                    <Check aria-hidden="true" className="size-4 text-foreground shrink-0" />
                  )}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <Button
            type="button"
            variant="outline"
            onClick={handleExport}
            disabled={isExporting}
            className="rounded-lg"
          >
            <Download
              aria-hidden="true"
              className="size-4 text-muted-foreground"
            />
            <span>{isExporting ? "Exportando..." : "Exportar CSV"}</span>
          </Button>

          {!isAreaLeader && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(true)}
              className="rounded-lg"
            >
              <Plus aria-hidden="true" className="size-4 text-muted-foreground" />
              <span>Registrar ausencia manual</span>
            </Button>
          )}
        </div>
      </div>

      {/* 2. Compact KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-card border border-border rounded-xl px-4 py-3 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground truncate">
                  {card.label}
                </span>
                <Icon
                  aria-hidden="true"
                  className="size-4 text-muted-foreground shrink-0"
                />
              </div>
              <span className="text-2xl font-bold leading-tight tracking-tight text-foreground tabular-nums">
                {card.value}
              </span>
              <span className="text-xs font-medium leading-tight text-muted-foreground truncate">
                {card.subtitle}
              </span>
            </div>
          );
        })}
      </div>

      {/* 3. Unified Tabs + filters + clean table (no outer card) */}
      <div className="flex flex-col gap-3">
        <Tabs
          value={activeTab}
          onValueChange={(val) => {
            if (
              val === "todas" ||
              val === "por_resolver" ||
              val === "aprobada" ||
              val === "rechazada" ||
              val === "solapamientos"
            ) {
              setActiveTab(val);
            }
          }}
        >
          <TabsList
            variant="line"
            className="w-full justify-start border-b border-border rounded-none p-0 h-auto gap-5 flex-wrap"
          >
            {[
              { key: "todas", label: "Todas", count: requests.length },
              { key: "por_resolver", label: "Por resolver", count: pendingCount },
              { key: "aprobada", label: "Aprobadas", count: approvedCount },
              { key: "rechazada", label: "Rechazadas", count: rejectedCount },
              {
                key: "solapamientos",
                label: "Solapamientos",
                count: conflictDeptsCount,
                isAlert: conflictDeptsCount > 0,
              },
            ].map((tab) => (
              <TabsTrigger
                key={tab.key}
                value={tab.key}
                className="flex-none rounded-none px-1 pb-2.5 pt-1 text-sm gap-2 cursor-pointer"
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "inline-flex items-center justify-center rounded-md px-1.5 py-0.5 text-xs font-medium tabular-nums",
                    tab.isAlert
                      ? "bg-destructive/15 text-destructive"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {tab.count}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* Search, area filter & count */}
        <div className="flex flex-wrap items-center gap-2">
          {activeTab !== "solapamientos" && (
            <div className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
              />
              <input
                type="text"
                aria-label="Buscar solicitudes"
                placeholder="Buscar empleado o tipo..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          )}

          <Select
            value={departmentFilter}
            onValueChange={(val) => setDepartmentFilter(val || "all")}
          >
            <SelectTrigger
              aria-label="Filtrar por área"
              className="h-9 w-full sm:w-44 rounded-lg border border-input bg-background px-3 text-sm font-normal text-foreground"
            >
              <SelectValue placeholder="Área">
                {departmentFilter === "all" ? "Área: Todas" : departmentFilter}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-sm cursor-pointer">
                Todas las áreas
              </SelectItem>
              {departments.map((dept) => (
                <SelectItem key={dept} value={dept} className="text-sm cursor-pointer">
                  {dept}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {isFiltered && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className="h-9 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground gap-1.5 cursor-pointer shrink-0"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              <span>Limpiar</span>
            </Button>
          )}

          <span className="ml-auto text-xs font-medium text-muted-foreground tabular-nums whitespace-nowrap">
            {activeTab === "solapamientos"
              ? `${overlapGroups.length} ${overlapGroups.length === 1 ? "área activa" : "áreas activas"}`
              : `Mostrando ${filteredRequests.length} de ${tabTotal}`}
          </span>
        </div>

        {/* Content: Solapamientos vs Tabla limpia */}
        {activeTab === "solapamientos" ? (
          overlapGroups.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2">
              <p className="text-sm font-medium text-foreground">
                Sin ausencias activas
              </p>
              <p className="text-xs text-muted-foreground">
                No hay vacaciones o permisos activos para detectar traslapes entre áreas.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3 pt-1">
              {overlapGroups.map((group) => (
                <div
                  key={group.department}
                  className={cn(
                    "p-4 rounded-xl border space-y-3",
                    group.hasConflict
                      ? "border-warning-foreground/30 bg-warning/20"
                      : "border-border bg-card"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-foreground">
                      {group.department}
                    </span>
                    {group.hasConflict ? (
                      <Badge
                        variant="outline"
                        className="border-warning-foreground/30 bg-warning text-warning-foreground text-xs font-medium gap-1"
                      >
                        <AlertTriangle aria-hidden="true" className="size-3.5" />
                        <span>Solapamiento detectado</span>
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Sin traslapes
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {group.requests.map((req) => (
                      <div
                        key={req.id}
                        className="px-3 py-2 rounded-lg bg-background border border-border/70 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-foreground truncate">
                            {req.employeeName}
                          </p>
                          <p className="text-muted-foreground truncate">
                            {req.typeLabel} · {req.startDate} al {req.endDate} (
                            {req.totalWorkingDays}d)
                          </p>
                        </div>
                        <Badge variant="outline" className="text-[11px] shrink-0">
                          {req.status === "visto_bueno"
                            ? "Vo.Bo. Líder"
                            : req.status === "aprobada"
                              ? "Aprobada"
                              : "Pendiente"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : filteredRequests.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2">
            <p className="text-sm font-medium text-foreground">
              {isFiltered
                ? "No se encontraron solicitudes"
                : "Sin solicitudes en esta vista"}
            </p>
            <p className="text-xs text-muted-foreground">
              {isFiltered
                ? "Intenta ajustar tu búsqueda o quitar el filtro de área."
                : "Cuando tus empleados envíen solicitudes de vacaciones o permisos aparecerán aquí."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full">
              <TableHeader className="bg-transparent border-b border-border">
                <TableRow className="hover:bg-transparent border-none">
                  <TableHead className="h-10 px-3 pl-1 text-xs font-medium text-muted-foreground">
                    Empleado
                  </TableHead>
                  <TableHead className="h-10 px-3 text-xs font-medium text-muted-foreground">
                    Tipo y motivo
                  </TableHead>
                  <TableHead className="h-10 px-3 text-xs font-medium text-muted-foreground">
                    Periodo
                  </TableHead>
                  <TableHead className="h-10 px-3 text-xs font-medium text-muted-foreground">
                    Estatus
                  </TableHead>
                  <TableHead className="h-10 px-3 pr-1 text-xs font-medium text-muted-foreground text-right">
                    Acciones
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-border/60">
                {filteredRequests.map((req) => {
                  const isPending = req.status === "pendiente";
                  const isVistoBueno = req.status === "visto_bueno";
                  const isOpen = isPending || isVistoBueno;

                  return (
                    <TableRow
                      key={req.id}
                      className="border-border/60 hover:bg-muted/40 transition-colors"
                    >
                      <TableCell className="py-2.5 px-3 pl-1 align-middle">
                        <div className="flex items-center gap-2.5 min-w-[180px]">
                          <Avatar className="size-8 rounded-lg shrink-0 after:hidden">
                            <AvatarImage
                              src={req.avatarUrl || ""}
                              alt=""
                              className="rounded-lg object-cover"
                            />
                            <AvatarFallback className="rounded-lg text-xs font-semibold bg-muted text-foreground">
                              {req.employeeName.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <Link
                              href={`/dashboard/company/employees/${req.employeeId}`}
                              className="text-sm font-medium leading-tight text-foreground hover:text-link transition-colors truncate block"
                            >
                              {req.employeeName}
                            </Link>
                            <p className="text-xs leading-tight text-muted-foreground truncate mt-0.5">
                              {req.department}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="py-2.5 px-3 align-middle max-w-[240px]">
                        <p className="text-sm font-medium leading-tight text-foreground truncate">
                          {req.typeLabel}
                        </p>
                        {req.reason && (
                          <p className="text-xs leading-tight text-muted-foreground truncate mt-0.5">
                            {req.reason}
                          </p>
                        )}
                      </TableCell>

                      <TableCell className="py-2.5 px-3 align-middle whitespace-nowrap">
                        <p className="text-sm font-medium leading-tight text-foreground tabular-nums">
                          {req.startDate} – {req.endDate}
                        </p>
                        <p className="text-xs leading-tight text-muted-foreground tabular-nums mt-0.5">
                          {req.totalWorkingDays}{" "}
                          {req.totalWorkingDays === 1 ? "día hábil" : "días hábiles"}
                        </p>
                      </TableCell>

                      <TableCell className="py-2.5 px-3 align-middle whitespace-nowrap">
                        {isVistoBueno ? (
                          <Badge
                            variant="outline"
                            className="border-info-foreground/30 bg-info text-info-foreground text-xs font-medium"
                          >
                            Vo.Bo. Líder
                          </Badge>
                        ) : isPending ? (
                          <Badge
                            variant="outline"
                            className="border-warning-foreground/30 bg-warning text-warning-foreground text-xs font-medium"
                          >
                            Pendiente
                          </Badge>
                        ) : (
                          <CompanyStatusBadge
                            status={
                              req.status === "aprobada" ? "activo" : "inactivo"
                            }
                            label={
                              req.status === "aprobada"
                                ? "Aprobada"
                                : "Rechazada"
                            }
                          />
                        )}
                      </TableCell>

                      <TableCell className="py-2.5 px-3 pr-1 align-middle text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {isOpen ? (
                            isAreaLeader && !isPending ? (
                              <span className="text-xs text-muted-foreground px-2">
                                En revisión por RH
                              </span>
                            ) : (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    handleDecision(
                                      req.id,
                                      "rechazada",
                                      isAreaLeader || (approvalMode === "two_step" && isPending)
                                        ? "area_leader"
                                        : "hr"
                                    )
                                  }
                                  disabled={processingId === req.id}
                                  className="rounded-lg text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                                >
                                  {processingId === req.id ? (
                                    <Loader2 className="size-3.5 animate-spin" />
                                  ) : (
                                    "Rechazar"
                                  )}
                                </Button>

                                {isAreaLeader || (approvalMode === "two_step" && isPending) ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                      handleDecision(
                                        req.id,
                                        "aprobada",
                                        "area_leader"
                                      )
                                    }
                                    disabled={processingId === req.id}
                                    className="rounded-lg text-xs"
                                  >
                                    {processingId === req.id ? (
                                      <Loader2 className="size-3.5 animate-spin" />
                                    ) : (
                                      "Dar Vo.Bo."
                                    )}
                                  </Button>
                                ) : (
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                      handleDecision(req.id, "aprobada", "hr")
                                    }
                                    disabled={processingId === req.id}
                                    className="rounded-lg text-xs"
                                  >
                                    {processingId === req.id ? (
                                      <Loader2 className="size-3.5 animate-spin" />
                                    ) : approvalMode === "two_step" ? (
                                      "Aprobar RH"
                                    ) : (
                                      "Aprobar"
                                    )}
                                  </Button>
                                )}
                              </>
                            )
                          ) : (
                            req.status === "aprobada" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => handleDownloadCertificate(req.id)}
                                disabled={processingId === req.id}
                                className="rounded-lg text-xs"
                              >
                                <Download
                                  aria-hidden="true"
                                  className="size-3.5 text-muted-foreground"
                                />
                                <span>Constancia PDF</span>
                              </Button>
                            )
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
      </div>

      {/* Modal: Registrar ausencia manual */}
      <VacationRequestModal
        isOpen={isModalOpen}
        onOpenChange={setIsModalOpen}
        onRequestCreated={handleRequestCreated}
        employees={employees}
      />
    </div>
  );
}
