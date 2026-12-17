"use client";

import * as React from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import {
  Clock,
  Search,
  ChevronRight,
  ChevronLeft,
  Plus,
  Sparkles,
  Eye,
  ShieldAlert,
  ArrowUpDown,
  RotateCcw,
  MoreHorizontal,
  X,
} from "@/components/ui/icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  CancelCircleIcon,
  Clock01Icon,
  Download01Icon,
  QrCodeIcon,
  UserCheck01Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "@/components/ui/empty";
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
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

import { useRouter } from "next/navigation";
import {
  AttendanceRecord,
  AttendanceOverviewStats,
  GeofenceConfig,
  AttendanceStatus,
  EmployeeSelectOption,
} from "../types/attendance";
import {
  authorizeOvertimeAction,
  reviewAttendanceJustificationAction,
} from "../actions/attendance";
import { MobileCheckInSheet } from "./attendance/mobile-checkin-sheet";
import { BranchQrKioskModal } from "./attendance/branch-qr-kiosk-modal";
import { EmployeeAttendanceDossierModal } from "./attendance/employee-attendance-dossier-modal";
import { JustificationReviewModal } from "./attendance/justification-review-modal";
import { OvertimeApprovalModal } from "./attendance/overtime-approval-modal";
import {
  ManualAttendanceModal,
  type ManualAttendanceInitialSelection,
} from "./attendance/manual-attendance-modal";

interface AttendanceViewProps {
  companyId?: string;
  initialRecords: AttendanceRecord[];
  initialStats: AttendanceOverviewStats;
  branchConfig: GeofenceConfig;
  toleranceMinutes?: number;
  companyName: string;
  workDate: string;
  employees?: EmployeeSelectOption[];
}

export function AttendanceView({
  companyId,
  initialRecords,
  initialStats,
  branchConfig,
  toleranceMinutes = 15,
  companyName,
  workDate,
  employees = [],
}: AttendanceViewProps) {
  const router = useRouter();
  const [records, setRecords] = React.useState<AttendanceRecord[]>(initialRecords);
  const [stats, setStats] = React.useState<AttendanceOverviewStats>(initialStats);
  const [searchQuery, setSearchQuery] = React.useState("");

  React.useEffect(() => {
    setRecords(initialRecords);
  }, [initialRecords]);

  React.useEffect(() => {
    setStats(initialStats);
  }, [initialStats]);

  // Filters state (all unified inside the table header)
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [methodFilter, setMethodFilter] = React.useState<string>("all");
  const [deptFilter, setDeptFilter] = React.useState<string>("all");

  // TanStack sorting state
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "checkInTime", desc: false },
  ]);

  // Modals state
  const [isMobileSheetOpen, setIsMobileSheetOpen] = React.useState(false);
  const [isQrKioskOpen, setIsQrKioskOpen] = React.useState(false);
  const [isManualModalOpen, setIsManualModalOpen] = React.useState(false);
  const [manualInitialSelection, setManualInitialSelection] =
    React.useState<ManualAttendanceInitialSelection | null>(null);
  const [selectedEmployeeForDossier, setSelectedEmployeeForDossier] =
    React.useState<AttendanceRecord | null>(null);
  const [selectedRecordForJustification, setSelectedRecordForJustification] =
    React.useState<AttendanceRecord | null>(null);
  const [selectedRecordForOvertime, setSelectedRecordForOvertime] =
    React.useState<AttendanceRecord | null>(null);
  const [isExporting, setIsExporting] = React.useState(false);

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const departmentsList = React.useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.department) set.add(r.department);
    });
    return Array.from(set);
  }, [records]);

  const handleRecordCreated = (newRecord: AttendanceRecord) => {
    setRecords((prev) => [newRecord, ...prev]);
    setStats((prev) => {
      const isPresent = newRecord.status === "presente";
      const isLate = newRecord.status === "retardo";
      return {
        ...prev,
        totalScheduled: prev.totalScheduled + 1,
        presentCount: isPresent ? prev.presentCount + 1 : prev.presentCount,
        lateCount: isLate ? prev.lateCount + 1 : prev.lateCount,
      };
    });
  };

  const handleJustificationDecision = async (
    recordId: string,
    decision: "aprobada" | "rechazada",
    comments?: string
  ) => {
    // Optimistic UI update
    setRecords((prev) =>
      prev.map((r) => {
        if (r.id === recordId) {
          return {
            ...r,
            status:
              decision === "aprobada"
                ? "falta_justificada"
                : "falta_injustificada",
            justification: r.justification
              ? {
                  ...r.justification,
                  status: decision,
                  reviewedAt: "Hoy",
                  reviewedBy: "RH",
                }
              : undefined,
          };
        }
        return r;
      })
    );

    try {
      const res = await reviewAttendanceJustificationAction({
        recordId,
        decision,
        comments,
      });

      if (res.success) {
        toast.success(
          `Justificante ${decision === "aprobada" ? "aprobado" : "rechazado"} con éxito`,
          {
            description: "El estatus de la falta ha sido actualizado en la base de datos.",
          }
        );
        router.refresh();
      } else {
        toast.error("Error al actualizar justificante", {
          description: res.error || "No se pudo guardar la resolución.",
        });
      }
    } catch (err: unknown) {
      console.error("Error reviewing justification:", err);
      toast.error("Error de comunicación con el servidor");
    }
  };

  const handleAuthorizeOvertime = async (
    recordId: string,
    hours: number,
    rateType: "doble" | "triple"
  ) => {
    // Optimistic update
    setRecords((prev) =>
      prev.map((r) =>
        r.id === recordId
          ? {
              ...r,
              overtimeHours: hours,
              overtimeStatus: "autorizado",
              overtimeRateType: rateType,
            }
          : r
      )
    );

    try {
      const res = await authorizeOvertimeAction({
        recordId,
        hours,
        rateType,
      });

      if (res.success) {
        toast.success(`Horas extras (${hours}h ${rateType}) autorizadas con éxito`, {
          description: "Se aplicará el multiplicador legal para el cálculo de nómina.",
        });
        router.refresh();
      } else {
        toast.error("Error al autorizar horas extras", {
          description: res.error || "No se pudo guardar la autorización.",
        });
      }
    } catch (err: unknown) {
      console.error("Error authorizing overtime:", err);
      toast.error("Error de comunicación con el servidor");
    }
  };

  const handleExport = () => {
    setIsExporting(true);
    try {
      const headers = [
        "Empleado",
        "Puesto",
        "Departamento",
        "Fecha",
        "Turno Entrada",
        "Turno Salida",
        "Entrada Real",
        "Salida Real",
        "Método",
        "Distancia GPS (m)",
        "Retardo (min)",
        "Horas Extra",
        "Estatus",
      ];

      const rows = filteredRecords.map((r) => [
        `"${r.employeeName.replace(/"/g, '""')}"`,
        `"${r.jobTitle.replace(/"/g, '""')}"`,
        `"${r.department.replace(/"/g, '""')}"`,
        r.workDate,
        r.scheduledCheckIn,
        r.scheduledCheckOut,
        r.checkInTime || "--:--",
        r.checkOutTime || "--:--",
        r.checkInMethod,
        r.checkInLocation?.distanceToBranchMeters || 0,
        r.delayMinutes || 0,
        r.overtimeHours || 0,
        r.status,
      ]);

      const csvContent =
        "data:text/csv;charset=utf-8,\uFEFF" +
        [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute(
        "download",
        `Asistencia_${companyName.toLowerCase().replace(/\s+/g, "_")}_${workDate}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success("Reporte General de Asistencia descargado con éxito");
    } catch {
      toast.error("Error al exportar reporte de asistencia");
    } finally {
      setIsExporting(false);
    }
  };

  const getStatusPill = (status: AttendanceStatus) => {
    switch (status) {
      case "presente":
        return (
          <span className="inline-flex items-center justify-center rounded-[8px] px-[12px] py-[6px] min-w-[104px] text-[12px] font-medium leading-[17px] bg-success text-success-foreground">
            Presente
          </span>
        );
      case "retardo":
        return (
          <span className="inline-flex items-center justify-center rounded-[8px] px-[12px] py-[6px] min-w-[104px] text-[12px] font-medium leading-[17px] bg-warning text-warning-foreground">
            Retardo
          </span>
        );
      case "falta_justificada":
        return (
          <span className="inline-flex items-center justify-center rounded-[8px] px-[12px] py-[6px] min-w-[104px] text-[12px] font-medium leading-[17px] bg-[#e6f1fb] text-[#255276] dark:bg-[#213748] dark:text-[#abd6f5]">
            Justificada
          </span>
        );
      case "vacaciones":
        return (
          <span className="inline-flex items-center justify-center rounded-[8px] px-[12px] py-[6px] min-w-[104px] text-[12px] font-medium leading-[17px] bg-[#e6f1fb] text-[#255276] dark:bg-[#213748] dark:text-[#abd6f5]">
            Vacaciones
          </span>
        );
      case "falta_injustificada":
        return (
          <span className="inline-flex items-center justify-center rounded-[8px] px-[12px] py-[6px] min-w-[104px] text-[12px] font-medium leading-[17px] bg-[#fcebe9] text-[#a6302a] dark:bg-[#3e2220] dark:text-[#f29b94]">
            Ausencia
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center justify-center rounded-[8px] px-[12px] py-[6px] min-w-[104px] text-[12px] font-medium leading-[17px] bg-muted text-muted-foreground">
            Descanso
          </span>
        );
    }
  };

  const getMethodLabel = (method: AttendanceRecord["checkInMethod"], hasCheckIn: boolean) => {
    if (!hasCheckIn) return "—";
    switch (method) {
      case "qr":
        return "QR";
      case "gps":
        return "GPS";
      case "manual":
        return "Manual";
      default:
        return "—";
    }
  };

  // Filtered records logic
  const filteredRecords = React.useMemo(() => {
    return records.filter((item) => {
      const query = searchQuery.toLowerCase();
      const matchesSearch = query
        ? item.employeeName.toLowerCase().includes(query) ||
          item.jobTitle.toLowerCase().includes(query) ||
          item.department.toLowerCase().includes(query)
        : true;

      let matchesStatus = true;
      if (statusFilter === "presente") {
        matchesStatus = item.status === "presente";
      } else if (statusFilter === "retardo") {
        matchesStatus = item.status === "retardo";
      } else if (statusFilter === "ausencias") {
        matchesStatus =
          item.status === "falta_injustificada" ||
          item.status === "falta_justificada";
      } else if (statusFilter === "overtime") {
        matchesStatus = item.overtimeHours > 0;
      } else if (statusFilter !== "all") {
        matchesStatus = item.status === statusFilter;
      }

      const matchesMethod =
        methodFilter === "all" ? true : item.checkInMethod === methodFilter;

      const matchesDept =
        deptFilter === "all" ? true : item.department === deptFilter;

      return matchesSearch && matchesStatus && matchesMethod && matchesDept;
    });
  }, [records, searchQuery, statusFilter, methodFilter, deptFilter]);

  const isFiltered =
    searchQuery.trim().length > 0 ||
    statusFilter !== "all" ||
    methodFilter !== "all" ||
    deptFilter !== "all";

  const handleClearFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setMethodFilter("all");
    setDeptFilter("all");
    setSorting([{ id: "checkInTime", desc: false }]);
  };

  // TanStack Table Column Definitions
  const columns = React.useMemo<ColumnDef<AttendanceRecord>[]>(
    () => [
      {
        accessorKey: "employeeName",
        id: "employeeName",
        header: ({ column }) => (
          <button
            type="button"
            className="flex items-center gap-[6px] text-[13px] font-semibold leading-[18px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer select-none"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            <span>Empleado</span>
            {column.getIsSorted() === "asc" ? (
              <span className="text-link">↑</span>
            ) : column.getIsSorted() === "desc" ? (
              <span className="text-link">↓</span>
            ) : (
              <ArrowUpDown className="size-3.5 opacity-40" />
            )}
          </button>
        ),
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex items-center gap-[10px] py-1 min-w-[200px]">
              <Avatar
                onClick={() => setSelectedEmployeeForDossier(item)}
                className="size-[36px] rounded-[12px] bg-sidebar-accent shrink-0 cursor-pointer after:hidden"
              >
                <AvatarImage
                  src={item.avatarUrl || ""}
                  alt={item.employeeName}
                  className="rounded-[12px] object-cover"
                />
                <AvatarFallback className="rounded-[12px] font-semibold text-[12px] leading-[16px] bg-sidebar-accent text-link">
                  {getInitials(item.employeeName)}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 flex flex-col gap-px">
                <button
                  type="button"
                  onClick={() => setSelectedEmployeeForDossier(item)}
                  className="text-[14px] font-semibold leading-[20px] text-foreground hover:text-link transition-colors truncate block text-left cursor-pointer"
                >
                  {item.employeeName}
                </button>
                <p className="text-[12px] font-normal leading-[16px] text-muted-foreground truncate">
                  {item.department || item.jobTitle}
                </p>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "scheduledCheckIn",
        id: "schedule",
        header: () => (
          <span className="text-[13px] font-semibold leading-[18px] text-muted-foreground">
            Horario pactado
          </span>
        ),
        cell: ({ row }) => {
          const item = row.original;
          return (
            <span className="text-[13px] font-normal leading-[18px] text-foreground tabular-nums whitespace-nowrap">
              {item.scheduledCheckIn}–{item.scheduledCheckOut}
            </span>
          );
        },
      },
      {
        accessorKey: "checkInTime",
        id: "checkInTime",
        header: () => (
          <span className="text-[13px] font-semibold leading-[18px] text-muted-foreground">
            Entrada / salida real
          </span>
        ),
        cell: ({ row }) => {
          const item = row.original;
          if (!item.checkInTime && !item.checkOutTime) {
            return (
              <span className="text-[13px] font-normal leading-[18px] text-muted-foreground">
                —
              </span>
            );
          }
          return (
            <span className="text-[13px] font-medium leading-[18px] text-foreground tabular-nums whitespace-nowrap">
              {item.checkInTime || "--:--"}–{item.checkOutTime || "--:--"}
            </span>
          );
        },
      },
      {
        accessorKey: "checkInMethod",
        id: "checkInMethod",
        header: () => (
          <span className="text-[13px] font-semibold leading-[18px] text-muted-foreground">
            Método
          </span>
        ),
        cell: ({ row }) => {
          const item = row.original;
          const label = getMethodLabel(item.checkInMethod, Boolean(item.checkInTime));
          return (
            <span
              className={cn(
                "text-[13px] font-normal leading-[18px]",
                label === "—" ? "text-muted-foreground" : "text-foreground"
              )}
            >
              {label}
            </span>
          );
        },
      },
      {
        accessorKey: "overtimeHours",
        id: "overtimeHours",
        header: () => (
          <span className="text-[13px] font-semibold leading-[18px] text-muted-foreground">
            Horas extra
          </span>
        ),
        cell: ({ row }) => {
          const item = row.original;
          if (!item.overtimeHours || item.overtimeHours <= 0) {
            return (
              <span className="text-[13px] font-normal leading-[18px] text-muted-foreground">
                —
              </span>
            );
          }

          const isApproved = item.overtimeStatus === "autorizado";
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedRecordForOvertime(item);
              }}
              className={cn(
                "text-[13px] leading-[18px] cursor-pointer hover:underline whitespace-nowrap",
                isApproved ? "text-foreground font-normal" : "text-link font-medium"
              )}
            >
              {item.overtimeHours} h · {isApproved ? "Aprobada" : "Revisar"}
            </button>
          );
        },
      },
      {
        accessorKey: "status",
        id: "status",
        header: () => (
          <span className="text-[13px] font-semibold leading-[18px] text-muted-foreground">
            Estatus
          </span>
        ),
        cell: ({ row }) => getStatusPill(row.original.status),
      },
      {
        id: "actions",
        header: () => (
          <span className="text-[13px] font-semibold leading-[18px] text-muted-foreground block text-center">
            Acciones
          </span>
        ),
        cell: ({ row }) => {
          const item = row.original;
          const isAbsent =
            item.status === "falta_injustificada" ||
            item.status === "falta_justificada";

          return (
            <div
              className="flex items-center justify-center py-1"
              onClick={(e) => e.stopPropagation()}
            >
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <button
                      type="button"
                      aria-label={`Más acciones de ${item.employeeName}`}
                      className="size-[40px] rounded-[8px] bg-muted text-foreground hover:bg-muted/80 cursor-pointer transition-colors flex items-center justify-center"
                    />
                  }
                >
                  <MoreHorizontal className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="rounded-xl border border-border/50 bg-popover min-w-[210px] shadow-lg p-1.5"
                >
                  <DropdownMenuItem
                    onClick={() => setSelectedEmployeeForDossier(item)}
                    className="cursor-pointer text-xs font-semibold py-2 px-2.5 gap-2 text-foreground hover:bg-muted"
                  >
                    <Eye className="size-3.5 text-muted-foreground" />
                    <span>Ver Expediente Mensual 360</span>
                  </DropdownMenuItem>

                  {isAbsent && (
                    <DropdownMenuItem
                      onClick={() => setSelectedRecordForJustification(item)}
                      className="cursor-pointer text-xs font-semibold py-2 px-2.5 gap-2 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10"
                    >
                      <ShieldAlert className="size-3.5" />
                      <span>
                        {item.status === "falta_justificada"
                          ? "Consultar Justificante Aprobado"
                          : "Capturar Justificación LFT"}
                      </span>
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuItem
                    onClick={() => setSelectedRecordForOvertime(item)}
                    className="cursor-pointer text-xs font-semibold py-2 px-2.5 gap-2 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10"
                  >
                    <Sparkles className="size-3.5" />
                    <span>Gestionar Horas Extra</span>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="my-1 border-border/40" />

                  <DropdownMenuItem
                    onClick={() => {
                      setManualInitialSelection({
                        employeeId: item.employeeId,
                        name: item.employeeName,
                        checkInTime: item.checkInTime || "08:00",
                        status: item.status,
                      });
                      setIsManualModalOpen(true);
                    }}
                    className="cursor-pointer text-xs font-semibold py-2 px-2.5 gap-2 text-muted-foreground hover:text-foreground"
                  >
                    <Clock className="size-3.5" />
                    <span>Ajustar Marca Manual</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    []
  );

  // TanStack Table Instance
  const table = useReactTable({
    data: filteredRecords,
    columns,
    state: {
      sorting,
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageSize: 10,
      },
    },
  });

  const tableRows = table.getRowModel().rows;
  const totalFilteredRows = filteredRecords.length;
  const pageIndex = table.getState().pagination.pageIndex;
  const pageCount = Math.max(1, table.getPageCount());
  const rangeStart = totalFilteredRows === 0 ? 0 : pageIndex * 10 + 1;
  const rangeEnd = Math.min((pageIndex + 1) * 10, totalFilteredRows);
  const totalAbsences = stats.unjustifiedAbsences + stats.justifiedAbsences;
  const overtimeCount = records.filter((r) => (r.overtimeHours || 0) > 0).length;
  const tabTotal =
    statusFilter === "presente"
      ? stats.presentCount
      : statusFilter === "retardo"
        ? stats.lateCount
        : statusFilter === "ausencias"
          ? totalAbsences
          : statusFilter === "overtime"
            ? overtimeCount
            : records.length;

  const kpiCards = [
    {
      label: "Puntualidad",
      value: `${stats.punctualityRate}%`,
      subtitle: `Tolerancia de ${toleranceMinutes} ${toleranceMinutes === 1 ? "minuto" : "minutos"}`,
      icon: Clock01Icon,
    },
    {
      label: "Presentes",
      value: stats.presentCount,
      subtitle: "Entradas puntuales",
      icon: UserCheck01Icon,
    },
    {
      label: "Retardos",
      value: stats.lateCount,
      subtitle: "Fuera de tolerancia",
      icon: Alert02Icon,
    },
    {
      label: "Ausencias",
      value: totalAbsences,
      subtitle: `${stats.justifiedAbsences} justificadas · ${stats.unjustifiedAbsences} sin justificar`,
      icon: CancelCircleIcon,
    },
  ];

  return (
    <div className="flex flex-col gap-6 w-full pb-12 font-sans animate-in fade-in duration-300">
      {/* 1. Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] font-semibold leading-[40px] tracking-tight text-foreground">
            Asistencia
          </h1>
          <p className="text-[14px] font-normal leading-[20px] text-muted-foreground">
            Consulta entradas, salidas e incidencias por fecha.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setIsQrKioskOpen(true)}
            className="rounded-lg text-muted-foreground hover:text-foreground"
          >
            <HugeiconsIcon
              icon={QrCodeIcon}
              size={16}
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <span>QR de sucursal</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handleExport}
            disabled={isExporting}
            className="rounded-lg"
          >
            <HugeiconsIcon
              icon={Download01Icon}
              size={16}
              strokeWidth={1.8}
              aria-hidden="true"
              className="text-muted-foreground"
            />
            <span>{isExporting ? "Exportando..." : "Exportar CSV"}</span>
          </Button>

          <Button
            type="button"
            onClick={() => setIsManualModalOpen(true)}
            className="rounded-lg"
          >
            <Plus aria-hidden="true" className="size-4" />
            <span>Registrar entrada manual</span>
          </Button>
        </div>
      </div>

      {/* 2. Top Summary KPI Cards (compact) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="bg-card border border-border rounded-xl px-4 py-3 flex flex-col gap-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground truncate">
                {card.label}
              </span>
              <HugeiconsIcon
                icon={card.icon}
                size={16}
                strokeWidth={1.75}
                aria-hidden="true"
                className="text-muted-foreground shrink-0"
              />
            </div>
            <span className="text-2xl font-bold leading-tight tracking-tight text-foreground tabular-nums">
              {card.value}
            </span>
            <span className="text-xs font-medium leading-tight text-muted-foreground truncate">
              {card.subtitle}
            </span>
          </div>
        ))}
      </div>

      {/* 3. Tabs + búsqueda/filtros + tabla limpia sin card */}
      <div className="flex flex-col gap-3">
        {/* Fila de Tabs */}
        <Tabs
          value={statusFilter}
          onValueChange={(val) => {
            if (typeof val === "string") setStatusFilter(val);
          }}
        >
          <TabsList
            variant="line"
            className="w-full justify-start border-b border-border rounded-none p-0 h-auto gap-5 flex-wrap"
          >
            {[
              { key: "all", label: "Todos", count: records.length },
              { key: "presente", label: "Presentes", count: stats.presentCount },
              { key: "retardo", label: "Retardos", count: stats.lateCount },
              { key: "ausencias", label: "Ausencias", count: totalAbsences },
              { key: "overtime", label: "Horas extra", count: overtimeCount },
            ].map((tab) => (
              <TabsTrigger
                key={tab.key}
                value={tab.key}
                className="flex-none rounded-none px-1 pb-2.5 pt-1 text-sm gap-2 cursor-pointer"
              >
                <span>{tab.label}</span>
                <span className="inline-flex items-center justify-center rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                  {tab.count}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* Fila de búsqueda, filtros y contador */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Buscar registros */}
          <div className="relative w-full sm:w-56">
            <Search
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4 pointer-events-none"
            />
            <input
              id="attendance-search-input"
              type="text"
              aria-label="Buscar registros de asistencia"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar empleado..."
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

          {/* Filtro 1: Fecha */}
          <DatePicker
            id="attendance-work-date"
            value={workDate}
            onChange={(isoDate) => {
              if (isoDate) {
                router.push(`/dashboard/company/attendance?date=${isoDate}`);
              }
            }}
            placeholder="Seleccionar fecha"
            displayFormat="dd/MM/yyyy"
            captionLayout="dropdown"
            className="h-9 w-full sm:w-44 rounded-lg border-input bg-background px-3 text-sm"
          />

          {/* Filtro 2: Área */}
          <Select
            value={deptFilter}
            onValueChange={(val) => setDeptFilter(val || "all")}
          >
            <SelectTrigger
              aria-label="Filtrar por área"
              className="h-9 w-full sm:w-40 rounded-lg border border-input bg-background px-3 text-sm font-normal text-foreground"
            >
              <SelectValue placeholder="Área">
                {deptFilter === "all" ? "Área: Todas" : deptFilter}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-sm cursor-pointer">
                Todas las áreas
              </SelectItem>
              {departmentsList.map((d) => (
                <SelectItem key={d} value={d} className="text-sm cursor-pointer">
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Filtro 3: Método */}
          <Select
            value={methodFilter}
            onValueChange={(val) => setMethodFilter(val || "all")}
          >
            <SelectTrigger
              aria-label="Filtrar por método"
              className="h-9 w-full sm:w-40 rounded-lg border border-input bg-background px-3 text-sm font-normal text-foreground"
            >
              <SelectValue placeholder="Método">
                {methodFilter === "all"
                  ? "Método: Todos"
                  : methodFilter === "gps"
                    ? "GPS Geocerca"
                    : methodFilter === "qr"
                      ? "QR Sucursal"
                      : "Manual RH"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-sm cursor-pointer">
                Todos los métodos
              </SelectItem>
              <SelectItem value="qr" className="text-sm cursor-pointer">
                QR Sucursal
              </SelectItem>
              <SelectItem value="gps" className="text-sm cursor-pointer">
                GPS Geocerca
              </SelectItem>
              <SelectItem value="manual" className="text-sm cursor-pointer">
                Manual RH
              </SelectItem>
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
            Mostrando {totalFilteredRows} de {tabTotal}
          </span>
        </div>

        {/* Table Body & Empty State */}
        <div className="relative min-h-[260px]">
          {tableRows.length === 0 ? (
            <Empty className="py-14">
              <EmptyHeader>
                <EmptyMedia
                  variant="icon"
                  className="bg-muted text-muted-foreground"
                >
                  <Clock className="size-5" />
                </EmptyMedia>
                <EmptyTitle>
                  {isFiltered
                    ? "No se encontraron registros"
                    : "No hay checadas registradas"}
                </EmptyTitle>
                <EmptyDescription>
                  {isFiltered
                    ? "No hay marcas de checador que coincidan con la búsqueda o filtros aplicados. Intenta restablecer los filtros."
                    : "Los empleados comenzarán a registrar sus entradas por GPS o QR durante el turno activo."}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                {isFiltered ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleClearFilters}
                    className="rounded-lg"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Restablecer filtros</span>
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => setIsManualModalOpen(true)}
                    className="rounded-lg"
                  >
                    <Plus className="size-3.5" />
                    <span>Registrar entrada manual</span>
                  </Button>
                )}
              </EmptyContent>
            </Empty>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full">
                <TableHeader className="bg-transparent border-b border-border">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow
                      key={headerGroup.id}
                      className="hover:bg-transparent border-none"
                    >
                      {headerGroup.headers.map((header) => (
                        <TableHead
                          key={header.id}
                          className="h-10 px-3 first:pl-1 last:pr-1 text-xs font-medium text-muted-foreground"
                        >
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody className="divide-y divide-border/60">
                  {tableRows.map((row) => (
                    <TableRow
                      key={row.id}
                      className="border-border/60 hover:bg-muted/40 transition-colors"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell
                          key={cell.id}
                          className="py-2.5 px-3 first:pl-1 last:pr-1"
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Table Footer with Summary and Pagination */}
              <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground tabular-nums">
                  {rangeStart}–{rangeEnd} de {totalFilteredRows} registros
                </span>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={() => table.previousPage()}
                    disabled={!table.getCanPreviousPage()}
                    aria-label="Página anterior"
                    className="rounded-lg"
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  <span className="text-xs font-medium text-foreground px-2 tabular-nums">
                    Página {pageIndex + 1} de {Math.max(1, pageCount)}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={() => table.nextPage()}
                    disabled={!table.getCanNextPage()}
                    aria-label="Página siguiente"
                    className="rounded-lg"
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal 1: Mobile Check-in Sheet */}
      <MobileCheckInSheet
        isOpen={isMobileSheetOpen}
        onOpenChange={setIsMobileSheetOpen}
        branchConfig={branchConfig}
        onRecordCreated={handleRecordCreated}
        employees={employees}
      />

      {/* Modal 2: QR Kiosk Poster */}
      <BranchQrKioskModal
        isOpen={isQrKioskOpen}
        onOpenChange={setIsQrKioskOpen}
        branchConfig={branchConfig}
        companyName={companyName}
        companyId={companyId}
      />

      {/* Modal 3: Employee Attendance Dossier (Monthly Calendar) */}
      <EmployeeAttendanceDossierModal
        isOpen={!!selectedEmployeeForDossier}
        onOpenChange={(open) => !open && setSelectedEmployeeForDossier(null)}
        employee={selectedEmployeeForDossier}
      />

      {/* Modal 4: Justification Review */}
      <JustificationReviewModal
        isOpen={!!selectedRecordForJustification}
        onOpenChange={(open) => !open && setSelectedRecordForJustification(null)}
        record={selectedRecordForJustification}
        onDecision={handleJustificationDecision}
      />

      {/* Modal 5: Overtime Approval */}
      <OvertimeApprovalModal
        isOpen={!!selectedRecordForOvertime}
        onOpenChange={(open) => !open && setSelectedRecordForOvertime(null)}
        record={selectedRecordForOvertime}
        onAuthorize={handleAuthorizeOvertime}
      />

      {/* Modal: Entrada Manual RH */}
      <ManualAttendanceModal
        isOpen={isManualModalOpen}
        onOpenChange={(open) => {
          setIsManualModalOpen(open);
          if (!open) setManualInitialSelection(null);
        }}
        employees={employees}
        existingRecords={records}
        workDate={workDate}
        initialSelection={manualInitialSelection}
        onRecordCreated={handleRecordCreated}
      />
    </div>
  );
}
