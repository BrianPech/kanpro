"use client";

import * as React from "react";
import { LocateFixed } from "lucide-react";
import { ChevronUp } from "@/components/ui/icons";
import {
  Map as MapcnMap,
  MapMarker,
  MarkerContent,
  useMap,
} from "@/components/ui/map";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { GEO_CONFIG, haversineDistanceKm, type GeoCoordinate } from "@/config/geo";
import { cn } from "@/lib/utils";
import type { VacancyItem } from "../services/candidate-dashboard";
import { VacancyCardFeed } from "./candidate-dashboard-view";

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

interface MapCompanyCluster {
  key: string;
  companyName: string;
  companyLogo: string | null;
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
}: {
  center: GeoCoordinate;
  radiusKm: number;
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

    // Ajustar el zoom exactamente al radio visible entre los controles superior e inferior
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
  }, [map, isLoaded, center.lat, center.lng, radiusKm]);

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
  const [selectedCluster, setSelectedCluster] =
    React.useState<MapCompanyCluster | null>(null);
  const [isSummaryDrawerOpen, setIsSummaryDrawerOpen] = React.useState(false);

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
          lat: vac.lat,
          lng: vac.lng,
          distanceKm: dist,
          vacancies: [vac],
        });
      }
    }

    // Evita que dos empresas con la misma coordenada aproximada queden superpuestas en un solo pin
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
  }, [vacancies, center, radiusKm]);

  const totalMatchingVacancies = React.useMemo(
    () => clusters.reduce((sum, c) => sum + c.vacancies.length, 0),
    [clusters]
  );

  // Al cambiar zona manualmente desde el chip, limpiar selección previa
  React.useEffect(() => {
    setSelectedCluster(null);
  }, [selectedZone, radiusKm]);

  // Evita linter warning si onSelectZone se reserva para uso futuro
  void onSelectZone;

  return (
    <div className="fixed inset-0 z-20 md:relative md:inset-auto md:z-auto md:h-[72vh] md:min-h-[480px] w-full overflow-hidden md:rounded-2xl md:border md:border-border bg-muted/30 [&_.maplibregl-ctrl-bottom-right]:bottom-[calc(198px+env(safe-area-inset-bottom,0px))] [&_.maplibregl-ctrl-bottom-right]:right-3 md:[&_.maplibregl-ctrl-bottom-right]:bottom-24">
      {/* Mapa a pantalla completa */}
      <MapcnMap
        center={[center.lng, center.lat]}
        zoom={11.5}
        attributionControl={{ compact: true }}
      >
        <MapRadiusOverlay center={center} radiusKm={radiusKm} />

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
                    setSelectedCluster(cluster);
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
          {/* Chips de radio */}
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

          {/* Botón recentrar en ubicación actual */}
          <button
            type="button"
            onClick={requestLocation}
            aria-label="Usar mi ubicación actual"
            className="pointer-events-auto inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-md backdrop-blur-md active:bg-muted cursor-pointer"
          >
            <LocateFixed aria-hidden="true" className="size-4" />
          </button>
        </div>

        {/* Barra de resumen tocable que abre el drawer con empresas ordenadas por distancia */}
        <button
          type="button"
          onClick={() => {
            setSelectedCluster(null);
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

      {/* Drawer de una empresa seleccionada desde pin */}
      <Drawer
        open={selectedCluster !== null}
        onOpenChange={(open) => !open && setSelectedCluster(null)}
        showSwipeHandle
        swipeDirection="down"
        snapPoints={[0.5, 0.92]}
      >
        <DrawerContent className="[--drawer-inset:0px] max-h-[92dvh] rounded-t-3xl rounded-b-none border-x-0 border-b-0 border-t border-border bg-card">
          {selectedCluster && (
            <>
              <DrawerHeader className="px-4 pt-1 pb-3 text-left">
                <div className="flex items-center gap-3">
                  <Avatar className="size-10 rounded-xl border border-border/60 shrink-0 after:hidden">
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
                  <div className="min-w-0 flex-1">
                    <DrawerTitle className="text-base font-semibold text-foreground truncate">
                      {selectedCluster.companyName}
                    </DrawerTitle>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      A {selectedCluster.distanceKm.toFixed(1)} km ·{" "}
                      {selectedCluster.vacancies.length}{" "}
                      {selectedCluster.vacancies.length === 1
                        ? "vacante"
                        : "vacantes"}
                    </p>
                  </div>
                </div>
              </DrawerHeader>

              <div className="flex-1 overflow-y-auto px-4 pb-[calc(24px+env(safe-area-inset-bottom,0px))] flex flex-col gap-2.5">
                {selectedCluster.vacancies.map((vacancy) => (
                  <VacancyCardFeed
                    key={vacancy.id}
                    vacancy={vacancy}
                    isSaved={savedIds.has(vacancy.id)}
                    onToggleSave={onToggleSave}
                  />
                ))}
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
        snapPoints={[0.55, 0.92]}
      >
        <DrawerContent className="[--drawer-inset:0px] max-h-[92dvh] rounded-t-3xl rounded-b-none border-x-0 border-b-0 border-t border-border bg-card">
          <DrawerHeader className="px-4 pt-1 pb-3 text-left">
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
                      A {cluster.distanceKm.toFixed(1)} km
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
    </div>
  );
}
