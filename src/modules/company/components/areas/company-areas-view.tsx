"use client";

import * as React from "react";
import Link from "next/link";
import {
  Layers,
  Plus,
  Search,
  MoreHorizontal,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  X,
  Pipette,
} from "@/components/ui/icons";
import { RotateCcw } from "lucide-react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Note01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  createDepartmentAction,
  updateDepartmentAction,
  deleteDepartmentAction,
  createPresetDepartmentsAction,
} from "../../actions/areas";
import type { DepartmentWithStats } from "../../services/company-areas";

const COLOR_PALETTE = [
  { hex: "#6366f1", label: "Índigo" },
  { hex: "#3b82f6", label: "Azul" },
  { hex: "#10b981", label: "Esmeralda" },
  { hex: "#f59e0b", label: "Ámbar" },
  { hex: "#ef4444", label: "Rojo" },
  { hex: "#8b5cf6", label: "Morado" },
  { hex: "#06b6d4", label: "Cian" },
  { hex: "#ec4899", label: "Rosa" },
  { hex: "#64748b", label: "Gris" },
];

const PRESET_SUGGESTIONS = [
  "Operaciones",
  "Ventas & Mostrador",
  "Administración & Finanzas",
  "Cocina & Alimentos",
  "Mantenimiento & Limpieza",
  "Recursos Humanos",
  "Almacén & Logística",
  "Atención a Clientes",
  "Sistemas & TI",
];

interface AreaColorPickerProps {
  color: string;
  onChange: (hex: string) => void;
  label?: string;
}

function AreaColorPicker({
  color,
  onChange,
  label = "Color Distintivo",
}: AreaColorPickerProps) {
  const isPreset = COLOR_PALETTE.some(
    (c) => c.hex.toLowerCase() === color.toLowerCase()
  );

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-semibold block">{label}</Label>
        <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-muted text-muted-foreground uppercase tracking-wide">
          {color}
        </span>
      </div>
      <div className="flex items-center gap-2 pt-0.5 flex-wrap">
        {COLOR_PALETTE.map((c) => {
          const isSelected = color.toLowerCase() === c.hex.toLowerCase();
          return (
            <button
              key={c.hex}
              type="button"
              title={c.label}
              onClick={() => onChange(c.hex)}
              className={cn(
                "size-7 rounded-full transition-transform cursor-pointer flex items-center justify-center shrink-0",
                isSelected
                  ? "ring-2 ring-primary ring-offset-2 scale-110"
                  : "hover:scale-105 opacity-80 hover:opacity-100"
              )}
              style={{ backgroundColor: c.hex }}
            >
              {isSelected && (
                <CheckCircle2 className="size-4 text-white drop-shadow-xs" />
              )}
            </button>
          );
        })}

        {/* Separador vertical sutil */}
        <span className="w-px h-5 bg-border/60 mx-0.5" />

        {/* Selector con Rueda Cromática Personalizada */}
        <label
          title="Rueda cromática (Color personalizado)"
          className={cn(
            "relative size-7 rounded-full transition-transform cursor-pointer flex items-center justify-center shadow-2xs group shrink-0",
            !isPreset
              ? "ring-2 ring-primary ring-offset-2 scale-110"
              : "hover:scale-105 opacity-90 hover:opacity-100"
          )}
          style={{
            background:
              "conic-gradient(from 90deg, #ff0000, #ff8000, #ffff00, #00ff00, #00ffff, #0000ff, #8000ff, #ff00ff, #ff0000)",
          }}
        >
          <input
            type="color"
            value={color}
            onChange={(e) => onChange(e.target.value)}
            className="sr-only"
            aria-label="Seleccionar color personalizado con rueda cromática"
          />
          {!isPreset ? (
            <span
              className="size-5 rounded-full flex items-center justify-center border border-white/60 shadow-xs"
              style={{ backgroundColor: color }}
            >
              <CheckCircle2 className="size-3.5 text-white drop-shadow-xs" />
            </span>
          ) : (
            <span className="size-4 rounded-full bg-background/85 flex items-center justify-center text-foreground group-hover:bg-background transition-colors shadow-2xs">
              <Pipette className="size-2.5 text-foreground/80" />
            </span>
          )}
        </label>
      </div>
    </div>
  );
}

export interface AreaLeaderCandidate {
  userId: string;
  fullName: string;
  jobTitle: string | null;
}

interface CompanyAreasViewProps {
  initialDepartments: DepartmentWithStats[];
  leaderCandidates?: AreaLeaderCandidate[];
}

export function CompanyAreasView({
  initialDepartments = [],
  leaderCandidates = [],
}: CompanyAreasViewProps) {
  const [departments, setDepartments] =
    React.useState<DepartmentWithStats[]>(initialDepartments);
  const [prevInitialDepartments, setPrevInitialDepartments] =
    React.useState<DepartmentWithStats[]>(initialDepartments);
  if (initialDepartments !== prevInitialDepartments) {
    setPrevInitialDepartments(initialDepartments);
    setDepartments(initialDepartments);
  }
  const [searchQuery, setSearchQuery] = React.useState("");
  const [tabFilter, setTabFilter] = React.useState<
    "todas" | "con_personal" | "sin_personal"
  >("todas");
  const [sortBy, setSortBy] = React.useState<"name" | "most" | "least">("name");

  // Modal Crear
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);

  // Escuchar evento del botón "+ Nueva Área" en el Topbar del layout
  React.useEffect(() => {
    const handleOpenModal = () => setIsCreateOpen(true);
    window.addEventListener("open-create-area-modal", handleOpenModal);
    return () => {
      window.removeEventListener("open-create-area-modal", handleOpenModal);
    };
  }, []);
  const [createName, setCreateName] = React.useState("");
  const [createDescription, setCreateDescription] = React.useState("");
  const [createColor, setCreateColor] = React.useState(COLOR_PALETTE[0].hex);
  const [createManagerUserId, setCreateManagerUserId] = React.useState<string>("none");
  const [isCreating, setIsCreating] = React.useState(false);

  // Modal Editar
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [editingDept, setEditingDept] =
    React.useState<DepartmentWithStats | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editDescription, setEditDescription] = React.useState("");
  const [editColor, setEditColor] = React.useState(COLOR_PALETTE[0].hex);
  const [editManagerUserId, setEditManagerUserId] = React.useState<string>("none");
  const [isUpdating, setIsUpdating] = React.useState(false);

  // Modal Eliminar
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false);
  const [deletingDept, setDeletingDept] =
    React.useState<DepartmentWithStats | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  // Loading presets
  const [isAddingPreset, setIsAddingPreset] = React.useState<string | null>(
    null
  );

  const tabCounts = React.useMemo(() => {
    const withStaff = departments.filter((d) => d.employee_count > 0).length;
    return {
      total: departments.length,
      withStaff,
      withoutStaff: departments.length - withStaff,
    };
  }, [departments]);

  // Filtrado y ordenamiento
  const filteredDepartments = React.useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = departments.filter((d) => {
      const matchesTab =
        tabFilter === "todas" ||
        (tabFilter === "con_personal"
          ? d.employee_count > 0
          : d.employee_count === 0);
      const matchesQuery =
        !q ||
        d.name.toLowerCase().includes(q) ||
        Boolean(d.description && d.description.toLowerCase().includes(q));
      return matchesTab && matchesQuery;
    });

    if (sortBy === "most") {
      return [...list].sort(
        (a, b) => b.employee_count - a.employee_count || a.name.localeCompare(b.name)
      );
    }
    if (sortBy === "least") {
      return [...list].sort(
        (a, b) => a.employee_count - b.employee_count || a.name.localeCompare(b.name)
      );
    }
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [departments, searchQuery, tabFilter, sortBy]);

  const isFiltered = searchQuery.trim().length > 0 || sortBy !== "name";
  const tabTotal =
    tabFilter === "con_personal"
      ? tabCounts.withStaff
      : tabFilter === "sin_personal"
        ? tabCounts.withoutStaff
        : tabCounts.total;

  const handleClearFilters = () => {
    setSearchQuery("");
    setSortBy("name");
  };

  // Handler: Crear Área
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createName.trim()) {
      toast.error("Nombre requerido", {
        description: "Ingresa el nombre del área o departamento.",
      });
      return;
    }

    setIsCreating(true);
    try {
      const res = await createDepartmentAction({
        name: createName.trim(),
        description: createDescription.trim(),
        color: createColor,
        manager_user_id: createManagerUserId !== "none" ? createManagerUserId : null,
      });

      if (!res.success) {
        toast.error("Error al crear área", { description: res.error });
        return;
      }

      toast.success("Área creada", {
        description: `El área "${res.data.name}" se registró correctamente.`,
      });

      const newDeptWithStats: DepartmentWithStats = {
        ...res.data,
        employee_count: 0,
      };

      setDepartments((prev) =>
        [...prev, newDeptWithStats].sort((a, b) => a.name.localeCompare(b.name))
      );

      // Limpiar y cerrar
      setCreateName("");
      setCreateDescription("");
      setCreateColor(COLOR_PALETTE[0].hex);
      setCreateManagerUserId("none");
      setIsCreateOpen(false);
    } catch {
      toast.error("Error inesperado", {
        description: "No se pudo registrar el área.",
      });
    } finally {
      setIsCreating(false);
    }
  };

  // Handler: Abrir modal edición
  const handleOpenEdit = (dept: DepartmentWithStats) => {
    setEditingDept(dept);
    setEditName(dept.name);
    setEditDescription(dept.description || "");
    setEditColor(dept.color || COLOR_PALETTE[0].hex);
    setEditManagerUserId(dept.manager_user_id || "none");
    setIsEditOpen(true);
  };

  // Handler: Actualizar Área
  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDept) return;
    if (!editName.trim()) {
      toast.error("Nombre requerido", {
        description: "El nombre no puede estar vacío.",
      });
      return;
    }

    setIsUpdating(true);
    try {
      const res = await updateDepartmentAction({
        id: editingDept.id,
        name: editName.trim(),
        description: editDescription.trim(),
        color: editColor,
        manager_user_id: editManagerUserId !== "none" ? editManagerUserId : null,
      });

      if (!res.success) {
        toast.error("Error al actualizar", { description: res.error });
        return;
      }

      toast.success("Área actualizada", {
        description: `Los cambios en "${res.data.name}" se guardaron exitosamente.`,
      });

      setDepartments((prev) =>
        prev
          .map((d) =>
            d.id === editingDept.id
              ? {
                  ...res.data,
                  employee_count: editingDept.employee_count,
                }
              : d
          )
          .sort((a, b) => a.name.localeCompare(b.name))
      );

      setIsEditOpen(false);
      setEditingDept(null);
    } catch {
      toast.error("Error inesperado", {
        description: "No se pudo actualizar el área.",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  // Handler: Confirmar eliminación
  const handleDeleteConfirm = async () => {
    if (!deletingDept) return;

    setIsDeleting(true);
    try {
      const res = await deleteDepartmentAction({ id: deletingDept.id });
      if (!res.success) {
        toast.error("No se pudo eliminar", { description: res.error });
        return;
      }

      toast.success("Área eliminada", {
        description: `El área "${res.data.deletedName}" fue removida del sistema.`,
      });

      setDepartments((prev) => prev.filter((d) => d.id !== deletingDept.id));
      setIsDeleteOpen(false);
      setDeletingDept(null);
    } catch {
      toast.error("Error inesperado al eliminar");
    } finally {
      setIsDeleting(false);
    }
  };

  // Handler: Añadir preset con 1 clic
  const handleAddPreset = async (presetName: string) => {
    setIsAddingPreset(presetName);
    try {
      const res = await createPresetDepartmentsAction({
        names: [presetName],
      });

      if (!res.success) {
        toast.error("Aviso", { description: res.error });
        return;
      }

      if (res.data.length === 0) {
        toast.info("Ya registrada", {
          description: `El área "${presetName}" ya existe en tu catálogo.`,
        });
        return;
      }

      const createdItem = res.data[0];
      toast.success("Área agregada", {
        description: `Se añadió "${createdItem.name}" a tus departamentos.`,
      });

      setDepartments((prev) =>
        [...prev, { ...createdItem, employee_count: 0 }].sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      );
    } catch {
      toast.error("Error al registrar área sugerida");
    } finally {
      setIsAddingPreset(null);
    }
  };

  // Nombres existentes para filtrar sugerencias que ya están registradas
  const existingNamesSet = React.useMemo(() => {
    return new Set(departments.map((d) => d.name.trim().toLowerCase()));
  }, [departments]);

  const availableSuggestions = React.useMemo(() => {
    return PRESET_SUGGESTIONS.filter(
      (s) => !existingNamesSet.has(s.trim().toLowerCase())
    );
  }, [existingNamesSet]);

  return (
    <div className="flex flex-col gap-6 w-full pb-12 font-sans animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] font-semibold leading-[40px] tracking-tight text-foreground">
            Áreas
          </h1>
          <p className="text-[14px] font-normal leading-[20px] text-muted-foreground">
            Organiza los departamentos de tu empresa y consulta quién pertenece a cada uno.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="min-h-12 sm:min-h-9 w-full sm:w-auto rounded-xl sm:rounded-lg self-start sm:self-auto"
        >
          <Plus aria-hidden="true" className="size-4" />
          <span>Nueva área</span>
        </Button>
      </div>

      {/* Sugerencias rápidas */}
      {availableSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground mr-1">
            <HugeiconsIcon
              icon={Note01Icon}
              aria-hidden="true"
              className="size-3.5 shrink-0"
              strokeWidth={1.75}
            />
            <span>Sugerencias rápidas:</span>
          </span>
          {availableSuggestions.slice(0, 4).map((suggestion) => (
            <Button
              key={suggestion}
              type="button"
              variant="outline"
              size="sm"
              disabled={isAddingPreset === suggestion}
              onClick={() => handleAddPreset(suggestion)}
              className="min-h-12 sm:min-h-8 px-3.5 sm:px-2.5 rounded-xl sm:rounded-lg text-xs font-medium"
            >
              <Plus aria-hidden="true" className="size-3.5 text-muted-foreground" />
              <span>{suggestion}</span>
            </Button>
          ))}
        </div>
      )}

      {/* Tabs + búsqueda/orden + tabla limpia sin card */}
      <div className="flex flex-col gap-3">
        {/* Fila de Tabs */}
        <Tabs
          value={tabFilter}
          onValueChange={(val) => {
            if (
              val === "todas" ||
              val === "con_personal" ||
              val === "sin_personal"
            ) {
              setTabFilter(val);
            }
          }}
        >
          <TabsList
            variant="line"
            className="w-full justify-start border-b border-border rounded-none p-0 h-auto gap-5"
          >
            <TabsTrigger
              value="todas"
              className="flex-none rounded-none px-1 pb-2.5 pt-1 text-sm gap-2 cursor-pointer"
            >
              <span>Todas</span>
              <span className="inline-flex items-center justify-center rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                {tabCounts.total}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="con_personal"
              className="flex-none rounded-none px-1 pb-2.5 pt-1 text-sm gap-2 cursor-pointer"
            >
              <span>Con personal</span>
              <span className="inline-flex items-center justify-center rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                {tabCounts.withStaff}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="sin_personal"
              className="flex-none rounded-none px-1 pb-2.5 pt-1 text-sm gap-2 cursor-pointer"
            >
              <span>Sin personal</span>
              <span className="inline-flex items-center justify-center rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                {tabCounts.withoutStaff}
              </span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Fila de búsqueda, filtro de orden y contador */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
            />
            <input
              id="areas-search-input"
              type="text"
              aria-label="Buscar áreas"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar área..."
              className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Limpiar búsqueda"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <Select
            value={sortBy}
            onValueChange={(val) => {
              if (val === "name" || val === "most" || val === "least") {
                setSortBy(val);
              }
            }}
          >
            <SelectTrigger
              aria-label="Ordenar áreas"
              className="h-12 data-[size=default]:h-12 sm:h-9 sm:data-[size=default]:h-9 w-full sm:w-44 rounded-xl sm:rounded-lg border border-input bg-background px-3 text-base sm:text-sm font-normal text-foreground"
            >
              <SelectValue placeholder="Ordenar">
                {sortBy === "name"
                  ? "Orden: A–Z"
                  : sortBy === "most"
                    ? "Más empleados"
                    : "Menos empleados"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name" className="text-sm cursor-pointer">
                Nombre (A–Z)
              </SelectItem>
              <SelectItem value="most" className="text-sm cursor-pointer">
                Más empleados
              </SelectItem>
              <SelectItem value="least" className="text-sm cursor-pointer">
                Menos empleados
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
            Mostrando {filteredDepartments.length} de {tabTotal}
          </span>
        </div>

        {/* Tabla limpia */}
        {filteredDepartments.length > 0 ? (
          <div className="overflow-x-auto">
            <Table className="w-full">
              <TableHeader className="bg-transparent border-b border-border">
                <TableRow className="hover:bg-transparent border-none">
                  <TableHead className="h-10 px-3 pl-1 text-xs font-medium text-muted-foreground">
                    Área
                  </TableHead>
                  <TableHead className="h-10 px-3 text-xs font-medium text-muted-foreground text-right">
                    Empleados
                  </TableHead>
                  <TableHead className="h-10 w-24 px-3 pr-1 text-xs font-medium text-muted-foreground text-right">
                    Acciones
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-border/60">
                {filteredDepartments.map((dept) => (
                  <TableRow
                    key={dept.id}
                    className="border-border/60 hover:bg-muted/40 transition-colors"
                  >
                    <TableCell className="py-2.5 px-3 pl-1 align-middle">
                      <Link
                        href={`/dashboard/company/employees?category=${encodeURIComponent(
                          dept.name
                        )}&from=areas`}
                        className="flex items-center gap-2.5 group min-w-[220px]"
                      >
                        <span
                          aria-hidden="true"
                          className="size-2 rounded-full shrink-0"
                          style={{ backgroundColor: dept.color || "#6366f1" }}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium leading-tight text-foreground group-hover:text-link transition-colors truncate">
                            {dept.name}
                          </p>
                          <p className="text-xs leading-tight text-muted-foreground truncate mt-0.5">
                            {dept.description || "Sin descripción"}
                          </p>
                        </div>
                      </Link>
                    </TableCell>

                    <TableCell className="py-2.5 px-3 align-middle text-right">
                      <span className="text-sm font-medium text-foreground tabular-nums">
                        {dept.employee_count}
                      </span>
                    </TableCell>

                    <TableCell className="py-2.5 px-3 pr-1 align-middle text-right">
                      <div className="flex items-center justify-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Acciones para ${dept.name}`}
                                className="rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
                              >
                                <MoreHorizontal className="size-4" />
                              </Button>
                            }
                          />
                          <DropdownMenuContent
                            align="end"
                            sideOffset={4}
                            className="w-44 rounded-lg p-1"
                          >
                            <DropdownMenuItem
                              onClick={() => handleOpenEdit(dept)}
                              className="gap-2 p-2 rounded-md text-sm cursor-pointer"
                            >
                              <Pencil className="size-4 text-muted-foreground" />
                              <span>Editar área</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setDeletingDept(dept);
                                setIsDeleteOpen(true);
                              }}
                              className="gap-2 p-2 rounded-md text-sm text-destructive focus:bg-destructive/10 focus:text-destructive cursor-pointer"
                            >
                              <Trash2 className="size-4" />
                              <span>Eliminar área</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="py-12 px-4 text-center space-y-3">
            <div className="size-10 rounded-lg bg-muted text-muted-foreground flex items-center justify-center mx-auto">
              <Layers className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-sm font-semibold text-foreground">
                {searchQuery || tabFilter !== "todas"
                  ? "Sin coincidencias"
                  : "No tienes áreas registradas"}
              </h3>
              <p className="text-xs text-muted-foreground">
                {searchQuery
                  ? `No encontramos áreas que coincidan con "${searchQuery}".`
                  : tabFilter !== "todas"
                    ? "No hay áreas en esta categoría."
                    : "Comienza agregando áreas operativas como Operaciones, Ventas o Cocina."}
              </p>
            </div>
            {!searchQuery && tabFilter === "todas" && (
              <div className="pt-1">
                <Button
                  type="button"
                  onClick={() => setIsCreateOpen(true)}
                  size="sm"
                  className="min-h-12 sm:min-h-8 px-4 sm:px-3 rounded-xl sm:rounded-lg"
                >
                  <Plus aria-hidden="true" className="size-4" />
                  <span>Crear mi primera área</span>
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODAL: CREAR ÁREA                                                         */}
      {/* ========================================================================= */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-md p-6">
          <DialogHeader className="space-y-1.5 pb-2 border-b border-border/40">
            <div className="flex items-center gap-2">
              <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Layers className="size-4.5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">
                  Nueva Área o Departamento
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Registra un área interna real de tu empresa.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-4 pt-2">
            {/* Nombre */}
            <div className="space-y-1.5">
              <Label htmlFor="create_name" className="text-xs font-semibold">
                Nombre del Área <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="create_name"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="Ej. Cocina Caliente, Mostrador, Almacén General..."
                required
              />
            </div>

            {/* Jefe de Área */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Jefe de Área (Opcional)
              </Label>
              <Select
                value={createManagerUserId}
                onValueChange={(v) => setCreateManagerUserId(v || "none")}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Sin jefe de área asignado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin jefe asignado (solo RH)</SelectItem>
                  {leaderCandidates.map((cand) => (
                    <SelectItem key={cand.userId} value={cand.userId}>
                      {cand.jobTitle ? `${cand.fullName} · ${cand.jobTitle}` : cand.fullName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Podrá dar Vo.Bo. en permisos y reportar incidencias únicamente de esta área.
              </p>
            </div>

            {/* Paleta de Color con Rueda Cromática */}
            <AreaColorPicker
              color={createColor}
              onChange={setCreateColor}
              label="Color Distintivo del Área"
            />

            {/* Descripción */}
            <div className="space-y-1.5">
              <Label htmlFor="create_desc" className="text-xs font-semibold">
                Descripción Operativa (Opcional)
              </Label>
              <Textarea
                id="create_desc"
                value={createDescription}
                onChange={(e) => setCreateDescription(e.target.value)}
                placeholder="Funciones principales, turnos o alcance de este departamento..."
                className="min-h-[80px] resize-none"
                maxLength={250}
              />
              <span className="text-[10px] text-muted-foreground block text-right">
                {createDescription.length}/250
              </span>
            </div>

            <DialogFooter className="pt-2 border-t border-border/40 gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                disabled={isCreating}
                onClick={() => setIsCreateOpen(false)}
                className="font-semibold text-xs cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isCreating}
                className="font-bold text-xs px-5 cursor-pointer"
              >
                {isCreating ? "Guardando..." : "Guardar Área"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: EDITAR ÁREA                                                        */}
      {/* ========================================================================= */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-md p-6">
          <DialogHeader className="space-y-1.5 pb-2 border-b border-border/40">
            <DialogTitle className="text-lg font-bold">
              Editar Área o Departamento
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Modifica el nombre o la información de esta área. Si cambias el nombre, se actualizará automáticamente en los colaboradores asignados.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUpdateSubmit} className="space-y-4 pt-2">
            {/* Nombre */}
            <div className="space-y-1.5">
              <Label htmlFor="edit_name" className="text-xs font-semibold">
                Nombre del Área <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="edit_name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>

            {/* Jefe de Área */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Jefe de Área (Opcional)
              </Label>
              <Select
                value={editManagerUserId}
                onValueChange={(v) => setEditManagerUserId(v || "none")}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Sin jefe de área asignado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin jefe asignado (solo RH)</SelectItem>
                  {leaderCandidates.map((cand) => (
                    <SelectItem key={cand.userId} value={cand.userId}>
                      {cand.jobTitle ? `${cand.fullName} · ${cand.jobTitle}` : cand.fullName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Al asignar un colaborador activo se habilita su acceso restringido como Jefe de Área.
              </p>
            </div>

            {/* Paleta de Color con Rueda Cromática */}
            <AreaColorPicker
              color={editColor}
              onChange={setEditColor}
              label="Color Distintivo"
            />

            {/* Descripción */}
            <div className="space-y-1.5">
              <Label htmlFor="edit_desc" className="text-xs font-semibold">
                Descripción Operativa
              </Label>
              <Textarea
                id="edit_desc"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="min-h-[80px] resize-none"
                maxLength={250}
              />
            </div>

            <DialogFooter className="pt-2 border-t border-border/40 gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                disabled={isUpdating}
                onClick={() => setIsEditOpen(false)}
                className="font-semibold text-xs cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isUpdating}
                className="font-bold text-xs px-5 cursor-pointer"
              >
                {isUpdating ? "Actualizando..." : "Guardar Cambios"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* ALERT DIALOG: ELIMINAR ÁREA                                              */}
      {/* ========================================================================= */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent className="max-w-md p-6">
          <AlertDialogHeader className="space-y-2">
            <div className="size-10 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertTriangle className="size-5" />
            </div>
            <AlertDialogTitle className="text-lg font-bold">
              ¿Eliminar área &ldquo;{deletingDept?.name}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
              {deletingDept && deletingDept.employee_count > 0 ? (
                <span className="text-rose-600 dark:text-rose-400 font-semibold block">
                  Esta área tiene {deletingDept.employee_count} empleado(s) activo(s) asignado(s). No es posible eliminarla hasta que los colaboradores sean reasignados a otra área.
                </span>
              ) : (
                "Esta acción removerá el departamento de tu catálogo de áreas de forma permanente."
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="pt-3 border-t border-border/40 gap-2">
            <AlertDialogCancel
              disabled={isDeleting}
              className="font-semibold text-xs cursor-pointer"
            >
              Cancelar
            </AlertDialogCancel>
            {deletingDept && deletingDept.employee_count === 0 && (
              <AlertDialogAction
                disabled={isDeleting}
                onClick={handleDeleteConfirm}
                className="font-bold text-xs bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
              >
                {isDeleting ? "Eliminando..." : "Confirmar Eliminación"}
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
