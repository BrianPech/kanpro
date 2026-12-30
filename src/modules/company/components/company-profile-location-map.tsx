"use client";

import * as React from "react";
import type { MapMouseEvent } from "maplibre-gl";
import {
  ArrowLeft,
  Check,
  Loader2,
  MapPin,
  Search,
  X,
} from "lucide-react";
import {
  Map,
  MapControls,
  MapMarker,
  MarkerContent,
  MarkerLabel,
  useMap,
} from "@/components/ui/map";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface NominatimAddress {
  road?: string;
  house_number?: string;
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  state?: string;
  postcode?: string;
}

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: NominatimAddress;
}

export interface CompanyProfileLocationMapProps {
  coordinates: [number, number] | null;
  addressDetails: string;
  cityLabel: string;
  isDirty: boolean;
  isSaving: boolean;
  onSelectCoordinates: (lat: number, lng: number) => void;
  onAddressChange: (value: string) => void;
  onClose: () => void;
}

// Coordenadas por defecto [lat, lng]: Mérida, Yucatán
const DEFAULT_COORDS: [number, number] = [20.9676, -89.6241];

function MapViewportSync({
  coordinates,
  onSelectCoordinates,
}: {
  coordinates: [number, number];
  onSelectCoordinates: (lat: number, lng: number) => void;
}) {
  const { map, isLoaded } = useMap();
  const onSelectRef = React.useRef(onSelectCoordinates);
  const hasCenteredInitiallyRef = React.useRef(false);

  React.useEffect(() => {
    onSelectRef.current = onSelectCoordinates;
  }, [onSelectCoordinates]);

  React.useEffect(() => {
    if (!map) return;
    const handleClick = (e: MapMouseEvent) => {
      onSelectRef.current(e.lngLat.lat, e.lngLat.lng);
    };
    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [map]);

  const [lat, lng] = coordinates;
  React.useEffect(() => {
    if (!map || !isLoaded || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      return;
    }

    if (!hasCenteredInitiallyRef.current) {
      hasCenteredInitiallyRef.current = true;
      map.jumpTo({
        center: [lng, lat],
        zoom: Math.max(map.getZoom(), 15),
      });
      return;
    }

    map.flyTo({
      center: [lng, lat],
      zoom: Math.max(map.getZoom(), 15),
      duration: 500,
    });
  }, [map, isLoaded, lat, lng]);

  return null;
}

export function CompanyProfileLocationMap({
  coordinates,
  addressDetails,
  cityLabel,
  isDirty,
  isSaving,
  onSelectCoordinates,
  onAddressChange,
  onClose,
}: CompanyProfileLocationMapProps) {
  const hasValidCoords =
    coordinates !== null &&
    Number.isFinite(coordinates[0]) &&
    Number.isFinite(coordinates[1]);

  const activeCoords: [number, number] = hasValidCoords
    ? coordinates
    : DEFAULT_COORDS;

  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<NominatimResult[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);

  // Búsqueda con debounce en Nominatim (OpenStreetMap)
  React.useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=mx&accept-language=es&q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as NominatimResult[];
        setSearchResults(data);
      } catch {
        // Ignora abortos o fallos transitorios de red
      } finally {
        setIsSearching(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const handlePickResult = (item: NominatimResult) => {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    onSelectCoordinates(lat, lng);
    setSearchQuery("");
    setSearchResults([]);
  };

  const markerLabel = addressDetails.trim() || cityLabel.trim();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Dirección de la empresa"
      className="fixed inset-0 z-[60] bg-background overflow-hidden"
    >
      {/* Mapa vectorial mapcn a pantalla completa (móvil y PC), sin +/− y con atribución */}
      <Map
        center={[activeCoords[1], activeCoords[0]]}
        zoom={hasValidCoords ? 15 : 13}
        maxZoom={19}
        attributionControl={{ compact: true }}
        className="size-full [&_.maplibregl-ctrl-bottom-right]:bottom-[12.5rem] sm:[&_.maplibregl-ctrl-bottom-right]:bottom-2"
      >
        <MapViewportSync
          coordinates={activeCoords}
          onSelectCoordinates={onSelectCoordinates}
        />

        <MapControls
          position="top-right"
          showZoom={false}
          showCompass
          showLocate
          onLocate={({ latitude, longitude }) =>
            onSelectCoordinates(latitude, longitude)
          }
          className="top-[calc(4.75rem+env(safe-area-inset-top,0px))] sm:top-4 right-3 sm:right-4"
        />

        <MapMarker
          longitude={activeCoords[1]}
          latitude={activeCoords[0]}
          draggable
          onDragEnd={({ lng, lat }) => onSelectCoordinates(lat, lng)}
        >
          <MarkerContent className="cursor-grab active:cursor-grabbing">
            <div className="size-5 rounded-full bg-primary border-2 border-white shadow-lg ring-4 ring-primary/25" />
            {markerLabel && (
              <MarkerLabel position="top">
                <span className="max-w-[220px] truncate rounded-md border border-border bg-card/95 px-2 py-0.5 text-xs font-medium text-foreground shadow-sm">
                  {markerLabel}
                </span>
              </MarkerLabel>
            )}
          </MarkerContent>
        </MapMarker>
      </Map>

      {/* Barra superior flotante: Regresar + Buscador */}
      <div className="pointer-events-none fixed top-0 inset-x-0 z-20 p-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] sm:p-4 sm:right-auto sm:w-[420px]">
        <div className="pointer-events-auto flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onClose}
            aria-label="Regresar a Perfil de empresa"
            className="size-12 shrink-0 rounded-xl border-border bg-card/95 backdrop-blur-md text-foreground shadow-md hover:bg-card cursor-pointer"
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </Button>

          <div className="relative flex-1 min-w-0">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar calle, colonia o ciudad..."
              aria-label="Buscar dirección de la empresa"
              className="h-12 w-full rounded-xl border-border bg-card/95 backdrop-blur-md pl-10 pr-10 text-base sm:text-sm shadow-md"
            />
            {isSearching ? (
              <Loader2
                aria-hidden="true"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 size-4 animate-spin text-muted-foreground"
              />
            ) : (
              searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchResults([]);
                  }}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              )
            )}
          </div>
        </div>

        {searchResults.length > 0 && (
          <ul
            role="listbox"
            aria-label="Resultados de dirección"
            className="pointer-events-auto mt-2 max-h-60 overflow-y-auto rounded-2xl border border-border bg-card/95 backdrop-blur-md p-1.5 shadow-lg divide-y divide-border/50"
          >
            {searchResults.map((item) => (
              <li key={item.place_id}>
                <button
                  type="button"
                  onClick={() => handlePickResult(item)}
                  className="w-full min-h-12 px-3 py-2 flex items-start gap-2.5 text-left rounded-xl active:bg-muted sm:hover:bg-accent transition-colors cursor-pointer"
                >
                  <MapPin
                    aria-hidden="true"
                    className="size-4 text-primary shrink-0 mt-0.5"
                  />
                  <span className="text-sm text-foreground line-clamp-2">
                    {item.display_name}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Panel inferior flotante: Dirección de la empresa + Guardar */}
      <div className="pointer-events-none fixed bottom-0 inset-x-0 z-20 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:p-4 sm:right-auto sm:w-[420px]">
        <div className="pointer-events-auto rounded-2xl border border-border bg-card/95 backdrop-blur-md p-4 shadow-xl space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor="company_map_address_input"
                className="text-sm font-medium text-foreground"
              >
                Dirección de la empresa
              </Label>
              {cityLabel && (
                <span className="text-xs text-muted-foreground truncate">
                  {cityLabel}
                </span>
              )}
            </div>
            <Input
              id="company_map_address_input"
              type="text"
              value={addressDetails}
              onChange={(e) => onAddressChange(e.target.value)}
              placeholder="Toca el mapa o escribe la dirección"
              className="min-h-12 rounded-xl bg-background text-base sm:text-sm"
            />
          </div>

          <Button
            type="submit"
            disabled={isSaving || !isDirty}
            className="min-h-12 w-full rounded-xl cursor-pointer disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
          >
            {isSaving ? (
              <>
                <Loader2 aria-hidden="true" className="size-4 animate-spin shrink-0" />
                <span>Guardando...</span>
              </>
            ) : (
              <>
                <Check aria-hidden="true" className="size-4 shrink-0" />
                <span>Guardar</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
