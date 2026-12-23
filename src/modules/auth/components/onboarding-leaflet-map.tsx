"use client";

import React, { useEffect, useRef } from "react";
import type { MapMouseEvent } from "maplibre-gl";
import {
  Map,
  MapControls,
  MapMarker,
  MarkerContent,
  useMap,
} from "@/components/ui/map";
import { cn } from "@/lib/utils";

interface OnboardingLeafletMapProps {
  coordinates: [number, number] | null;
  onSelectCoordinates: (lat: number, lng: number) => void;
  className?: string;
  showZoomControl?: boolean;
}

// MapLibre / mapcn uses [lng, lat] (Mérida, Yucatán)
const DEFAULT_CENTER: [number, number] = [-89.6241, 20.9676];

function MapInteractionSync({
  coordinates,
  onSelectCoordinates,
}: {
  coordinates: [number, number] | null;
  onSelectCoordinates: (lat: number, lng: number) => void;
}) {
  const { map, isLoaded } = useMap();
  const onSelectRef = useRef(onSelectCoordinates);

  useEffect(() => {
    onSelectRef.current = onSelectCoordinates;
  }, [onSelectCoordinates]);

  useEffect(() => {
    if (!map) return;

    const handleClick = (e: MapMouseEvent) => {
      onSelectRef.current(e.lngLat.lat, e.lngLat.lng);
    };

    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [map]);

  const lat = coordinates?.[0] ?? null;
  const lng = coordinates?.[1] ?? null;

  useEffect(() => {
    if (
      !map ||
      !isLoaded ||
      lat === null ||
      lng === null ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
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

export function OnboardingLeafletMap({
  coordinates,
  onSelectCoordinates,
  className,
  showZoomControl = true,
}: OnboardingLeafletMapProps) {
  const hasValidCoords =
    coordinates !== null &&
    Number.isFinite(coordinates[0]) &&
    Number.isFinite(coordinates[1]);

  const initialCenter: [number, number] = hasValidCoords
    ? [coordinates[1], coordinates[0]]
    : DEFAULT_CENTER;

  return (
    <div
      role="region"
      aria-label="Mapa de ubicación de la empresa"
      className={cn(
        "relative h-[176px] sm:h-[218px] w-full rounded-[12px] border border-border bg-muted/50 overflow-hidden",
        className
      )}
    >
      <Map
        center={initialCenter}
        zoom={hasValidCoords ? 15 : 13}
        maxZoom={19}
        attributionControl={{ compact: true }}
        className="size-full"
      >
        <MapInteractionSync
          coordinates={coordinates}
          onSelectCoordinates={onSelectCoordinates}
        />

        {showZoomControl && <MapControls position="bottom-right" showZoom />}

        {hasValidCoords && (
          <MapMarker
            longitude={coordinates[1]}
            latitude={coordinates[0]}
            anchor="bottom"
            draggable
            onDragEnd={({ lng, lat }) => onSelectCoordinates(lat, lng)}
          >
            <MarkerContent className="cursor-grab active:cursor-grabbing">
              <div
                aria-label="Ubicación de la empresa"
                className="drop-shadow-md transition-transform hover:scale-105"
              >
                <svg
                  width="36"
                  height="44"
                  viewBox="0 0 36 44"
                  fill="none"
                  aria-hidden="true"
                  focusable="false"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M18 43C18 43 34 26.5 34 17C34 8.16344 26.8366 1 18 1C9.16344 1 2 8.16344 2 17C2 26.5 18 43 18 43Z"
                    fill="var(--link)"
                    stroke="white"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <circle cx="18" cy="17" r="6" fill="var(--background)" />
                </svg>
              </div>
            </MarkerContent>
          </MapMarker>
        )}
      </Map>
    </div>
  );
}
