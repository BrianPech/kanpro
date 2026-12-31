"use client";

import * as React from "react";
import Link from "next/link";
import { LocateFixed } from "lucide-react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Bookmark02Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { ChevronRight, ChevronUp } from "@/components/ui/icons";
import {
  Map as MapcnMap,
  MapMarker,
  MarkerContent,
  useMap,
} from "@/components/ui/map";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { GEO_CONFIG, haversineDistanceKm, type GeoCoordinate } from "@/config/geo";
import { cn } from "@/lib/utils";
import { CompanyPublicProfile } from "@/modules/company/components/company-public-profile";
import type { VacancyItem } from "../services/candidate-dashboard";
import {
  resolveModalityChip,
  VacancyCardFeed,
} from "./candidate-dashboard-view";

const MAP_SELECTED_COMPANY_KEY = "kanpro_map_selected_company";

export const MANUAL_ZONE_OPTIONS: Array<{
  label: string;
  coords: GeoCoordinate;
}> = [
  { label: "Mérida", coords: GEO_CONFIG["Mérida"].coords },
  { label: "Playa del Carmen", coords: GEO_CONFIG["Playa del Carmen"].coords },
  { label: "Cancún", coords: GEO_CONFIG["Cancún"].coords },
  { label: "Tulum", coords: GEO_CONFIG["Tulum"].coords },
  { label: "Valladolid", coords: GEO_CONFIG["Valladolid"].coords },
  { label: "Progreso", coords: GEO_CONFIG["Progreso"].coords },
];

const RADIUS_CHIPS = [2, 5, 10, 20] as const;
const MULTI_VACANCY_SNAP_POINTS = [0.5, 0.9];
const SUMMARY_SNAP_POINTS = [0.55, 0.92];

interface MapCompanyCluster {
  key: string;
  companyName: string;
  companyLogo: string | null;
  city: string;
  lat: number;
  lng: number;
  distanceKm: number;
  vacancies: VacancyItem[];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "EM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatDistanceLabel(km: number): string {
  if (km < 0.1) return "A menos de 100 m";
  if (km < 1) {
    const meters = Math.max(100, Math.round((km * 1000) / 50) * 50);
    return `A ${meters} m`;
  }
  return `A ${km.toFixed(1)} km`;
}

function shortEmploymentLabel(raw?: string | null): string {
  const lower = (raw || "").toLowerCase();
  if (lower.includes("completo")) return "Completo";
  if (lower.includes("medio")) return "Medio tiempo";
  if (lower.includes("hora")) return "Por horas";
  return raw?.trim() || "Completo";
}

function createCircleGeoJSON(center: GeoCoordinate, radiusKm: number) {
  const points = 64;
  const coords: [number, number][] = [];
  const latRad = (center.lat * Math.PI) / 180;
  const kmPerDegLat = 110.574;
  const kmPerDegLng = 111.32 * Math.cos(latRad);

  for (let i = 0; i <= points; i++) {
    const angle = (i / points) * Math.PI * 2;
    const dLat = (radiusKm * Math.sin(angle)) / kmPerDegLat;
    const dLng = (radiusKm * Math.cos(angle)) / kmPerDegLng;
    coords.push([center.lng + dLng, center.lat + dLat]);
  }

  return {
    type: "Feature" as const,
    properties: {},
    geometry: {
      type: "Polygon" as const,
      coordinates: [coords],
    },
  };
}

function MapRadiusOverlay({
  center,
  radiusKm,
  selectedPin,
}: {
  center: GeoCoordinate;
  radiusKm: number;
  selectedPin: { lat: number; lng: number } | null;
}) {
  const { map, isLoaded } = useMap();

  React.useEffect(() => {
    if (!map || !isLoaded) return;

    const sourceId = "kanpro-search-radius";
    const fillLayerId = "kanpro-search-radius-fill";
    const lineLayerId = "kanpro-search-radius-line";
    const geojson = createCircleGeoJSON(center, radiusKm);

    const existing = map.getSource(sourceId);
    if (existing && "setData" in existing) {
      (existing as { setData: (d: unknown) => void }).setData(geojson);
    } else {
      map.addSource(sourceId, {
        type: "geojson",
        data: geojson,
      });
      map.addLayer({
        id: fillLayerId,
        type: "fill",
        source: sourceId,
        paint: {
          "fill-color": "#10b981",
          "fill-opacity": 0.12,
        },
      });
      map.addLayer({
        id: lineLayerId,
        type: "line",
        source: sourceId,
        paint: {
          "line-color": "#059669",
          "line-width": 2,
          "line-opacity": 0.65,
        },
      });
    }

    if (!selectedPin) {
      const latRad = (center.lat * Math.PI) / 180;
      const dLat = radiusKm / 110.574;
      const dLng = radiusKm / (111.32 * Math.cos(latRad));

      map.fitBounds(
        [
          [center.lng - dLng, center.lat - dLat],
          [center.lng + dLng, center.lat + dLat],
        ],
        {
          padding: { top: 130, bottom: 210, left: 28, right: 28 },
          duration: 450,
          maxZoom: 15,
        }
      );
    }
  }, [map, isLoaded, center.lat, center.lng, radiusKm, selectedPin]);

  // Centra el pin seleccionado en la mitad visible superior del mapa
  React.useEffect(() => {
    if (!map || !isLoaded || !selectedPin) return;
    map.easeTo({
      center: [selectedPin.lng, selectedPin.lat],
      padding: { top: 115, bottom: 340, left: 24, right: 24 },
      duration: 380,
    });
  }, [map, isLoaded, selectedPin]);

  return null;
}

export interface CandidateSearchMapProps {
  vacancies: VacancyItem[];
  selectedZone: string;
  onSelectZone: (zone: string) => void;
  isLoading: boolean;
  savedIds: Set<string>;
  onToggleSave: (vacancyId: string) => void;
}

export function CandidateSearchMap({
  vacancies,
  selectedZone,
  onSelectZone,
  isLoading,
  savedIds,
  onToggleSave,
}: CandidateSearchMapProps) {
  const matchedZone =
    MANUAL_ZONE_OPTIONS.find(
      (z) => z.label.toLowerCase() === (selectedZone || "Mérida").toLowerCase()
    ) ?? MANUAL_ZONE_OPTIONS[0];

  const [center, setCenter] = React.useState<GeoCoordinate>(matchedZone.coords);
  const [radiusKm, setRadiusKm] = React.useState<number>(10);
  const [selectedClusterKey, setSelectedClusterKey] = React.useState<
    string | null
  >(null);
  const [isSummaryDrawerOpen, setIsSummaryDrawerOpen] = React.useState(false);
  const [profileCluster, setProfileCluster] =
    React.useState<MapCompanyCluster | null>(null);
  const restoredFromSessionRef = React.useRef(false);

  // Sincroniza el centro cuando el usuario cambia el chip de zona
  React.useEffect(() => {
    const match = MANUAL_ZONE_OPTIONS.find(
      (z) => z.label.toLowerCase() === selectedZone.toLowerCase()
    );
    if (match) {
      setCenter(match.coords);
    }
  }, [selectedZone]);

  // Privacidad: pide permiso solo al abrir el mapa y nunca guarda la ubicación del candidato
  const requestLocation = React.useCallback(() => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCenter({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        // Si lo niegan, se mantiene el chip de zona elegido manualmente
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }, []);

  React.useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  // Agrupa por empresa y separa visualmente empresas que comparten la misma coordenada aproximada
  const clusters = React.useMemo<MapCompanyCluster[]>(() => {
    const byCompany = new Map<string, MapCompanyCluster>();

    for (const vac of vacancies) {
      if (vac.lat == null || vac.lng == null) continue;
      const dist = haversineDistanceKm(center.lat, center.lng, vac.lat, vac.lng);
      if (dist > radiusKm) continue;

      const compKey = vac.companyId || vac.companyName;
      const existing = byCompany.get(compKey);
      if (existing) {
        existing.vacancies.push(vac);
      } else {
        byCompany.set(compKey, {
          key: compKey,
          companyName: vac.companyName,
          companyLogo: vac.companyLogo,
          city: vac.city || selectedZone || "Mérida",
          lat: vac.lat,
          lng: vac.lng,
          distanceKm: dist,
          vacancies: [vac],
        });
      }
    }

    const coordGroups = new Map<string, MapCompanyCluster[]>();
    for (const item of byCompany.values()) {
      const coordKey = `${item.lat.toFixed(4)},${item.lng.toFixed(4)}`;
      const list = coordGroups.get(coordKey) ?? [];
      list.push(item);
      coordGroups.set(coordKey, list);
    }

    const spread: MapCompanyCluster[] = [];
    for (const group of coordGroups.values()) {
      if (group.length === 1) {
        spread.push(group[0]);
      } else {
        const ringOffset = Math.min(0.0045, Math.max(0.0018, radiusKm * 0.0003));
        group.forEach((item, idx) => {
          const angle = (idx / group.length) * Math.PI * 2;
          spread.push({
            ...item,
            lat: item.lat + Math.sin(angle) * ringOffset,
            lng: item.lng + Math.cos(angle) * ringOffset,
          });
        });
      }
    }

    return spread.sort((a, b) => a.distanceKm - b.distanceKm);
  }, [vacancies, center, radiusKm, selectedZone]);

  // Restaurar la hoja abierta si el candidato regresa del detalle de una vacante
  React.useEffect(() => {
    if (restoredFromSessionRef.current || clusters.length === 0) return;
    restoredFromSessionRef.current = true;
    try {
      const savedKey = sessionStorage.getItem(MAP_SELECTED_COMPANY_KEY);
      if (savedKey && clusters.some((c) => c.key === savedKey)) {
        setSelectedClusterKey(savedKey);
      }
    } catch {
      // ignore
    }
  }, [clusters]);

  const handleSelectCluster = (key: string | null) => {
    setSelectedClusterKey(key);
    try {
      if (key) {
        sessionStorage.setItem(MAP_SELECTED_COMPANY_KEY, key);
      } else {
        sessionStorage.removeItem(MAP_SELECTED_COMPANY_KEY);
      }
    } catch {
      // ignore
    }
  };

  const selectedCluster = React.useMemo(
    () => clusters.find((c) => c.key === selectedClusterKey) ?? null,
    [clusters, selectedClusterKey]
  );

  const selectedPin = React.useMemo(
    () =>
      selectedCluster
        ? { lat: selectedCluster.lat, lng: selectedCluster.lng }
        : null,
    [selectedCluster]
  );

  const totalMatchingVacancies = React.useMemo(
    () => clusters.reduce((sum, c) => sum + c.vacancies.length, 0),
    [clusters]
  );

  const hasMultipleSelectedVacancies =
    (selectedCluster?.vacancies.length ?? 0) > 1;

  void onSelectZone;

  return (
    <div className="fixed inset-0 z-20 md:relative md:inset-auto md:z-auto md:h-[72vh] md:min-h-[480px] w-full overflow-hidden md:rounded-2xl md:border md:border-border bg-muted/30 [&_.maplibregl-ctrl-bottom-right]:bottom-[calc(198px+env(safe-area-inset-bottom,0px))] [&_.maplibregl-ctrl-bottom-right]:right-3 md:[&_.maplibregl-ctrl-bottom-right]:bottom-24">
      {/* Mapa a pantalla completa */}
      <MapcnMap
        center={[center.lng, center.lat]}
        zoom={11.5}
        attributionControl={{ compact: true }}
      >
        <MapRadiusOverlay
          center={center}
          radiusKm={radiusKm}
          selectedPin={selectedPin}
        />

        {/* Punto de referencia (azul) en el centro del radio */}
        <MapMarker longitude={center.lng} latitude={center.lat}>
          <MarkerContent>
            <span
              aria-label="Centro de búsqueda"
              className="block size-4 rounded-full border-2 border-white bg-blue-600 shadow-md ring-4 ring-blue-500/25"
            />
          </MarkerContent>
        </MapMarker>

        {/* Pines de empresas con verde de la marca + logo/inicial + número de vacantes */}
        {clusters.map((cluster) => {
          const isSelected = selectedCluster?.key === cluster.key;
          return (
            <MapMarker
              key={cluster.key}
              longitude={cluster.lng}
              latitude={cluster.lat}
            >
              <MarkerContent>
                <button
                  type="button"
                  onClick={() => {
                    setIsSummaryDrawerOpen(false);
                    handleSelectCluster(cluster.key);
                  }}
                  aria-label={`${cluster.companyName}: ${cluster.vacancies.length} vacante(s)`}
                  className="inline-flex min-h-12 min-w-12 items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full"
                >
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 h-8 px-2 rounded-full border-2 border-background bg-primary text-primary-foreground shadow-md transition-transform",
                      isSelected
                        ? "scale-125 ring-4 ring-primary/30"
                        : "active:scale-95"
                    )}
                  >
                    {cluster.companyLogo ? (
                      <img
                        src={cluster.companyLogo}
                        alt=""
                        className="size-4 rounded-full object-cover shrink-0 bg-background"
                      />
                    ) : (
                      <span className="flex size-4 items-center justify-center rounded-full bg-primary-foreground/20 text-[9px] font-bold shrink-0">
                        {getInitials(cluster.companyName)}
                      </span>
                    )}
                    <span className="text-xs font-bold tabular-nums pr-0.5">
                      {cluster.vacancies.length}
                    </span>
                  </span>
                </button>
              </MarkerContent>
            </MapMarker>
          );
        })}
      </MapcnMap>

      {/* Controles inferiores compactos: chips de radio + [◎] + barra de resumen deslizable */}
      <div className="absolute inset-x-4 bottom-[calc(88px+env(safe-area-inset-bottom,0px))] md:bottom-4 z-10 flex flex-col gap-2 pointer-events-none">
        <div className="flex items-center justify-between gap-2">
          <div
            role="radiogroup"
            aria-label="Radio de búsqueda"
            className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar"
          >
            {RADIUS_CHIPS.map((km) => {
              const active = radiusKm === km;
              return (
                <button
                  key={km}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setRadiusKm(km)}
                  className={cn(
                    "shrink-0 min-h-10 px-3 rounded-full text-xs font-semibold shadow-sm backdrop-blur-md transition-colors cursor-pointer tabular-nums",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-card/95 text-foreground active:bg-muted"
                  )}
                >
                  {km} km
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={requestLocation}
            aria-label="Usar mi ubicación actual"
            className="pointer-events-auto inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-md backdrop-blur-md active:bg-muted cursor-pointer"
          >
            <LocateFixed aria-hidden="true" className="size-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            handleSelectCluster(null);
            setIsSummaryDrawerOpen(true);
          }}
          className="pointer-events-auto flex w-full min-h-12 items-center justify-between gap-2 rounded-2xl border border-border bg-card/95 backdrop-blur-md px-4 py-2.5 shadow-lg active:bg-muted transition-colors cursor-pointer"
        >
          <span className="text-sm font-semibold text-foreground tabular-nums truncate">
            {isLoading
              ? "Buscando vacantes..."
              : clusters.length === 0
                ? `Sin empresas en ${radiusKm} km`
                : `${clusters.length} ${clusters.length === 1 ? "empresa" : "empresas"} · ${totalMatchingVacancies} ${totalMatchingVacancies === 1 ? "vacante" : "vacantes"}`}
          </span>
          <ChevronUp
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
        </button>
      </div>

      {/* Bottom sheet de empresa seleccionada: altura ajustada al contenido (1 vacante) o deslizable (varias), overlay suave */}
      <Drawer
        key={hasMultipleSelectedVacancies ? "company-multi" : "company-single"}
        open={selectedCluster !== null}
        onOpenChange={(open) => !open && handleSelectCluster(null)}
        showSwipeHandle
        swipeDirection="down"
        snapPoints={
          hasMultipleSelectedVacancies ? MULTI_VACANCY_SNAP_POINTS : undefined
        }
      >
        <DrawerContent
          overlayClassName="bg-black/15 supports-backdrop-filter:backdrop-blur-none"
          className={cn(
            "[--drawer-inset:0px] rounded-t-3xl rounded-b-none border-x-0 border-b-0 border-t border-border bg-card shadow-2xl",
            hasMultipleSelectedVacancies
              ? "max-h-[90dvh]"
              : "h-auto max-h-[52dvh]"
          )}
        >
          {selectedCluster && (
            <>
              {/* Encabezado alineado a la izquierda junto al logo + ✕ */}
              <DrawerHeader className="px-4 pt-1 pb-3 !text-left">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <Avatar className="size-10 rounded-xl border border-border/60 shrink-0 mt-0.5 after:hidden">
                      {selectedCluster.companyLogo ? (
                        <AvatarImage
                          src={selectedCluster.companyLogo}
                          alt=""
                          className="rounded-xl object-cover"
                        />
                      ) : null}
                      <AvatarFallback className="rounded-xl bg-primary/10 text-primary text-xs font-semibold">
                        {getInitials(selectedCluster.companyName)}
                      </AvatarFallback>
                    </Avatar>

                    <div className="min-w-0 flex-1 flex flex-col gap-0.5 text-left">
                      <DrawerTitle className="text-base font-semibold leading-5 text-foreground truncate">
                        {selectedCluster.companyName}
                      </DrawerTitle>
                      <p className="text-xs leading-4 text-muted-foreground">
                        {formatDistanceLabel(selectedCluster.distanceKm)}
                      </p>
                      <div className="flex items-center gap-2 pt-1 text-xs font-semibold text-primary">
                        <button
                          type="button"
                          onClick={() => setProfileCluster(selectedCluster)}
                          className="hover:underline active:opacity-70 cursor-pointer py-0.5"
                        >
                          Ver perfil
                        </button>
                        <span
                          aria-hidden="true"
                          className="text-muted-foreground"
                        >
                          ·
                        </span>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${selectedCluster.lat},${selectedCluster.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline active:opacity-70 py-0.5"
                        >
                          Cómo llegar
                        </a>
                      </div>
                    </div>
                  </div>

                  <DrawerClose
                    render={
                      <button
                        type="button"
                        aria-label="Cerrar"
                        className="-mr-2 -mt-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-muted cursor-pointer"
                      />
                    }
                  >
                    <HugeiconsIcon
                      icon={Cancel01Icon}
                      size={18}
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                  </DrawerClose>
                </div>
              </DrawerHeader>

              {/* Vacantes de la empresa sin repetir nombre/logo ni dirección, separadas por divisores */}
              <div className="flex-1 overflow-y-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
                <p className="pb-1.5 text-xs font-medium text-muted-foreground tabular-nums">
                  {selectedCluster.vacancies.length}{" "}
                  {selectedCluster.vacancies.length === 1
                    ? "vacante"
                    : "vacantes"}
                </p>

                <div className="divide-y divide-border/70 border-t border-border/70">
                  {selectedCluster.vacancies.map((vac) => {
                    const isSaved = savedIds.has(vac.id);
                    const employmentChip = shortEmploymentLabel(
                      vac.employmentType
                    );
                    const modalityChip = resolveModalityChip(vac);

                    return (
                      <div
                        key={vac.id}
                        className="relative py-3 flex flex-col gap-1.5 active:bg-muted/40 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2 pr-10">
                          <Link
                            href={`/dashboard/candidate/vacancies/${vac.id}`}
                            className="after:absolute after:inset-0 text-[15px] font-semibold leading-5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                          >
                            {vac.title}
                          </Link>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onToggleSave(vac.id);
                          }}
                          aria-pressed={isSaved}
                          aria-label={
                            isSaved
                              ? `Quitar ${vac.title} de guardados`
                              : `Guardar ${vac.title}`
                          }
                          className={cn(
                            "absolute right-0 top-1 z-10 inline-flex size-11 items-center justify-center rounded-xl transition-colors cursor-pointer",
                            isSaved
                              ? "text-primary"
                              : "text-muted-foreground active:bg-muted"
                          )}
                        >
                          <HugeiconsIcon
                            icon={Bookmark02Icon}
                            size={18}
                            strokeWidth={1.85}
                            aria-hidden="true"
                            className={cn(isSaved && "fill-current")}
                          />
                        </button>

                        <p className="text-sm font-semibold leading-5 text-foreground tabular-nums">
                          {vac.formattedSalary}
                        </p>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-muted text-[11px] font-medium text-muted-foreground">
                              {employmentChip}
                            </span>
                            <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-muted text-[11px] font-medium text-muted-foreground">
                              {modalityChip}
                            </span>
                          </div>
                          <ChevronRight
                            aria-hidden="true"
                            className="size-4 shrink-0 text-muted-foreground"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </DrawerContent>
      </Drawer>

      {/* Drawer de resumen: todas las empresas dentro del radio ordenadas por distancia */}
      <Drawer
        open={isSummaryDrawerOpen}
        onOpenChange={setIsSummaryDrawerOpen}
        showSwipeHandle
        swipeDirection="down"
        snapPoints={SUMMARY_SNAP_POINTS}
      >
        <DrawerContent
          overlayClassName="bg-black/20 supports-backdrop-filter:backdrop-blur-none"
          className="[--drawer-inset:0px] max-h-[92dvh] rounded-t-3xl rounded-b-none border-x-0 border-b-0 border-t border-border bg-card"
        >
          <DrawerHeader className="px-4 pt-1 pb-3 !text-left">
            <DrawerTitle className="text-base font-semibold text-foreground tabular-nums">
              {clusters.length}{" "}
              {clusters.length === 1 ? "empresa" : "empresas"} en {radiusKm} km
            </DrawerTitle>
          </DrawerHeader>

          <div className="flex-1 overflow-y-auto px-4 pb-[calc(24px+env(safe-area-inset-bottom,0px))] flex flex-col gap-4">
            {clusters.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Amplía el radio o cambia de zona para ver más vacantes.
              </p>
            ) : (
              clusters.map((cluster) => (
                <section key={cluster.key} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <span className="text-sm font-semibold text-foreground truncate">
                      {cluster.companyName}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                      {formatDistanceLabel(cluster.distanceKm)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {cluster.vacancies.map((vacancy) => (
                      <VacancyCardFeed
                        key={vacancy.id}
                        vacancy={vacancy}
                        isSaved={savedIds.has(vacancy.id)}
                        onToggleSave={onToggleSave}
                      />
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Sheet de perfil público al tocar "Ver perfil" */}
      <Sheet
        open={profileCluster !== null}
        onOpenChange={(open) => !open && setProfileCluster(null)}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="z-[70] max-h-[88dvh] overflow-y-auto rounded-t-3xl px-4 pt-3 pb-[calc(24px+env(safe-area-inset-bottom,0px))]"
        >
          {profileCluster && (
            <>
              <div className="flex items-center justify-between gap-2 pb-2">
                <SheetTitle className="text-base font-semibold text-foreground truncate">
                  {profileCluster.companyName}
                </SheetTitle>
                <SheetClose
                  render={
                    <button
                      type="button"
                      aria-label="Cerrar perfil"
                      className="-mr-2 inline-flex size-12 items-center justify-center rounded-full text-foreground active:bg-muted cursor-pointer"
                    />
                  }
                >
                  <HugeiconsIcon
                    icon={Cancel01Icon}
                    size={20}
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                </SheetClose>
              </div>
              <CompanyPublicProfile
                companyName={profileCluster.companyName}
                logoUrl={profileCluster.companyLogo}
                city={profileCluster.city}
                latitude={profileCluster.lat}
                longitude={profileCluster.lng}
                vacancies={profileCluster.vacancies.map((v) => ({
                  id: v.id,
                  title: v.title,
                  salaryMin: v.salary_min,
                  salaryMax: v.salary_max,
                  paymentFrequency: v.paymentFrequency,
                  location: v.location,
                }))}
                vacancyHrefPrefix="/dashboard/candidate/vacancies"
                isPreview={false}
              />
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
