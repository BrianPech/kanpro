"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Cancel01Icon,
  Clock01Icon,
  FilterHorizontalIcon,
  Location01Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { ChevronDown, ChevronLeft } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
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
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { VacancyItem } from "../services/candidate-dashboard";
import { searchCandidateVacanciesAction } from "../actions/vacancies-feed";
import { toggleSavedVacancyAction } from "../actions/saved-vacancies";
import {
  VacancyCardFeed,
  VacancyCardFeedSkeleton,
} from "./candidate-dashboard-view";
import {
  CandidateSearchMap,
  MANUAL_ZONE_OPTIONS,
} from "./candidate-search-map";

const RECENT_SEARCHES_KEY = "kanpro_candidate_recent_searches";
const SCROLL_STORAGE_KEY = "kanpro_candidate_search_scroll_y";

const QUICK_CATEGORIES = [
  { label: "Hotelería", value: "Hotelería y Turismo" },
  { label: "Alimentos", value: "Alimentos y Bebidas" },
  { label: "Ventas", value: "Ventas y Comercio" },
  { label: "Limpieza", value: "Mantenimiento y Limpieza" },
  { label: "Atención", value: "Atención al Cliente" },
  { label: "Administración", value: "Administración y Operaciones" },
] as const;

const LOCATION_OPTIONS = [
  { label: "Todas las ubicaciones", value: "" },
  { label: "Mérida", value: "Mérida" },
  { label: "Playa del Carmen", value: "Playa del Carmen" },
  { label: "Cancún", value: "Cancún" },
  { label: "Tulum", value: "Tulum" },
  { label: "Valladolid", value: "Valladolid" },
  { label: "Progreso", value: "Progreso" },
] as const;

const SALARY_OPTIONS = [
  { label: "Cualquiera", value: 0 },
  { label: "$8,000+", value: 8000 },
  { label: "$12,000+", value: 12000 },
  { label: "$16,000+", value: 16000 },
  { label: "$20,000+", value: 20000 },
] as const;

const EMPLOYMENT_OPTIONS = [
  { label: "Todas", value: "" },
  { label: "Completo", value: "Tiempo Completo" },
  { label: "Medio tiempo", value: "Medio Tiempo" },
  { label: "Por horas", value: "Por Horas" },
] as const;

const SHIFT_OPTIONS = [
  { label: "Cualquiera", value: "" },
  { label: "Matutino", value: "Matutino" },
  { label: "Vespertino", value: "Vespertino" },
  { label: "Nocturno", value: "Nocturno" },
  { label: "Mixto", value: "Mixto" },
  { label: "Rotativo", value: "Rotativo" },
] as const;

export interface CandidateSearchInitialState {
  q: string;
  location: string;
  category: string;
  minMonthlySalary: number;
  employmentType: string;
  shiftSchedule: string;
  sort: "recent" | "salary_desc";
  view: "list" | "map";
}

interface CandidateSearchViewProps {
  defaultCity: string;
  initialState: CandidateSearchInitialState;
  initialResults: VacancyItem[];
  initialTotal: number;
  initialSavedIds: string[];
}

export function CandidateSearchView({
  defaultCity,
  initialState,
  initialResults,
  initialTotal,
  initialSavedIds,
}: CandidateSearchViewProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState(initialState.q);
  const [location, setLocation] = React.useState(initialState.location);
  const [category, setCategory] = React.useState(initialState.category);
  const [minMonthlySalary, setMinMonthlySalary] = React.useState(
    initialState.minMonthlySalary
  );
  const [employmentType, setEmploymentType] = React.useState(
    initialState.employmentType
  );
  const [shiftSchedule, setShiftSchedule] = React.useState(
    initialState.shiftSchedule
  );
  const [sort, setSort] = React.useState<"recent" | "salary_desc">(
    initialState.sort
  );
  const [viewMode, setViewMode] = React.useState<"list" | "map">(
    initialState.view
  );
  const [mapZone, setMapZone] = React.useState<string>(
    initialState.location || defaultCity || "Mérida"
  );

  // Borrador del sheet de filtros (se aplica al tocar "Ver resultados")
  const [isFiltersOpen, setIsFiltersOpen] = React.useState(false);
  const [draftLocation, setDraftLocation] = React.useState(location);
  const [draftCategory, setDraftCategory] = React.useState(category);
  const [draftSalary, setDraftSalary] = React.useState(minMonthlySalary);
  const [draftEmployment, setDraftEmployment] = React.useState(employmentType);
  const [draftShift, setDraftShift] = React.useState(shiftSchedule);

  const [results, setResults] = React.useState<VacancyItem[]>(initialResults);
  const [totalCount, setTotalCount] = React.useState<number>(initialTotal);
  const [isLoading, setIsLoading] = React.useState(false);
  const [recentSearches, setRecentSearches] = React.useState<string[]>([]);
  const [savedIds, setSavedIds] = React.useState<Set<string>>(
    () => new Set(initialSavedIds)
  );
  const [, startSaveTransition] = React.useTransition();
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const isFirstRenderRef = React.useRef(true);
  const requestSeqRef = React.useRef(0);

  const hasActiveSearch =
    query.trim().length > 0 ||
    location.trim().length > 0 ||
    category.trim().length > 0 ||
    minMonthlySalary > 0 ||
    employmentType.trim().length > 0 ||
    shiftSchedule.trim().length > 0;

  const activeFiltersCount =
    (location ? 1 : 0) +
    (category ? 1 : 0) +
    (minMonthlySalary > 0 ? 1 : 0) +
    (employmentType ? 1 : 0) +
    (shiftSchedule ? 1 : 0);

  // Cargar búsquedas recientes y restaurar posición de scroll al volver del detalle
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setRecentSearches(
            parsed.filter((s): s is string => typeof s === "string").slice(0, 5)
          );
        }
      }
    } catch {
      // ignore storage errors
    }

    try {
      const savedScroll = sessionStorage.getItem(SCROLL_STORAGE_KEY);
      if (savedScroll) {
        const y = Number(savedScroll);
        const viewport = document.querySelector<HTMLElement>(
          '[data-slot="scroll-area-viewport"]'
        );
        if (viewport && Number.isFinite(y) && y > 0) {
          requestAnimationFrame(() => {
            viewport.scrollTop = y;
          });
        }
        sessionStorage.removeItem(SCROLL_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  // Guardar posición de scroll al salir hacia el detalle
  React.useEffect(() => {
    const viewport = document.querySelector<HTMLElement>(
      '[data-slot="scroll-area-viewport"]'
    );
    if (!viewport) return;
    const handleScroll = () => {
      try {
        sessionStorage.setItem(
          SCROLL_STORAGE_KEY,
          String(Math.round(viewport.scrollTop))
        );
      } catch {
        // ignore
      }
    };
    viewport.addEventListener("scroll", handleScroll, { passive: true });
    return () => viewport.removeEventListener("scroll", handleScroll);
  }, []);

  const persistRecentSearch = React.useCallback((term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [
        clean,
        ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 5);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const removeRecentSearch = (term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Sincronizar filtros en URL + búsqueda en BD con debounce de 300ms
  React.useEffect(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (location) params.set("location", location);
    if (category) params.set("category", category);
    if (minMonthlySalary > 0) params.set("minSalary", String(minMonthlySalary));
    if (employmentType) params.set("employmentType", employmentType);
    if (shiftSchedule) params.set("shiftSchedule", shiftSchedule);
    if (sort !== "recent") params.set("sort", sort);
    if (viewMode === "map") params.set("view", "map");

    const qs = params.toString();
    router.replace(
      qs
        ? `/dashboard/candidate/discovery?${qs}`
        : "/dashboard/candidate/discovery",
      { scroll: false }
    );

    const shouldFetch = hasActiveSearch || viewMode === "map";
    if (!shouldFetch) {
      setResults([]);
      setTotalCount(0);
      setIsLoading(false);
      isFirstRenderRef.current = false;
      return;
    }

    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      if (initialResults.length > 0 || viewMode !== "map") {
        return;
      }
    }

    const seq = ++requestSeqRef.current;
    setIsLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchCandidateVacanciesAction({
          q: query.trim() || undefined,
          location: location || undefined,
          category: category || undefined,
          minMonthlySalary: minMonthlySalary > 0 ? minMonthlySalary : undefined,
          employmentType: employmentType || undefined,
          shiftSchedule: shiftSchedule || undefined,
          sort,
        });
        if (seq !== requestSeqRef.current) return;
        if (res.success) {
          setResults(res.data.items);
          setTotalCount(res.data.totalCount);
          if (query.trim().length >= 2) {
            persistRecentSearch(query.trim());
          }
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [
    query,
    location,
    category,
    minMonthlySalary,
    employmentType,
    shiftSchedule,
    sort,
    viewMode,
    hasActiveSearch,
    initialResults.length,
    router,
    persistRecentSearch,
  ]);

  const openFiltersSheet = () => {
    setDraftLocation(location);
    setDraftCategory(category);
    setDraftSalary(minMonthlySalary);
    setDraftEmployment(employmentType);
    setDraftShift(shiftSchedule);
    setIsFiltersOpen(true);
  };

  const handleApplyFilters = () => {
    setLocation(draftLocation);
    setCategory(draftCategory);
    setMinMonthlySalary(draftSalary);
    setEmploymentType(draftEmployment);
    setShiftSchedule(draftShift);
    setIsFiltersOpen(false);
  };

  const handleClearAll = () => {
    setQuery("");
    setLocation("");
    setCategory("");
    setMinMonthlySalary(0);
    setEmploymentType("");
    setShiftSchedule("");
    setSort("recent");
    setDraftLocation("");
    setDraftCategory("");
    setDraftSalary(0);
    setDraftEmployment("");
    setDraftShift("");
  };

  const handleToggleSave = (vacancyId: string) => {
    const wasSaved = savedIds.has(vacancyId);
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (wasSaved) next.delete(vacancyId);
      else next.add(vacancyId);
      return next;
    });

    startSaveTransition(async () => {
      const result = await toggleSavedVacancyAction({ vacancyId });
      if (!result.success) {
        setSavedIds((prev) => {
          const rollback = new Set(prev);
          if (wasSaved) rollback.add(vacancyId);
          else rollback.delete(vacancyId);
          return rollback;
        });
        toast.error("No se pudo actualizar", { description: result.error });
        return;
      }
      toast.success(
        result.data.saved ? "Vacante guardada" : "Quitada de guardados"
      );
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col gap-4 pb-6">
      {/* Barra superior de búsqueda: flotante sobre el mapa en modo Mapa, sticky en modo Lista */}
      <div
        className={cn(
          "flex flex-col gap-2.5",
          viewMode === "map"
            ? "fixed top-0 inset-x-0 z-30 px-4 pt-[calc(10px+env(safe-area-inset-top,0px))] pb-3 bg-gradient-to-b from-background/95 via-background/75 to-transparent pointer-events-none md:static md:px-0 md:pt-0 md:pb-0 md:bg-none md:pointer-events-auto"
            : "sticky top-0 z-20 -mx-4 -mt-3 px-4 pt-3 pb-2 bg-background/95 backdrop-blur-md md:static md:mx-0 md:mt-0 md:p-0 md:bg-transparent"
        )}
      >
        <div className="flex items-center gap-2 pointer-events-auto">
          {hasActiveSearch && viewMode === "list" && (
            <button
              type="button"
              onClick={handleClearAll}
              aria-label="Limpiar búsqueda"
              className="-ml-2 inline-flex size-12 shrink-0 items-center justify-center rounded-full text-foreground active:bg-muted cursor-pointer"
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
            </button>
          )}

          <div className="relative flex-1 min-w-0">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            >
              <HugeiconsIcon
                icon={Search01Icon}
                size={18}
                strokeWidth={1.85}
              />
            </span>
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Puesto o empresa"
              aria-label="Buscar por puesto o empresa"
              className="h-12 w-full rounded-xl border border-input bg-card pl-10 pr-11 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Borrar texto"
                className="absolute right-0 top-1/2 -translate-y-1/2 inline-flex size-12 items-center justify-center text-muted-foreground active:text-foreground cursor-pointer"
              >
                <HugeiconsIcon
                  icon={Cancel01Icon}
                  size={18}
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={openFiltersSheet}
            aria-label="Filtros de búsqueda"
            className={cn(
              "relative inline-flex size-12 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer",
              activeFiltersCount > 0
                ? "border-primary bg-primary/10 text-primary"
                : "border-input bg-card text-foreground active:bg-muted"
            )}
          >
            <HugeiconsIcon
              icon={FilterHorizontalIcon}
              size={20}
              strokeWidth={1.85}
              aria-hidden="true"
            />
            {activeFiltersCount > 0 && (
              <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground tabular-nums">
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>

        {/* Fila 2: Selector Lista | Mapa compacto + chip de zona en modo Mapa */}
        <div className="pointer-events-auto flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Modo de visualización de resultados"
            className={cn(
              "grid grid-cols-2 gap-0.5 rounded-full border border-border bg-card/95 backdrop-blur-md p-0.5 shadow-xs md:shadow-none",
              viewMode === "map" ? "w-44 shrink-0" : "w-full"
            )}
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "list"}
              onClick={() => setViewMode("list")}
              className={cn(
                "inline-flex min-h-9 cursor-pointer items-center justify-center rounded-full px-3 text-xs font-semibold transition-colors",
                viewMode === "list"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Lista
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "map"}
              onClick={() => setViewMode("map")}
              className={cn(
                "inline-flex min-h-9 cursor-pointer items-center justify-center rounded-full px-3 text-xs font-semibold transition-colors",
                viewMode === "map"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Mapa
            </button>
          </div>

          {viewMode === "map" && (
            <Select
              value={location || mapZone}
              onValueChange={(val) => {
                if (!val) return;
                setMapZone(val);
              }}
            >
              <SelectTrigger
                aria-label="Elegir zona del mapa"
                className="h-10 data-[size=default]:h-10 w-auto max-w-[165px] rounded-full border border-border bg-card/95 backdrop-blur-md px-3 gap-1.5 text-xs font-semibold text-foreground shadow-xs cursor-pointer"
              >
                <HugeiconsIcon
                  icon={Location01Icon}
                  size={14}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="text-primary shrink-0"
                />
                <SelectValue>{location || mapZone}</SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                {MANUAL_ZONE_OPTIONS.map((z) => (
                  <SelectItem
                    key={z.label}
                    value={z.label}
                    className="text-sm cursor-pointer"
                  >
                    {z.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* ==================== VISTA MAPA ==================== */}
      {viewMode === "map" ? (
        <CandidateSearchMap
          vacancies={results}
          selectedZone={location || mapZone}
          onSelectZone={setMapZone}
          isLoading={isLoading}
          savedIds={savedIds}
          onToggleSave={handleToggleSave}
        />
      ) : !hasActiveSearch ? (
        <div className="flex flex-col gap-5">
          {/* Selector rápido de ubicación */}
          <button
            type="button"
            onClick={openFiltersSheet}
            className="self-start inline-flex min-h-11 items-center gap-1.5 rounded-full px-1 text-sm font-medium text-foreground active:bg-muted cursor-pointer"
          >
            <HugeiconsIcon
              icon={Location01Icon}
              size={16}
              strokeWidth={1.85}
              aria-hidden="true"
              className="text-primary shrink-0"
            />
            <span>{defaultCity || "Todas las ubicaciones"}</span>
            <ChevronDown
              aria-hidden="true"
              className="size-4 text-muted-foreground"
            />
          </button>

          {/* Búsquedas recientes */}
          {recentSearches.length > 0 && (
            <section className="flex flex-col gap-1">
              <h2 className="text-xs font-semibold text-muted-foreground px-1">
                Búsquedas recientes
              </h2>
              <div className="flex flex-col divide-y divide-border/50">
                {recentSearches.map((term) => (
                  <div
                    key={term}
                    className="flex items-center justify-between gap-2 min-h-12"
                  >
                    <button
                      type="button"
                      onClick={() => setQuery(term)}
                      className="flex flex-1 min-h-12 items-center gap-3 px-1 text-left text-sm text-foreground active:bg-muted rounded-lg cursor-pointer min-w-0"
                    >
                      <HugeiconsIcon
                        icon={Clock01Icon}
                        size={16}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className="text-muted-foreground shrink-0"
                      />
                      <span className="truncate">{term}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRecentSearch(term)}
                      aria-label={`Quitar ${term}`}
                      className="inline-flex size-12 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-muted cursor-pointer"
                    >
                      <HugeiconsIcon
                        icon={Cancel01Icon}
                        size={16}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Categorías rápidas */}
          <section className="flex flex-col gap-2.5">
            <h2 className="text-xs font-semibold text-muted-foreground px-1">
              Categorías
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {QUICK_CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  className="min-h-[52px] rounded-2xl border border-border bg-card px-4 py-3 text-left text-sm font-semibold text-foreground active:bg-muted transition-colors cursor-pointer"
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : (
        /* ==================== ESTADO 2: CON RESULTADOS ==================== */
        <div className="flex flex-col gap-3">
          {/* Chips resumen que abren el panel de filtros */}
          <div className="-mx-4 px-4 md:mx-0 md:px-0 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={openFiltersSheet}
              className={cn(
                "shrink-0 min-h-10 px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-colors",
                location
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-card text-foreground active:bg-muted"
              )}
            >
              {location || "Ubicación"}
            </button>
            <button
              type="button"
              onClick={openFiltersSheet}
              className={cn(
                "shrink-0 min-h-10 px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-colors",
                minMonthlySalary > 0
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-card text-foreground active:bg-muted"
              )}
            >
              {minMonthlySalary > 0
                ? `$${minMonthlySalary.toLocaleString("es-MX")}+ /mes`
                : "Sueldo"}
            </button>
            <button
              type="button"
              onClick={openFiltersSheet}
              className={cn(
                "shrink-0 min-h-10 px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-colors",
                employmentType
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-card text-foreground active:bg-muted"
              )}
            >
              {employmentType
                ? EMPLOYMENT_OPTIONS.find((e) => e.value === employmentType)
                    ?.label || employmentType
                : "Jornada"}
            </button>
            {category && (
              <button
                type="button"
                onClick={openFiltersSheet}
                className="shrink-0 min-h-10 px-3.5 rounded-full text-xs font-semibold bg-primary text-primary-foreground cursor-pointer"
              >
                {QUICK_CATEGORIES.find((c) => c.value === category)?.label ||
                  category}
              </button>
            )}
          </div>

          {/* Conteo + orden */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {isLoading
                ? "Buscando..."
                : `${totalCount} ${totalCount === 1 ? "resultado" : "resultados"}`}
            </span>

            <Select
              value={sort}
              onValueChange={(val) =>
                setSort(val === "salary_desc" ? "salary_desc" : "recent")
              }
            >
              <SelectTrigger
                aria-label="Ordenar resultados"
                className="h-10 data-[size=default]:h-10 w-auto border-0 shadow-none bg-transparent px-1.5 gap-1 text-xs font-semibold text-foreground focus-visible:ring-0 cursor-pointer"
              >
                <SelectValue>
                  {sort === "salary_desc" ? "Mayor sueldo" : "Recientes"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="recent" className="text-sm cursor-pointer">
                  Recientes
                </SelectItem>
                <SelectItem
                  value="salary_desc"
                  className="text-sm cursor-pointer"
                >
                  Mayor sueldo
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Lista de resultados (reutiliza exactamente la tarjeta del feed) */}
          {isLoading ? (
            <div aria-busy="true" className="flex flex-col gap-2.5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <VacancyCardFeedSkeleton key={idx} />
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <HugeiconsIcon
                icon={Search01Icon}
                size={32}
                strokeWidth={1.6}
                aria-hidden="true"
                className="text-muted-foreground/70"
              />
              <p className="text-base font-semibold text-foreground">
                No encontramos vacantes
              </p>
              <p className="max-w-[280px] text-sm text-muted-foreground">
                Prueba con otra palabra o ajusta los filtros activos.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={handleClearAll}
                className="mt-1 h-12 px-5 rounded-xl text-sm font-semibold cursor-pointer"
              >
                Quitar filtros
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 w-full">
              {results.map((vacancy) => (
                <VacancyCardFeed
                  key={vacancy.id}
                  vacancy={vacancy}
                  isSaved={savedIds.has(vacancy.id)}
                  onToggleSave={handleToggleSave}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Panel inferior de filtros (⚙) */}
      <Sheet open={isFiltersOpen} onOpenChange={setIsFiltersOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="rounded-t-3xl max-h-[85dvh] flex flex-col px-5 pt-3 pb-[calc(16px+env(safe-area-inset-bottom,0px))]"
        >
          <div
            aria-hidden="true"
            className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/30 shrink-0"
          />
          <SheetHeader className="text-left px-0 pb-3 shrink-0">
            <SheetTitle className="text-base font-semibold text-foreground">
              Filtros
            </SheetTitle>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto flex flex-col gap-5 pb-4">
            {/* Ubicación */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-muted-foreground">
                Ubicación
              </span>
              <Select
                value={draftLocation || "__all__"}
                onValueChange={(val) =>
                  setDraftLocation(val === "__all__" ? "" : val || "")
                }
              >
                <SelectTrigger className="h-12 data-[size=default]:h-12 w-full rounded-xl border-input bg-card px-3.5 text-sm">
                  <SelectValue placeholder="Todas las ubicaciones">
                    {draftLocation || "Todas las ubicaciones"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {LOCATION_OPTIONS.map((opt) => (
                    <SelectItem
                      key={opt.value || "__all__"}
                      value={opt.value || "__all__"}
                      className="text-sm cursor-pointer"
                    >
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Categoría */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-muted-foreground">
                Categoría
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setDraftCategory("")}
                  className={cn(
                    "min-h-10 px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-colors",
                    !draftCategory
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-card text-foreground"
                  )}
                >
                  Todas
                </button>
                {QUICK_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setDraftCategory(cat.value)}
                    className={cn(
                      "min-h-10 px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-colors",
                      draftCategory === cat.value
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-card text-foreground"
                    )}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sueldo mensual equivalente */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-muted-foreground">
                Sueldo mensual equivalente
              </span>
              <div className="flex flex-wrap gap-2">
                {SALARY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDraftSalary(opt.value)}
                    className={cn(
                      "min-h-10 px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-colors",
                      draftSalary === opt.value
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-card text-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Jornada */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-muted-foreground">
                Jornada
              </span>
              <div className="flex flex-wrap gap-2">
                {EMPLOYMENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value || "all"}
                    type="button"
                    onClick={() => setDraftEmployment(opt.value)}
                    className={cn(
                      "min-h-10 px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-colors",
                      draftEmployment === opt.value
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-card text-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Turno */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-muted-foreground">
                Turno
              </span>
              <div className="flex flex-wrap gap-2">
                {SHIFT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value || "any"}
                    type="button"
                    onClick={() => setDraftShift(opt.value)}
                    className={cn(
                      "min-h-10 px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-colors",
                      draftShift === opt.value
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-card text-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 border-t border-border/60 pt-3 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDraftLocation("");
                setDraftCategory("");
                setDraftSalary(0);
                setDraftEmployment("");
                setDraftShift("");
              }}
              className="h-12 rounded-xl text-sm font-semibold cursor-pointer"
            >
              Limpiar
            </Button>
            <Button
              type="button"
              onClick={handleApplyFilters}
              className="h-12 rounded-xl text-sm font-semibold cursor-pointer"
            >
              Ver resultados
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
