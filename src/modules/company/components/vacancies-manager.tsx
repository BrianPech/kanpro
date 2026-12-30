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
  type RowSelectionState,
} from "@tanstack/react-table";
import {
  Plus,
  Search,
  Briefcase,
  MoreHorizontal,
  Eye,
  Edit2,
  Trash2,
  X,
  Copy,
  Users,
  AlertCircle,
  ArrowUpDown,
  RotateCcw,
  PauseCircle,
  PlayCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "@/components/ui/icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Download01Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { downloadSafeCsv } from "../utils/csv-sanitizer";
import { cn } from "@/lib/utils";
import {
  formatMexicoDateShort,
  getMexicoDateISO,
} from "@/lib/formatters";
import { useVacancyManager, type VacancyRow } from "@/modules/company/hooks/use-vacancy-manager";
import {
  cloneVacancyAction,
  getCompanyVacanciesAction,
} from "../actions/vacancies";
import type { VacancyManagerProfileSummary } from "../services/company-vacancies";

export interface VacancyItem extends VacancyRow {
  applicants_count?: number;
}

type VacancyStatusKey = "active" | "paused" | "draft" | "closed";

function getVacancyStatusKey(v: VacancyItem): VacancyStatusKey {
  const raw = (v.status || "").toLowerCase();
  if (raw.includes("borrador") || raw === "draft") return "draft";
  if (raw.includes("cerrad") || raw === "closed") return "closed";
  if (v.is_active || raw === "activa") return "active";
  return "paused";
}

const STATUS_PILL_CONFIG: Record<
  VacancyStatusKey,
  { label: string; className: string }
> = {
  active: {
    label: "Activa",
    className: "bg-success text-success-foreground",
  },
  paused: {
    label: "Pausada",
    className: "bg-warning text-warning-foreground",
  },
  draft: {
    label: "Borrador",
    className:
      "bg-[#e8f2fb] text-[#184c78] dark:bg-[#213748] dark:text-[#abd6f5]",
  },
  closed: {
    label: "Cerrada",
    className: "bg-muted text-muted-foreground",
  },
};

interface VacanciesManagerProps {
  userId: string;
  initialProfile?: VacancyManagerProfileSummary | null;
}

export function VacanciesManager({
  initialProfile = null,
}: VacanciesManagerProps) {
  const router = useRouter();
  const [vacancies, setVacancies] = React.useState<VacancyItem[]>([]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [deletingVacancyId, setDeletingVacancyId] = React.useState<string | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const deletingVacancy = React.useMemo(() => {
    return vacancies.find((v) => v.id === deletingVacancyId) || null;
  }, [vacancies, deletingVacancyId]);

  // Filters state (all unified inside the table header)
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | VacancyStatusKey
  >("all");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");
  const [locationFilter, setLocationFilter] = React.useState<string>("all");

  // TanStack sorting & selection state
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "created_at", desc: true },
  ]);
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const profile = initialProfile;
  const [loadingVacancies, setLoadingVacancies] = React.useState(true);

  const {
    toggleVacancyStatus,
    deleteVacancy,
    loading: isMutating,
  } = useVacancyManager();
  const isLoading = loadingVacancies || isMutating;

  const loadVacancies = React.useCallback(async () => {
    try {
      setLoadingVacancies(true);
      const result = await getCompanyVacanciesAction();
      if (!result.success) {
        throw new Error(result.error);
      }
      setVacancies(result.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingVacancies(false);
    }
  }, []);

  React.useEffect(() => {
    loadVacancies();
  }, [loadVacancies]);

  const isProfileIncomplete = React.useMemo(() => {
    if (!profile) return false;
    const name = profile.company_name?.trim() || "";
    const addr = profile.location?.trim() || "";
    return !name || name === "Nueva Empresa" || !addr;
  }, [profile]);

  const handleToggleActive = React.useCallback(async (vacancyId: string, currentActive: boolean) => {
    const nextState = !currentActive;
    try {
      const success = await toggleVacancyStatus(vacancyId, nextState);
      if (success) {
        setVacancies((prev) =>
          prev.map((v) =>
            v.id === vacancyId
              ? {
                  ...v,
                  is_active: nextState,
                  status: nextState ? "Activa" : "Pausada",
                }
              : v
          )
        );
        toast.success(
          nextState ? "Vacante activada con éxito" : "Vacante pausada",
          {
            description: nextState
              ? "La oferta vuelve a estar visible para candidatos locales."
              : "La oferta se ha pausado temporalmente.",
          }
        );
      }
    } catch (err: unknown) {
      toast.error("Error al actualizar la vacante", {
        description: (err as Error).message,
      });
    }
  }, [toggleVacancyStatus]);

  const handleCloseVacancy = React.useCallback(async (vacancyId: string) => {
    try {
      const success = await toggleVacancyStatus(vacancyId, false, "Cerrada");
      if (success) {
        setVacancies((prev) =>
          prev.map((v) =>
            v.id === vacancyId
              ? {
                  ...v,
                  is_active: false,
                  status: "Cerrada",
                }
              : v
          )
        );
        toast.success("Vacante marcada como cerrada", {
          description: "El proceso de selección quedó cerrado.",
        });
      }
    } catch (err: unknown) {
      toast.error("Error al cerrar la vacante", {
        description: (err as Error).message,
      });
    }
  }, [toggleVacancyStatus]);

  const confirmDeleteVacancy = React.useCallback(async (id: string) => {
    try {
      setIsDeleting(true);
      const success = await deleteVacancy(id);
      if (success) {
        setVacancies((prev) => prev.filter((v) => v.id !== id));
        toast.success("Vacante eliminada con éxito", {
          description: "La oferta ha sido removida permanentemente.",
        });
      }
    } catch (err: unknown) {
      toast.error("Error al eliminar la vacante", {
        description: (err as Error).message || "No se pudo eliminar la vacante.",
      });
    } finally {
      setIsDeleting(false);
      setDeletingVacancyId(null);
    }
  }, [deleteVacancy]);

  const handleCloneVacancy = React.useCallback(async (id: string) => {
    try {
      toast.loading("Duplicando vacante...", { id: "clone-vac" });
      const res = await cloneVacancyAction(id);
      if (res.success) {
        toast.success("¡Vacante duplicada exitosamente!", {
          id: "clone-vac",
          description: `Se ha creado "${res.title}" en borrador.`,
        });
        await loadVacancies();
      }
    } catch (err: unknown) {
      toast.error("Error al duplicar vacante", {
        id: "clone-vac",
        description: (err as Error).message || "No se pudo duplicar la vacante.",
      });
    }
  }, [loadVacancies]);

  const handleBatchStatusChange = async (
    ids: string[],
    newStatus: "Activa" | "Pausada" | "Cerrada"
  ) => {
    const isActive = newStatus === "Activa";
    try {
      for (const id of ids) {
        await toggleVacancyStatus(id, isActive, newStatus);
      }
      setVacancies((prev) =>
        prev.map((v) =>
          ids.includes(v.id)
            ? { ...v, is_active: isActive, status: newStatus }
            : v
        )
      );
      setRowSelection({});
      toast.success(
        newStatus === "Pausada"
          ? `${ids.length} vacantes pausadas con éxito`
          : newStatus === "Cerrada"
          ? `${ids.length} vacantes marcadas como cerradas`
          : `${ids.length} vacantes activadas con éxito`
      );
    } catch (err: unknown) {
      toast.error("Error al actualizar vacantes seleccionadas", {
        description: err instanceof Error ? err.message : "Error inesperado",
      });
    }
  };

  // Metrics summary
  const metrics = React.useMemo(() => {
    const total = vacancies.length;
    let active = 0;
    let paused = 0;
    let draft = 0;
    let closed = 0;

    vacancies.forEach((v) => {
      const key = getVacancyStatusKey(v);
      if (key === "active") active += 1;
      else if (key === "paused") paused += 1;
      else if (key === "draft") draft += 1;
      else if (key === "closed") closed += 1;
    });

    const totalApplicants = vacancies.reduce(
      (acc, v) => acc + (v.applicants_count || 0),
      0
    );
    return {
      total,
      active,
      paused,
      draft,
      closed,
      totalApplicants,
    };
  }, [vacancies]);

  // Categories and Zones Lists
  const categoriesList = React.useMemo(() => {
    const cats = new Set<string>();
    vacancies.forEach((v) => {
      if (v.category) cats.add(v.category);
    });
    return Array.from(cats);
  }, [vacancies]);

  const locationsList = React.useMemo(() => {
    const locs = new Set<string>();
    vacancies.forEach((v) => {
      const displayLoc = v.zone || v.location;
      if (displayLoc) locs.add(displayLoc);
    });
    return Array.from(locs);
  }, [vacancies]);

  // Filtering logic
  const filteredVacancies = React.useMemo(() => {
    return vacancies.filter((v) => {
      const matchesSearch =
        searchQuery === "" ||
        v.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (v.category?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
        (v.zone?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
        (v.location?.toLowerCase() || "").includes(searchQuery.toLowerCase());

      const matchesCategory =
        categoryFilter === "all" || v.category === categoryFilter;

      const matchesLocation =
        locationFilter === "all" ||
        v.zone === locationFilter ||
        v.location === locationFilter;

      const matchesStatus =
        statusFilter === "all" || getVacancyStatusKey(v) === statusFilter;

      return (
        matchesSearch && matchesCategory && matchesLocation && matchesStatus
      );
    });
  }, [vacancies, searchQuery, categoryFilter, locationFilter, statusFilter]);

  const isFiltered =
    searchQuery.trim().length > 0 ||
    categoryFilter !== "all" ||
    locationFilter !== "all" ||
    statusFilter !== "all";

  const handleClearFilters = () => {
    setCategoryFilter("all");
    setLocationFilter("all");
    setStatusFilter("all");
    setSearchQuery("");
    setSorting([{ id: "created_at", desc: true }]);
  };

  const formatSalary = (min: number | null, max: number | null) => {
    const formatter = new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
      maximumFractionDigits: 0,
    });

    if (min != null && max != null) {
      return `${formatter.format(min)}–${formatter.format(max)}`;
    } else if (min != null) {
      return `Desde ${formatter.format(min)}`;
    } else if (max != null) {
      return `Hasta ${formatter.format(max)}`;
    }
    return "A convenir";
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "Reciente";
    return formatMexicoDateShort(dateStr) || dateStr;
  };

  const handleExportCSV = () => {
    if (filteredVacancies.length === 0) {
      toast.error("No hay vacantes para exportar");
      return;
    }
    const headers = [
      "Puesto",
      "Categoría",
      "Ubicación / Zona",
      "Modalidad",
      "Sueldo Mínimo",
      "Sueldo Máximo",
      "Postulantes",
      "Estado",
      "Fecha de Publicación",
    ];
    const rows = filteredVacancies.map((v) => [
      v.title,
      v.category || "General",
      v.zone || v.location || "Mérida",
      v.modality || "Presencial",
      v.salary_min || 0,
      v.salary_max || 0,
      v.applicants_count || 0,
      v.is_active ? "Activa" : "Pausada",
      formatDate(v.created_at),
    ]);

    downloadSafeCsv(
      `vacantes_${profile?.company_name ? profile.company_name.toLowerCase().replace(/\s+/g, "_") : "empresa"}_${getMexicoDateISO()}.csv`,
      headers,
      rows
    );

    toast.success("Listado de vacantes exportado a CSV exitosamente");
  };

  // TanStack Table Column Definitions
  const columns = React.useMemo<ColumnDef<VacancyItem>[]>(
    () => [
      {
        id: "select",
        header: ({ table }) => (
          <div className="px-1 flex items-center">
            <Checkbox
              checked={table.getIsAllPageRowsSelected()}
              indeterminate={
                table.getIsSomePageRowsSelected() &&
                !table.getIsAllPageRowsSelected()
              }
              onCheckedChange={(value) =>
                table.toggleAllPageRowsSelected(!!value)
              }
              aria-label="Seleccionar todas las vacantes"
              className="cursor-pointer"
            />
          </div>
        ),
        cell: ({ row }) => (
          <div className="px-1 flex items-center">
            <Checkbox
              checked={row.getIsSelected()}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
              aria-label="Seleccionar fila"
              className="cursor-pointer"
            />
          </div>
        ),
        enableSorting: false,
        enableHiding: false,
      },
      {
        accessorKey: "title",
        id: "title",
        header: () => (
          <span className="text-[12px] font-medium leading-[16px] text-muted-foreground">
            Puesto y categoría
          </span>
        ),
        cell: ({ row }) => {
          const vacancy = row.original;
          const displayTitle =
            vacancy.title.length > 38
              ? `${vacancy.title.slice(0, 38).trimEnd()}…`
              : vacancy.title;
          return (
            <div className="flex flex-col gap-[2px] max-w-[260px] min-w-0">
              <Link
                href={`/dashboard/company/vacancies/${vacancy.id}`}
                onClick={(e) => e.stopPropagation()}
                className="text-[14px] font-semibold leading-[20px] text-link hover:underline text-left truncate block cursor-pointer"
                title={vacancy.title}
              >
                {displayTitle}
              </Link>
              <span className="text-[12px] font-normal leading-[16px] text-muted-foreground truncate">
                {vacancy.category || "General"}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "zone",
        id: "zone",
        header: () => (
          <span className="text-[12px] font-medium leading-[16px] text-muted-foreground">
            Ubicación
          </span>
        ),
        cell: ({ row }) => {
          const vacancy = row.original;
          const zoneText = vacancy.zone || vacancy.location || "—";
          return (
            <span className="text-[14px] font-normal leading-[20px] text-foreground truncate block max-w-[170px]">
              {zoneText}
            </span>
          );
        },
      },
      {
        accessorKey: "salary_min",
        id: "salary_min",
        header: () => (
          <span className="text-[12px] font-medium leading-[16px] text-muted-foreground">
            Sueldo
          </span>
        ),
        cell: ({ row }) => {
          const vacancy = row.original;
          return (
            <span className="text-[14px] font-normal leading-[20px] text-foreground tabular-nums whitespace-nowrap">
              {formatSalary(vacancy.salary_min, vacancy.salary_max)}
            </span>
          );
        },
      },
      {
        accessorKey: "applicants_count",
        id: "applicants_count",
        header: () => (
          <span className="text-[12px] font-medium leading-[16px] text-muted-foreground">
            Postulaciones
          </span>
        ),
        cell: ({ row }) => {
          const count = row.original.applicants_count ?? 0;
          return (
            <Link
              href={`/dashboard/company/applications?vacancy_id=${row.original.id}`}
              onClick={(e) => e.stopPropagation()}
              className={cn(
                "text-[14px] font-semibold leading-[20px] tabular-nums hover:underline inline-block",
                count > 0 ? "text-link" : "text-muted-foreground font-normal"
              )}
              title="Ver candidatos postulados"
            >
              {count}
            </Link>
          );
        },
      },
      {
        accessorKey: "is_active",
        id: "is_active",
        header: () => (
          <span className="text-[12px] font-medium leading-[16px] text-muted-foreground">
            Estado
          </span>
        ),
        cell: ({ row }) => {
          const vacancy = row.original;
          const statusKey = getVacancyStatusKey(vacancy);
          const pill = STATUS_PILL_CONFIG[statusKey];
          return (
            <span
              className={cn(
                "inline-flex items-center justify-center h-[28px] px-[12px] rounded-[8px] text-[13px] font-medium leading-[18px] whitespace-nowrap",
                pill.className
              )}
            >
              {pill.label}
            </span>
          );
        },
      },
      {
        accessorKey: "created_at",
        id: "created_at",
        header: ({ column }) => (
          <button
            type="button"
            className="flex items-center gap-[4px] text-[12px] font-medium leading-[16px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer select-none"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            <span>Publicación</span>
            <ArrowUpDown className="size-[12px] text-link" />
          </button>
        ),
        cell: ({ row }) => {
          const vacancy = row.original;
          const statusKey = getVacancyStatusKey(vacancy);
          return (
            <span className="text-[13px] font-normal leading-[18px] text-muted-foreground whitespace-nowrap">
              {statusKey === "draft"
                ? "Sin publicar"
                : formatDate(vacancy.created_at)}
            </span>
          );
        },
      },
      {
        id: "actions",
        header: () => (
          <span className="text-[12px] font-medium leading-[16px] text-muted-foreground block text-right pr-1">
            Acciones
          </span>
        ),
        cell: ({ row }) => {
          const vacancy = row.original;
          return (
            <div
              className="flex items-center justify-end"
              onClick={(e) => e.stopPropagation()}
            >
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <button
                      type="button"
                      onClick={(e) => e.stopPropagation()}
                      aria-label="Acciones de vacante"
                      className="size-[36px] rounded-[8px] bg-muted text-foreground hover:bg-muted/80 cursor-pointer transition-colors flex items-center justify-center"
                    />
                  }
                >
                  <MoreHorizontal className="size-[16px]" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="rounded-xl border border-border/50 bg-popover min-w-[190px] shadow-lg p-1.5"
                >
                  <DropdownMenuItem
                    onClick={(e) => e.stopPropagation()}
                    render={
                      <Link
                        href={`/dashboard/company/vacancies/${vacancy.id}`}
                      />
                    }
                    className="cursor-pointer text-xs font-semibold rounded-lg hover:bg-muted py-2 px-2.5 gap-2 text-foreground"
                  >
                    <Eye className="size-3.5 text-primary" />
                    <span>Ver detalles</span>
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    onClick={(e) => e.stopPropagation()}
                    render={
                      <Link
                        href={`/dashboard/company/applications?vacancy_id=${vacancy.id}`}
                      />
                    }
                    className="cursor-pointer text-xs font-semibold rounded-lg hover:bg-muted py-2 px-2.5 gap-2 text-primary"
                  >
                    <Users className="size-3.5 text-primary" />
                    <span>Ver postulaciones ({vacancy.applicants_count || 0})</span>
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    onClick={(e) => e.stopPropagation()}
                    render={
                      <Link
                        href={`/dashboard/company/vacancies/${vacancy.id}/edit`}
                      />
                    }
                    className="cursor-pointer text-xs font-semibold rounded-lg hover:bg-muted py-2 px-2.5 gap-2"
                  >
                    <Edit2 className="size-3.5 text-muted-foreground" />
                    <span>Editar vacante</span>
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCloneVacancy(vacancy.id);
                    }}
                    className="cursor-pointer text-xs font-semibold rounded-lg hover:bg-muted py-2 px-2.5 gap-2"
                  >
                    <Copy className="size-3.5 text-muted-foreground" />
                    <span>Duplicar oferta</span>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="my-1 border-border/40" />

                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleActive(vacancy.id, vacancy.is_active);
                    }}
                    className="cursor-pointer text-xs font-semibold rounded-lg hover:bg-muted py-2 px-2.5 gap-2"
                  >
                    {vacancy.is_active ? (
                      <>
                        <PauseCircle className="size-3.5 text-amber-500" />
                        <span>Pausar vacante</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="size-3.5 text-emerald-500" />
                        <span>Activar vacante</span>
                      </>
                    )}
                  </DropdownMenuItem>

                  {getVacancyStatusKey(vacancy) !== "closed" && (
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCloseVacancy(vacancy.id);
                      }}
                      className="cursor-pointer text-xs font-semibold rounded-lg hover:bg-muted py-2 px-2.5 gap-2"
                    >
                      <X className="size-3.5 text-muted-foreground" />
                      <span>Cerrar vacante</span>
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeletingVacancyId(vacancy.id);
                    }}
                    className="cursor-pointer text-xs font-semibold text-rose-600 dark:text-rose-400 rounded-lg hover:bg-rose-500/10 focus:bg-rose-500/10 py-2 px-2.5 gap-2"
                  >
                    <Trash2 className="size-3.5 text-rose-500" />
                    <span>Eliminar vacante</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    [handleCloneVacancy, handleCloseVacancy, handleToggleActive]
  );

  // TanStack Table Instance
  const table = useReactTable({
    data: filteredVacancies,
    columns,
    state: {
      sorting,
      rowSelection,
    },
    enableRowSelection: true,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageSize: 15,
      },
    },
  });

  const selectedRowIds = Object.keys(rowSelection)
    .filter((k) => rowSelection[k])
    .map((index) => table.getRowModel().rows[Number(index)]?.original?.id)
    .filter(Boolean);

  const tableRows = table.getRowModel().rows;
  const tabTotal =
    statusFilter === "active"
      ? metrics.active
      : statusFilter === "paused"
        ? metrics.paused
        : statusFilter === "draft"
          ? metrics.draft
          : statusFilter === "closed"
            ? metrics.closed
            : metrics.total;

  return (
    <div className="flex flex-col gap-4 md:gap-6 w-full pb-24 md:pb-12 font-sans">
      {/* 1. Header (solo escritorio; en móvil el título vive en la topbar y Publicar es FAB flotante; sin Exportar CSV en móvil) */}
      <div className="hidden md:flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] font-semibold leading-[40px] tracking-tight text-foreground">
            Vacantes
          </h1>
          <p className="text-[14px] font-normal leading-[20px] text-muted-foreground">
            Gestiona tus publicaciones y consulta las postulaciones de cada
            vacante.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            variant="outline"
            onClick={handleExportCSV}
            className="rounded-lg"
          >
            <HugeiconsIcon
              icon={Download01Icon}
              size={16}
              strokeWidth={1.8}
              aria-hidden="true"
              className="text-muted-foreground"
            />
            <span>Exportar CSV</span>
          </Button>

          <Button
            nativeButton={false}
            render={<Link href="/dashboard/company/vacancies/new" />}
            className="rounded-lg"
          >
            <HugeiconsIcon
              icon={Add01Icon}
              size={16}
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <span>Publicar vacante</span>
          </Button>
        </div>
      </div>

      {/* Profile Incomplete Warning Banner */}
      {isProfileIncomplete && (
        <Alert
          variant="destructive"
          className="bg-warning border-warning text-warning-foreground p-4 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="size-5 text-warning-foreground shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <AlertTitle className="text-[14px] font-semibold text-warning-foreground">
                Perfil de Empresa Incompleto
              </AlertTitle>
              <AlertDescription className="text-[13px] text-warning-foreground/90 leading-relaxed">
                Completa los datos esenciales de tu negocio (Nombre, WhatsApp y
                Dirección) para publicar vacantes verificadas.
              </AlertDescription>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            nativeButton={false}
            render={<Link href="/dashboard/company/profile" />}
            className="rounded-lg shrink-0"
          >
            Completar perfil
          </Button>
        </Alert>
      )}

      {/* 2. Tabs + búsqueda/filtros + tabla limpia sin card */}
      <div className="flex flex-col gap-3">
        {/* Fila de Tabs */}
        <Tabs
          value={statusFilter}
          onValueChange={(val) => {
            if (
              val === "all" ||
              val === "active" ||
              val === "paused" ||
              val === "draft" ||
              val === "closed"
            ) {
              setStatusFilter(val);
            }
          }}
        >
          <TabsList
            variant="line"
            className="w-full justify-start border-b border-border rounded-none p-0 h-auto gap-5 flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {(
              [
                { key: "all", label: "Todas", count: metrics.total },
                { key: "active", label: "Activas", count: metrics.active },
                { key: "paused", label: "Pausadas", count: metrics.paused },
                { key: "draft", label: "Borradores", count: metrics.draft },
                { key: "closed", label: "Cerradas", count: metrics.closed },
              ] as const
            ).map((tab) => (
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

        {/* Fila de búsqueda y filtros: en móvil búsqueda a lo ancho + Categoría y Zona lado a lado */}
        <div className="flex flex-col md:flex-row md:flex-wrap md:items-center gap-2">
          <div className="relative w-full md:w-64">
            <Search
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4 pointer-events-none"
            />
            <input
              id="vacancies-search-input"
              type="text"
              aria-label="Buscar vacantes"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar vacante..."
              className="h-11 md:h-9 w-full rounded-xl md:rounded-lg border border-input bg-background pl-9 pr-9 text-base md:text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Borrar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-4 md:size-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 w-full md:contents">
            <Select
              value={categoryFilter}
              onValueChange={(val) => setCategoryFilter(val || "all")}
            >
              <SelectTrigger
                aria-label="Filtrar por categoría"
                className="h-11 md:h-9 data-[size=default]:h-11 md:data-[size=default]:h-9 w-full md:w-44 rounded-xl md:rounded-lg border border-input bg-background px-3 text-sm font-normal text-foreground"
              >
                <SelectValue placeholder="Categoría">
                  {categoryFilter === "all"
                    ? "Categoría"
                    : categoryFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-sm cursor-pointer">
                  Todas las categorías
                </SelectItem>
                {categoriesList.map((cat) => (
                  <SelectItem key={cat} value={cat} className="text-sm cursor-pointer">
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={locationFilter}
              onValueChange={(val) => setLocationFilter(val || "all")}
            >
              <SelectTrigger
                aria-label="Filtrar por zona"
                className="h-11 md:h-9 data-[size=default]:h-11 md:data-[size=default]:h-9 w-full md:w-44 rounded-xl md:rounded-lg border border-input bg-background px-3 text-sm font-normal text-foreground"
              >
                <SelectValue placeholder="Zona">
                  {locationFilter === "all" ? "Zona" : locationFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-sm cursor-pointer">
                  Todas las zonas
                </SelectItem>
                {locationsList.map((loc) => (
                  <SelectItem key={loc} value={loc} className="text-sm cursor-pointer">
                    {loc}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isFiltered && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className="h-10 md:h-9 self-start rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground gap-1.5 cursor-pointer shrink-0"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              <span>Limpiar</span>
            </Button>
          )}

          <span className="hidden md:inline ml-auto text-xs font-medium text-muted-foreground tabular-nums whitespace-nowrap">
            Mostrando {filteredVacancies.length} de {tabTotal}
          </span>
        </div>

        {/* Batch Actions Bar (when rows are selected) */}
        {selectedRowIds.length > 0 && (
          <div className="px-3 py-2 bg-muted/60 border border-border rounded-lg flex items-center justify-between flex-wrap gap-2 animate-in fade-in-50 duration-200">
            <span className="text-xs font-semibold text-foreground">
              {selectedRowIds.length}{" "}
              {selectedRowIds.length === 1
                ? "vacante seleccionada"
                : "vacantes seleccionadas"}
            </span>

            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleBatchStatusChange(selectedRowIds, "Activa")}
                className="rounded-lg text-xs text-success-foreground"
              >
                <PlayCircle className="size-3.5" />
                <span>Activar</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleBatchStatusChange(selectedRowIds, "Pausada")}
                className="rounded-lg text-xs text-warning-foreground"
              >
                <PauseCircle className="size-3.5" />
                <span>Pausar</span>
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setRowSelection({})}
                className="rounded-lg text-xs text-muted-foreground hover:text-foreground"
              >
                Deseleccionar
              </Button>
            </div>
          </div>
        )}

        {/* Table Body & Empty State */}
        <div className="relative min-h-[260px]">
          {isLoading ? (
            <div className="py-3 space-y-2.5">
              <Skeleton className="h-9 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
            </div>
          ) : tableRows.length === 0 ? (
            <Empty className="py-14">
              <EmptyHeader>
                <EmptyMedia variant="icon" className="bg-muted text-muted-foreground">
                  <Briefcase className="size-5" />
                </EmptyMedia>
                <EmptyTitle>
                  {isFiltered
                    ? "No se encontraron vacantes"
                    : "No tienes vacantes publicadas"}
                </EmptyTitle>
                <EmptyDescription>
                  {isFiltered
                    ? "No hay ofertas de empleo que coincidan con la búsqueda o filtros aplicados."
                    : "Comienza a reclutar talento local publicando tu primera oferta de empleo en K'anPro."}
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
                    nativeButton={false}
                    render={<Link href="/dashboard/company/vacancies/new" />}
                    className="rounded-lg"
                  >
                    <Plus className="size-3.5" />
                    <span>Publicar vacante</span>
                  </Button>
                )}
              </EmptyContent>
            </Empty>
          ) : (
            <>
              {/* Lista de tarjetas en móvil: toda la tarjeta abre el detalle */}
              <div className="md:hidden space-y-2.5">
                {tableRows.map((row) => {
                  const vacancy = row.original;
                  const statusKey = getVacancyStatusKey(vacancy);
                  const pill = STATUS_PILL_CONFIG[statusKey];
                  const applicantsCount = vacancy.applicants_count ?? 0;
                  const metaLine = [
                    vacancy.category || "General",
                    vacancy.zone || vacancy.location || null,
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <Link
                      key={row.id}
                      href={`/dashboard/company/vacancies/${vacancy.id}`}
                      className="block rounded-2xl border border-border bg-card p-4 active:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <h2 className="text-sm font-semibold leading-5 text-foreground truncate">
                            {vacancy.title}
                          </h2>
                          <p className="text-xs text-muted-foreground truncate">
                            {metaLine}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center justify-center rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap",
                            pill.className
                          )}
                        >
                          {pill.label}
                        </span>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                          <Users aria-hidden="true" className="size-3.5 shrink-0" />
                          <span>
                            {applicantsCount}{" "}
                            {applicantsCount === 1
                              ? "postulación"
                              : "postulaciones"}
                          </span>
                        </span>
                        <ChevronRight
                          aria-hidden="true"
                          className="size-4 text-muted-foreground shrink-0"
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>

              {/* Tabla en escritorio (md+) */}
              <div className="hidden md:block overflow-x-auto">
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
                      data-state={row.getIsSelected() && "selected"}
                      onClick={(e) => {
                        const target = e.target as HTMLElement;
                        if (
                          target.closest(
                            "button, a, input, [role='checkbox'], [role='menuitem'], [data-slot='dropdown-menu-trigger'], [data-slot='dropdown-menu-content'], [data-slot='dropdown-menu-item'], [data-slot='alert-dialog'], [data-slot='alert-dialog-content']"
                          )
                        ) {
                          return;
                        }
                        if (deletingVacancyId !== null) return;
                        router.push(`/dashboard/company/vacancies/${row.original.id}`);
                      }}
                      className="border-border/60 hover:bg-muted/40 transition-colors cursor-pointer"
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
                  {filteredVacancies.length}{" "}
                  {filteredVacancies.length === 1 ? "vacante" : "vacantes"} ·
                  Sueldos en MXN
                </span>

                {table.getPageCount() > 1 && (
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
                      Página {table.getState().pagination.pageIndex + 1} de{" "}
                      {table.getPageCount()}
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
                )}
              </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Botón flotante Publicar sobre la barra inferior (solo móvil) */}
      <Link
        href="/dashboard/company/vacancies/new"
        aria-label="Publicar vacante"
        className="md:hidden fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] z-40 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <Plus aria-hidden="true" className="size-5 shrink-0" />
        <span>Publicar</span>
      </Link>

      {/* Alert Dialog for Confirming Deletion */}
      <AlertDialog
        open={deletingVacancyId !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeletingVacancyId(null);
          }
        }}
      >
        <AlertDialogContent className="rounded-2xl border border-border/80 p-6 bg-card max-w-md shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <Trash2 className="size-4 text-rose-500" />
              <span>¿Eliminar vacante permanentemente?</span>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs font-medium text-muted-foreground leading-relaxed mt-1">
              Esta acción es definitiva e irreversible. La vacante será dada de baja y los candidatos no podrán postularse.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {deletingVacancy && (
            <div className="p-3 bg-muted/40 rounded-xl border border-border/60 text-xs font-semibold text-foreground space-y-1">
              <p className="font-extrabold text-foreground text-sm">{deletingVacancy.title}</p>
              <div className="flex items-center gap-2 text-muted-foreground text-[11px]">
                <span>{deletingVacancy.category || "General"}</span>
                <span>•</span>
                <span>{deletingVacancy.zone || deletingVacancy.location || "Mérida"}</span>
              </div>
            </div>
          )}

          <AlertDialogFooter className="gap-2 mt-4">
            <AlertDialogCancel
              disabled={isDeleting}
              onClick={() => setDeletingVacancyId(null)}
              className="rounded-xl font-semibold text-xs h-10 px-4 cursor-pointer"
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={() => {
                if (deletingVacancyId) {
                  confirmDeleteVacancy(deletingVacancyId);
                }
              }}
              className="rounded-xl font-bold text-xs h-10 px-4 bg-rose-600 hover:bg-rose-700 text-white border-none cursor-pointer gap-2"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Eliminando...</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-3.5" />
                  <span>Eliminar Definitivamente</span>
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
