"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MapMouseEvent } from "maplibre-gl";
import {
  ArrowLeft,
  Check,
  Loader2,
  MapPin,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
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
import { updateCompanyAccountAction } from "../actions/account";
import type { CompanyUserAccount } from "../services/company-account.service";

interface CompanyAccountLocationPickerProps {
  initialAccount: CompanyUserAccount;
}

interface NominatimAddress {
  road?: string;
  house_number?: string;
  suburb?: string;
  neighbourhood?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  state?: string;
}

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: NominatimAddress;
}

// Coordenadas por defecto [lat, lng]: Mérida, Yucatán
const DEFAULT_COORDS: [number, number] = [20.9676, -89.6241];

function formatLocationLabel(
  address: NominatimAddress | undefined,
  fallbackDisplay: string
): string {
  const street = [address?.road, address?.house_number].filter(Boolean).join(" ");
  const neighbourhood = address?.suburb || address?.neighbourhood;
  const locality =
    address?.city ||
    address?.town ||
    address?.village ||
    address?.municipality;
  const state = address?.state;

  const parts = Array.from(
    new Set([street, neighbourhood, locality, state].filter(Boolean))
  );
  const formatted = parts.join(", ");
  const raw = formatted || fallbackDisplay.split(",").slice(0, 3).join(",").trim();
  return raw.slice(0, 120);
}

function MapInteractionSync({
  coordinates,
  onSelectCoordinates,
}: {
  coordinates: [number, number];
  onSelectCoordinates: (lat: number, lng: number) => void;
}) {
  const { map, isLoaded } = useMap();
  const onSelectRef = React.useRef(onSelectCoordinates);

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
  const hasCenteredInitiallyRef = React.useRef(false);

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

export function CompanyAccountLocationPicker({
  initialAccount,
}: CompanyAccountLocationPickerProps) {
  const router = useRouter();
  const hasSavedCoords =
    initialAccount.location_lat !== null &&
    initialAccount.location_lng !== null &&
    Number.isFinite(initialAccount.location_lat) &&
    Number.isFinite(initialAccount.location_lng);

  const initialCoords: [number, number] = hasSavedCoords
    ? [initialAccount.location_lat as number, initialAccount.location_lng as number]
    : DEFAULT_COORDS;

  const [coordinates, setCoordinates] = React.useState<[number, number]>(initialCoords);
  const [locationText, setLocationText] = React.useState(initialAccount.location);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<NominatimResult[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);
  const [isResolvingAddress, setIsResolvingAddress] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const reverseAbortRef = React.useRef<AbortController | null>(null);

  const reverseGeocode = React.useCallback(async (lat: number, lng: number) => {
    reverseAbortRef.current?.abort();
    const controller = new AbortController();
    reverseAbortRef.current = controller;
    setIsResolvingAddress(true);

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=es`,
        { signal: controller.signal }
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        display_name?: string;
        address?: NominatimAddress;
      };
      const label = formatLocationLabel(data.address, data.display_name || "");
      if (label) {
        setLocationText(label);
      }
    } catch {
      // Mantiene el texto actual si se aborta o falla la red
    } finally {
      setIsResolvingAddress(false);
    }
  }, []);

  // Si no hay coordenadas guardadas en BD: geocodifica la ubicación guardada o detecta GPS preciso
  React.useEffect(() => {
    if (hasSavedCoords) return;

    const savedLocation = initialAccount.location.trim();
    if (savedLocation) {
      const controller = new AbortController();
      fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=mx&accept-language=es&q=${encodeURIComponent(savedLocation)}`,
        { signal: controller.signal }
      )
        .then((res) => (res.ok ? res.json() : []))
        .then((data: NominatimResult[]) => {
          const first = data[0];
          if (!first) return;
          const lat = Number(first.lat);
          const lng = Number(first.lon);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            setCoordinates([lat, lng]);
          }
        })
        .catch(() => {});

      return () => controller.abort();
    }

    if (typeof navigator !== "undefined" && "geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoordinates([pos.coords.latitude, pos.coords.longitude]);
          void reverseGeocode(pos.coords.latitude, pos.coords.longitude);
        },
        () => {},
        { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
      );
    }
  }, [hasSavedCoords, initialAccount.location, reverseGeocode]);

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

  const handleSelectCoordinates = React.useCallback(
    (lat: number, lng: number) => {
      setCoordinates([lat, lng]);
      setSearchResults([]);
      void reverseGeocode(lat, lng);
    },
    [reverseGeocode]
  );

  const handlePickSearchResult = (item: NominatimResult) => {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    setCoordinates([lat, lng]);
    setLocationText(formatLocationLabel(item.address, item.display_name));
    setSearchQuery("");
    setSearchResults([]);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving) return;

    const cleanLocation = locationText.trim();
    if (!cleanLocation) {
      toast.error("Selecciona una ubicación", {
        description: "Toca un punto en el mapa o escribe tu ciudad.",
      });
      return;
    }

    setIsSaving(true);
    try {
      const res = await updateCompanyAccountAction({
        full_name: initialAccount.full_name,
        whatsapp_number: initialAccount.whatsapp_number,
        location: cleanLocation,
        location_lat: coordinates[0],
        location_lng: coordinates[1],
        avatar_url: initialAccount.avatar_url,
      });

      if (!res.success) {
        toast.error("No se pudo guardar la ubicación", {
          description: res.error,
        });
        return;
      }

      toast.success("Ubicación actualizada");
      router.push("/dashboard/company/account");
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-background overflow-hidden">
      {/* Mapa mapcn a pantalla completa (estilos vectoriales light/dark integrados) */}
      <Map
        center={[initialCoords[1], initialCoords[0]]}
        zoom={hasSavedCoords ? 15 : 13}
        maxZoom={19}
        attributionControl={{ compact: true }}
        className="size-full"
      >
        <MapInteractionSync
          coordinates={coordinates}
          onSelectCoordinates={handleSelectCoordinates}
        />

        <MapControls
          position="top-right"
          showZoom
          showCompass
          showLocate
          onLocate={({ latitude, longitude }) =>
            handleSelectCoordinates(latitude, longitude)
          }
          className="top-[calc(4.75rem+env(safe-area-inset-top,0px))] sm:top-4 right-3 sm:right-4"
        />

        <MapMarker
          longitude={coordinates[1]}
          latitude={coordinates[0]}
          draggable
          onDragEnd={({ lng, lat }) => handleSelectCoordinates(lat, lng)}
        >
          <MarkerContent className="cursor-grab active:cursor-grabbing">
            <div className="size-5 rounded-full bg-primary border-2 border-white shadow-lg ring-4 ring-primary/25" />
            {locationText.trim() && (
              <MarkerLabel position="top">
                <span className="rounded-md border border-border bg-card/95 px-2 py-0.5 text-xs font-medium text-foreground shadow-sm">
                  {locationText.trim()}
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
            variant="outline"
            size="icon"
            nativeButton={false}
            render={<Link href="/dashboard/company/account" />}
            aria-label="Regresar a perfil"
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
              placeholder="Buscar ciudad, colonia o dirección..."
              aria-label="Buscar ubicación en el mapa"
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

        {/* Lista de sugerencias */}
        {searchResults.length > 0 && (
          <ul
            role="listbox"
            aria-label="Resultados de ubicación"
            className="pointer-events-auto mt-2 max-h-60 overflow-y-auto rounded-2xl border border-border bg-card/95 backdrop-blur-md p-1.5 shadow-lg divide-y divide-border/50"
          >
            {searchResults.map((item) => (
              <li key={item.place_id}>
                <button
                  type="button"
                  onClick={() => handlePickSearchResult(item)}
                  className="w-full min-h-12 px-3 py-2 flex items-start gap-2.5 text-left rounded-xl hover:bg-accent transition-colors cursor-pointer"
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

      {/* Panel inferior flotante: campo editable + Guardar */}
      <div className="pointer-events-none fixed bottom-0 inset-x-0 z-20 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:p-4 sm:right-auto sm:w-[420px]">
        <form
          onSubmit={handleSave}
          className="pointer-events-auto rounded-2xl border border-border bg-card/95 backdrop-blur-md p-4 shadow-xl space-y-3"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="map_location_input" className="text-sm font-medium text-foreground">
                Ubicación seleccionada
              </Label>
              {isResolvingAddress && (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Loader2 aria-hidden="true" className="size-3 animate-spin" />
                  <span>Actualizando...</span>
                </span>
              )}
            </div>
            <Input
              id="map_location_input"
              type="text"
              maxLength={120}
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              placeholder="Toca el mapa o escribe tu ciudad"
              className="min-h-12 rounded-xl bg-background text-base sm:text-sm"
            />
          </div>

          <Button
            type="submit"
            disabled={isSaving || !locationText.trim()}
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
                <span>Guardar ubicación</span>
              </>
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
