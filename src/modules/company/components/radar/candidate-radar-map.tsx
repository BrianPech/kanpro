"use client";

import React, { useEffect, useMemo } from "react";
import { LngLatBounds } from "maplibre-gl";
import {
  Map as MapcnMap,
  MapControls,
  MapMarker,
  MarkerContent,
  useMap,
} from "@/components/ui/map";
import { GEO_CONFIG } from "@/config/geo";
import { parseLocation } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { CandidateDirectoryItem } from "./candidate-radar-view";

interface CandidateRadarMapProps {
  candidates: CandidateDirectoryItem[];
  selectedCity: string;
  onSelectCity: (city: string) => void;
}

interface CityCluster {
  city: string;
  lat: number;
  lng: number;
  count: number;
}

// MapLibre / mapcn uses [lng, lat] (Riviera Maya / Península de Yucatán)
const DEFAULT_CENTER: [number, number] = [-87.0739, 20.6296];

function RadarViewportSync({
  clusters,
  selectedCity,
}: {
  clusters: CityCluster[];
  selectedCity: string;
}) {
  const { map, isLoaded } = useMap();

  useEffect(() => {
    if (!map || !isLoaded) return;

    if (selectedCity !== "Todas" && GEO_CONFIG[selectedCity]) {
      const target = GEO_CONFIG[selectedCity].coords;
      map.flyTo({ center: [target.lng, target.lat], zoom: 11.5, duration: 500 });
      return;
    }

    if (clusters.length === 1) {
      map.flyTo({
        center: [clusters[0].lng, clusters[0].lat],
        zoom: 11,
        duration: 500,
      });
      return;
    }

    if (clusters.length > 1) {
      const bounds = new LngLatBounds();
      for (const c of clusters) {
        bounds.extend([c.lng, c.lat]);
      }
      map.fitBounds(bounds, {
        padding: { top: 48, bottom: 48, left: 64, right: 80 },
        maxZoom: 10.5,
        duration: 500,
      });
      return;
    }

    map.flyTo({ center: DEFAULT_CENTER, zoom: 7.5, duration: 400 });
  }, [map, isLoaded, clusters, selectedCity]);

  return null;
}

export function CandidateRadarMap({
  candidates,
  selectedCity,
  onSelectCity,
}: CandidateRadarMapProps) {
  const clusters = useMemo<CityCluster[]>(() => {
    const byCity = new Map<string, CityCluster>();

    for (const cand of candidates) {
      const rawLocation = cand.location || cand.preferred_zone || "";
      if (!rawLocation.trim()) continue;

      const { city } = parseLocation(rawLocation);
      const cityInfo = GEO_CONFIG[city];
      if (!cityInfo) continue;

      const existing = byCity.get(city);
      if (existing) {
        existing.count += 1;
      } else {
        byCity.set(city, {
          city,
          lat: cityInfo.coords.lat,
          lng: cityInfo.coords.lng,
          count: 1,
        });
      }
    }

    return Array.from(byCity.values());
  }, [candidates]);

  return (
    <div
      role="region"
      aria-label="Mapa de ubicación de candidatos"
      className="relative h-[260px] sm:h-[320px] w-full rounded-[12px] overflow-hidden border border-border bg-muted/30"
    >
      <MapcnMap
        center={DEFAULT_CENTER}
        zoom={7.5}
        scrollZoom={false}
        attributionControl={{ compact: true }}
        className="size-full"
      >
        <RadarViewportSync clusters={clusters} selectedCity={selectedCity} />
        <MapControls position="top-right" showZoom />

        {clusters.map((cluster) => {
          const isSelected = selectedCity === cluster.city;
          return (
            <MapMarker
              key={cluster.city}
              longitude={cluster.lng}
              latitude={cluster.lat}
              onClick={() => onSelectCity(isSelected ? "Todas" : cluster.city)}
            >
              <MarkerContent>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`${cluster.city}: ${cluster.count} perfil(es)`}
                  className="inline-flex min-h-12 min-w-12 items-center justify-center px-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full"
                >
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap border-2 border-background shadow-md transition-transform hover:scale-105",
                      isSelected
                        ? "bg-primary text-primary-foreground"
                        : "bg-foreground text-background"
                    )}
                  >
                    <span>{cluster.count}</span>
                    <span className="font-medium opacity-90">{cluster.city}</span>
                  </span>
                </button>
              </MarkerContent>
            </MapMarker>
          );
        })}
      </MapcnMap>
    </div>
  );
}
